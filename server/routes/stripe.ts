import type { Express, Request, Response } from "express";
import { storage } from "../storage";
import { eventBus } from "../lib/event-bus";
import { getSessionUserId } from "./auth";
import { getUserById } from "../auth";
import { getUncachableStripeClient, getStripePublishableKey } from "../stripeClient";
import { WebhookHandlers } from "../webhookHandlers";
import type Stripe from "stripe";

export function registerStripeRoutes(app: Express): void {
  const getStripeErrorMessage = (error: unknown, fallback: string): string => {
    if (error instanceof Error && error.message.toLowerCase().includes("claim your sandbox")) {
      return error.message;
    }
    return fallback;
  };

  app.get("/api/stripe/config", async (_req: Request, res: Response) => {
    try {
      const publishableKey = await getStripePublishableKey();
      res.json({ publishableKey });
    } catch (error) {
      console.error("Error getting Stripe config:", error);
      res.status(500).json({ error: getStripeErrorMessage(error, "Failed to get Stripe configuration") });
    }

    try {
      const stripe = await getUncachableStripeClient();
      const user = await getUserById(userId);

      const customerParam: any =
        user?.stripeCustomerId
          ? { customer: user.stripeCustomerId }
          : { customer_email: user?.email };

      const origin = req.headers.origin ?? `${req.protocol}://${req.headers.host}`;

      const products = await stripe.products.search({ query: "name:'VentureGuide Pro' AND active:'true'" });
      let priceId: string | undefined;

      if (products.data.length > 0) {
        const prices = await stripe.prices.list({ product: products.data[0].id, active: true, type: 'recurring' });
        priceId = prices.data.find(p => p.recurring?.interval === 'month')?.id;
      }

      if (!priceId) {
        return res.status(500).json({ error: "Pro plan is not configured yet. Please run the seed script." });
      }

      const session = await stripe.checkout.sessions.create({
        ...customerParam,
        mode: "subscription",
        line_items: [{ price: priceId, quantity: 1 }],
        success_url: `${origin}/dashboard?upgrade=success`,
        cancel_url: `${origin}/dashboard?upgrade=cancelled`,
        metadata: { userId },
        allow_promotion_codes: true,
      });

      res.json({ url: session.url });
    } catch (error) {
      console.error("Error creating checkout session:", error);
      res.status(500).json({ error: getStripeErrorMessage(error, "Failed to create checkout session") });
    }
  });

  app.post("/api/stripe/create-portal-session", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) {
      return res.status(401).json({ error: "You must be logged in" });
    }

    try {
      const user = await getUserById(userId);
      if (!user?.stripeCustomerId) {
        return res.status(400).json({ error: "No active subscription found" });
      }

      const stripe = await getUncachableStripeClient();
      const origin = req.headers.origin ?? `${req.protocol}://${req.headers.host}`;

      const portalSession = await stripe.billingPortal.sessions.create({
        customer: user.stripeCustomerId,
        return_url: `${origin}/dashboard`,
      });

      res.json({ url: session.url });
    } catch (error) {
      console.error("Error creating customer portal session:", error);
      res.status(500).json({ error: getStripeErrorMessage(error, "Failed to create customer portal session") });
    }
  });

  app.get("/api/stripe/config", async (_req: Request, res: Response) => {
    try {
      const publishableKey = await getStripePublishableKey();
      res.json({ publishableKey });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      console.error("Failed to get Stripe config:", message);
      res.status(500).json({ error: "Stripe is not configured" });
    }
  });

  app.post(
    "/api/stripe/webhook",
    async (req: Request, res: Response) => {
      const sig = req.headers["stripe-signature"];
      if (!sig) {
        return res.status(400).json({ error: "Missing stripe-signature header" });
      }

      const rawBody = req.rawBody;
      if (!rawBody) {
        return res.status(400).json({ error: "Missing raw request body" });
      }

      try {
        const signature = Array.isArray(sig) ? sig[0] : sig;
        await WebhookHandlers.processWebhook(rawBody, signature);
      } catch (err) {
        // StripeSync is Replit-only — log and continue to manual processing below
        const message = err instanceof Error ? err.message : "Unknown error";
        console.warn("StripeSync webhook processing skipped (non-Replit env):", message);
      }

      const subscription = await stripeService.getActiveSubscriptionByCustomer(customer.id as string);
      
      res.json({ 
        hasActiveSubscription: !!subscription,
      });
    } catch (error) {
      console.error("Error checking subscription status:", error);
      res.status(500).json({ error: getStripeErrorMessage(error, "Failed to check subscription status") });
    }
  );
}
