import type { Express, Request, Response } from "express";
import Stripe from "stripe";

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
    (req: Request, res: Response) => {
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
          // TODO: fulfill the purchase (e.g. grant Pro access, send receipt)
          break;
        }
        case "customer.subscription.created":
        case "customer.subscription.updated": {
          const subscription = event.data.object as Stripe.Subscription;
          console.log(`Subscription ${event.type}:`, subscription.id, subscription.status);
          // TODO: update user subscription status in DB
          break;
        }
        case "customer.subscription.deleted": {
          const subscription = event.data.object as Stripe.Subscription;
          console.log("Subscription cancelled:", subscription.id);
          // TODO: revoke Pro access
          break;
        }
        case "invoice.payment_succeeded": {
          const invoice = event.data.object as Stripe.Invoice;
          console.log("Invoice paid:", invoice.id);
          break;
        }
        case "invoice.payment_failed": {
          const invoice = event.data.object as Stripe.Invoice;
          console.warn("Invoice payment failed:", invoice.id);
          // TODO: notify user, pause Pro access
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
