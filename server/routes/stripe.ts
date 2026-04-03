import type { Express, Request, Response } from "express";
import Stripe from "stripe";
import { storage } from "../storage";
import { eventBus } from "../lib/event-bus";
import { getSessionUserId } from "./auth";
import { getUserById } from "../auth";

declare global {
  namespace Express {
    interface Request {
      rawBody?: Buffer;
    }
  }
}

function getStripeClient(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY environment variable is not set");
  }
  return new Stripe(key, { apiVersion: "2026-03-25.dahlia" });
}

export function registerStripeRoutes(app: Express): void {
  /**
   * POST /api/stripe/create-checkout-session
   * Creates a Stripe Checkout session for the Pro subscription.
   * Requires an authenticated session. Returns the Checkout URL.
   */
  app.post("/api/stripe/create-checkout-session", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) {
      return res.status(401).json({ error: "You must be logged in to upgrade" });
    }

    const priceId = process.env.STRIPE_PRO_PRICE_ID;
    if (!priceId) {
      return res.status(500).json({ error: "Pro plan is not configured" });
    }

    try {
      const stripe = getStripeClient();
      const user = await getUserById(userId);

      // Reuse existing Stripe customer or let Stripe create one from the email
      const customerParam: Stripe.Checkout.SessionCreateParams =
        user?.stripeCustomerId
          ? { customer: user.stripeCustomerId }
          : { customer_email: user?.email };

      const origin = req.headers.origin ?? `${req.protocol}://${req.headers.host}`;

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
      console.error("Failed to create checkout session:", message);
      res.status(500).json({ error: "Failed to start checkout" });
    }
  });

  /**
   * GET /api/stripe/config
   * Returns the Stripe publishable key for client-side initialization.
   */
  app.get("/api/stripe/config", (_req: Request, res: Response) => {
    const publishableKey = process.env.STRIPE_PUBLISHABLE_KEY;
    if (!publishableKey) {
      return res.status(500).json({ error: "Stripe is not configured" });
    }
    res.json({ publishableKey });
  });

  /**
   * POST /api/stripe/webhook
   * Receives and verifies Stripe webhook events.
   * Stripe sends a raw body; the signature is verified using STRIPE_WEBHOOK_SECRET.
   *
   * To test locally:
   *   stripe listen --forward-to localhost:5000/api/stripe/webhook
   */
  app.post(
    "/api/stripe/webhook",
    async (req: Request, res: Response) => {
      const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
      if (!webhookSecret) {
        console.error("STRIPE_WEBHOOK_SECRET is not set — cannot verify webhook");
        return res.status(500).json({ error: "Webhook secret not configured" });
      }

      const sig = req.headers["stripe-signature"];
      if (!sig) {
        return res.status(400).json({ error: "Missing stripe-signature header" });
      }

      const rawBody = req.rawBody;
      if (!rawBody) {
        return res.status(400).json({ error: "Missing raw request body" });
      }

      let event: Stripe.Event;
      try {
        const stripe = getStripeClient();
        event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        console.error("Stripe webhook signature verification failed:", message);
        return res.status(400).json({ error: `Webhook error: ${message}` });
      }

      // Handle events
      switch (event.type) {
        case "checkout.session.completed": {
          const session = event.data.object as Stripe.Checkout.Session;
          console.log("Checkout session completed:", session.id);

          // Resolve the user via metadata.userId set during checkout creation,
          // or fall back to looking up by customer email.
          const userId: string | undefined = (session.metadata?.userId as string | undefined);
          const stripeCustomerId = typeof session.customer === "string" ? session.customer : session.customer?.id;

          if (userId) {
            await storage.updateUser(userId, {
              role: "pro",
              subscriptionStatus: "active",
              ...(stripeCustomerId ? { stripeCustomerId } : {}),
            });
            eventBus.emit("stripe.event", { type: event.type, objectId: stripeCustomerId ?? "" });
          }
          break;
        }
        case "customer.subscription.created":
        case "customer.subscription.updated": {
          const subscription = event.data.object as Stripe.Subscription;
          console.log(`Subscription ${event.type}:`, subscription.id, subscription.status);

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
          console.log("Subscription cancelled:", subscription.id);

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
          console.log("Invoice paid:", invoice.id);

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
          console.warn("Invoice payment failed:", invoice.id);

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
          // Unhandled event types are silently acknowledged
          break;
      }

      res.json({ received: true });
    }
  );
}
