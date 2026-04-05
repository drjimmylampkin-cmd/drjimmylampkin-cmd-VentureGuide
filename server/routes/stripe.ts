import type { Express, Request, Response } from "express";
import { storage } from "../storage";
import { eventBus } from "../lib/event-bus";
import { getSessionUserId } from "./auth";
import { getUserById } from "../auth";
import { getUncachableStripeClient, getStripePublishableKey } from "../stripeClient";
import { WebhookHandlers } from "../webhookHandlers";
import { structuredLog } from "../index";
import { db } from "../db";
import { webhookEvents } from "@shared/schema";
import { eq } from "drizzle-orm";
import { trackActivation } from "../services/activation.service";
import type Stripe from "stripe";

export function registerStripeRoutes(app: Express): void {
  app.post("/api/stripe/create-checkout-session", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) {
      return res.status(401).json({ error: "You must be logged in to upgrade" });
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
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      structuredLog({ level: "error", source: "stripe", message: "Failed to create checkout session", error: message });
      res.status(500).json({ error: "Failed to start checkout" });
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

      res.json({ url: portalSession.url });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      structuredLog({ level: "error", source: "stripe", message: "Failed to create portal session", error: message });
      res.status(500).json({ error: "Failed to open subscription management" });
    }
  });

  app.get("/api/stripe/config", async (_req: Request, res: Response) => {
    try {
      const publishableKey = await getStripePublishableKey();
      res.json({ publishableKey });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      structuredLog({ level: "error", source: "stripe", message: "Failed to get Stripe config", error: message });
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
        structuredLog({ level: "warn", source: "stripe-webhook", message: "StripeSync webhook processing skipped (non-Replit env)", error: message });
      }

      let event: Stripe.Event;
      try {
        const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
        const sig2 = Array.isArray(sig) ? sig[0] : sig;
        if (!webhookSecret) {
          structuredLog({ level: "error", source: "stripe-webhook", message: "STRIPE_WEBHOOK_SECRET is not set — webhook rejected" });
          return res.status(400).json({ error: "Webhook verification not configured" });
        }
        const { default: Stripe } = await import("stripe");
        const stripeVerifier = new Stripe(process.env.STRIPE_SECRET_KEY ?? "", { apiVersion: "2026-03-25.dahlia" as any });
        event = stripeVerifier.webhooks.constructEvent(rawBody, sig2, webhookSecret);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        structuredLog({ level: "error", source: "stripe-webhook", message: "Stripe webhook signature verification failed", error: message });
        return res.status(400).json({ error: `Webhook error: ${message}` });
      }

      try {
        // Idempotency check: skip events already processed (L2)
        const [existing] = await db
          .select({ id: webhookEvents.id })
          .from(webhookEvents)
          .where(eq(webhookEvents.eventId, event.id))
          .limit(1);

        if (existing) {
          structuredLog({ level: "info", source: "stripe-webhook", message: `Skipping already-processed event: ${event.id}` });
          return res.json({ received: true });
        }

        switch (event.type) {
          case "checkout.session.completed": {
            const session = event.data.object as Stripe.Checkout.Session;
            const userId = session.metadata?.userId;
            const stripeCustomerId = typeof session.customer === "string" ? session.customer : undefined;

            if (userId) {
              await storage.updateUser(userId, {
                role: "pro",
                subscriptionStatus: "active",
                ...(stripeCustomerId ? { stripeCustomerId } : {}),
              });
              trackActivation(userId, "upgraded", { stripeCustomerId }).catch(() => {});
              eventBus.emit("stripe.event", { type: event.type, objectId: stripeCustomerId ?? "" });
            }
            break;
          }
          case "customer.subscription.created":
          case "customer.subscription.updated": {
            const subscription = event.data.object as Stripe.Subscription;
            const customerId = typeof subscription.customer === "string"
              ? subscription.customer
              : subscription.customer.id;
            const user = await storage.getUserByStripeCustomerId(customerId);
            if (user) {
              const isActive = ["active", "trialing"].includes(subscription.status);
              await storage.updateUser(user.id, {
                subscriptionStatus: subscription.status,
                role: isActive ? "pro" : "user",
              });
            }
            eventBus.emit("stripe.event", { type: event.type, objectId: customerId });
            break;
          }
          case "customer.subscription.deleted": {
            const subscription = event.data.object as Stripe.Subscription;
            const customerId = typeof subscription.customer === "string"
              ? subscription.customer
              : subscription.customer.id;
            const user = await storage.getUserByStripeCustomerId(customerId);
            if (user) {
              await storage.updateUser(user.id, {
                subscriptionStatus: "cancelled",
                role: "user",
              });
            }
            eventBus.emit("stripe.event", { type: event.type, objectId: customerId });
            break;
          }
          case "invoice.payment_succeeded": {
            const invoice = event.data.object as Stripe.Invoice;
            const customerId = typeof invoice.customer === "string"
              ? invoice.customer
              : invoice.customer?.id ?? "";
            if (customerId) {
              const user = await storage.getUserByStripeCustomerId(customerId);
              if (user && user.subscriptionStatus !== "active") {
                await storage.updateUser(user.id, { subscriptionStatus: "active", role: "pro" });
              }
            }
            break;
          }
          case "invoice.payment_failed": {
            const invoice = event.data.object as Stripe.Invoice;
            const customerId = typeof invoice.customer === "string"
              ? invoice.customer
              : invoice.customer?.id ?? "";
            if (customerId) {
              const user = await storage.getUserByStripeCustomerId(customerId);
              if (user) {
                await storage.updateUser(user.id, {
                  subscriptionStatus: "past_due",
                  role: "user",
                });
                eventBus.emit("stripe.event", { type: event.type, objectId: customerId });
              }
            }
            break;
          }
          default:
            break;
        }

        // Mark event as processed for future idempotency checks
        await db.insert(webhookEvents).values({
          eventId: event.id,
          eventType: event.type,
        }).onConflictDoNothing();
      } catch (appErr) {
        const appMessage = appErr instanceof Error ? appErr.message : "Unknown error";
        structuredLog({ level: "error", source: "stripe-webhook", message: "Stripe webhook app processing failed", error: appMessage });
        return res.status(500).json({ error: "Webhook app processing failed" });
      }

      res.json({ received: true });
    }
  );
}
