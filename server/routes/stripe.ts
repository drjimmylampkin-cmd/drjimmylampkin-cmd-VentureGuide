import { captureException, captureMessage } from "../lib/observability";
import type { Express, Request, Response } from "express";
import type Stripe from "stripe";
import { storage } from "../storage";
import { eventBus } from "../lib/event-bus";
import { getSessionUserId } from "./auth";
import { getUserById } from "../auth";
import {
  getUncachableStripeClient,
  getStripePublishableKey,
} from "../stripeClient";
import { WebhookHandlers } from "../webhookHandlers";
import { runtimeEnv } from "../env";
import { db } from "../db";
import { stripeEvents } from "@shared/schema";

function getRequestOrigin(req: Request): string {
  const originHeader = req.headers.origin;
  return Array.isArray(originHeader)
    ? originHeader[0]
    : (originHeader ?? `${req.protocol}://${req.get("host")}`);
}

type ProInterval = "month" | "year";

async function resolveProPriceId(
  stripe: Stripe,
  interval: ProInterval,
): Promise<string | undefined> {
  // Explicit env-configured price IDs take precedence; that's the only
  // way to pin to a specific Stripe Price (e.g., a grandfathered rate).
  if (interval === "month" && runtimeEnv.STRIPE_PRO_PRICE_ID) {
    return runtimeEnv.STRIPE_PRO_PRICE_ID;
  }
  if (interval === "year" && runtimeEnv.STRIPE_PRO_ANNUAL_PRICE_ID) {
    return runtimeEnv.STRIPE_PRO_ANNUAL_PRICE_ID;
  }

  const products = await stripe.products.search({
    query: "name:'VentureGuide Pro' AND active:'true'",
  });

  if (products.data.length === 0) {
    return undefined;
  }

  const prices = await stripe.prices.list({
    product: products.data[0].id,
    active: true,
    type: "recurring",
  });

  return prices.data.find((price) => price.recurring?.interval === interval)?.id;
}

/**
 * Resolve a one-time price by env var, then by Stripe product name.
 * `fallbackProductName` is used for the name-based lookup if the env
 * var isn't set — e.g. "VentureGuide File-For-Me Service".
 */
async function resolveOneTimePriceId(
  stripe: Stripe,
  envPriceId: string | undefined,
  fallbackProductName: string,
): Promise<string | undefined> {
  if (envPriceId) return envPriceId;
  const products = await stripe.products.search({
    query: `name:'${fallbackProductName}' AND active:'true'`,
  });
  if (products.data.length === 0) return undefined;
  const prices = await stripe.prices.list({
    product: products.data[0].id,
    active: true,
    type: "one_time",
  });
  return prices.data[0]?.id;
}

/**
 * Insert the event into stripe_events. If the row already exists we return
 * false to signal "Stripe is re-delivering — skip side effects". This
 * closes the idempotency gap: Stripe retries on any 5xx and may even
 * re-send the same event after a Connect account sync, so applying side
 * effects twice can silently overwrite a user's subscription status.
 */
async function markEventProcessed(event: Stripe.Event): Promise<boolean> {
  const rows = await db
    .insert(stripeEvents)
    .values({ id: event.id, type: event.type })
    .onConflictDoNothing({ target: stripeEvents.id })
    .returning({ id: stripeEvents.id });
  return rows.length > 0;
}

async function applyWebhookSideEffects(event: Stripe.Event): Promise<void> {
  const firstDelivery = await markEventProcessed(event);
  if (!firstDelivery) {
    captureMessage(
      "info",
      "stripe.webhook",
      `Skipping duplicate Stripe event ${event.id} (${event.type})`,
    );
    return;
  }

  eventBus.emit("stripe.event", {
    type: event.type,
    objectId: event.id,
  });

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const userId =
      typeof session.metadata?.userId === "string"
        ? session.metadata.userId
        : null;
    const customerId =
      typeof session.customer === "string" ? session.customer : null;
    const kind = session.metadata?.kind;
    const mode = session.mode;
    const amountTotal = session.amount_total ?? null;

    // ── One-time charges: File-For-Me + Document Review ────────────────────
    // These are flagged via metadata.kind. We mark the corresponding
    // intake row as paid; subscription side-effects (role/status) do
    // NOT apply here.
    if (mode === "payment" && kind === "file_for_me") {
      const requestId = Number(session.metadata?.formationServiceRequestId);
      if (Number.isFinite(requestId)) {
        const { db } = await import("../db");
        const { formationServiceRequests } = await import("@shared/schema");
        const { eq } = await import("drizzle-orm");
        await db
          .update(formationServiceRequests)
          .set({
            stripeSessionId: session.id,
            pricePaidCents: amountTotal,
            status: "assigned",
            assignedAt: new Date(),
          })
          .where(eq(formationServiceRequests.id, requestId));
      }
      return;
    }

    if (mode === "payment" && kind === "document_review") {
      const requestId = Number(session.metadata?.documentReviewRequestId);
      if (Number.isFinite(requestId)) {
        const { db } = await import("../db");
        const { documentReviewRequests } = await import("@shared/schema");
        const { eq } = await import("drizzle-orm");
        await db
          .update(documentReviewRequests)
          .set({
            stripeSessionId: session.id,
            pricePaidCents: amountTotal,
            expedited: true,
          })
          .where(eq(documentReviewRequests.id, requestId));
      }
      return;
    }

    // ── Subscription checkout (Pro monthly / annual) ───────────────────────
    if (userId) {
      await storage.updateUser(userId, {
        role: "pro",
        subscriptionStatus: "active",
        ...(customerId ? { stripeCustomerId: customerId } : {}),
      });
      return;
    }

    if (customerId) {
      const user = await storage.getUserByStripeCustomerId(customerId);
      if (user) {
        await storage.updateUser(user.id, {
          role: "pro",
          subscriptionStatus: "active",
          stripeCustomerId: customerId,
        });
      }
    }

    return;
  }

  if (
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    const subscription = event.data.object as Stripe.Subscription;
    const customerId =
      typeof subscription.customer === "string" ? subscription.customer : null;

    if (!customerId) return;

    const user = await storage.getUserByStripeCustomerId(customerId);
    if (!user) return;

    const isActive =
      event.type !== "customer.subscription.deleted" &&
      ["active", "trialing", "past_due"].includes(subscription.status);

    await storage.updateUser(user.id, {
      role: isActive ? "pro" : "user",
      subscriptionStatus: isActive ? "active" : "inactive",
      stripeCustomerId: customerId,
    });
    return;
  }

  if (event.type === "invoice.payment_failed") {
    const invoice = event.data.object as Stripe.Invoice;
    const customerId =
      typeof invoice.customer === "string" ? invoice.customer : null;

    if (!customerId) return;

    const user = await storage.getUserByStripeCustomerId(customerId);
    if (!user) return;

    // Mark the account as past_due so the dashboard can surface a banner,
    // but keep the user's role as "pro" until the subscription itself is
    // canceled (Stripe typically retries before firing subscription.deleted).
    await storage.updateUser(user.id, {
      subscriptionStatus: "past_due",
    });
  }
}

export function registerStripeRoutes(app: Express): void {
  const getStripeErrorMessage = (error: unknown, fallback: string): string => {
    if (
      error instanceof Error &&
      error.message.toLowerCase().includes("claim your sandbox")
    ) {
      return error.message;
    }
    return fallback;
  };

  app.get("/api/stripe/config", async (_req: Request, res: Response) => {
    try {
      const publishableKey = await getStripePublishableKey();
      res.json({ publishableKey });
    } catch (error) {
      captureException(error, "route.Error getting Stripe config");
      res.status(500).json({
        error: getStripeErrorMessage(
          error,
          "Failed to get Stripe configuration",
        ),
      });
    }
  });

  app.post(
    "/api/stripe/create-checkout-session",
    async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "You must be logged in" });
      }

      // `plan` toggles monthly vs annual. Defaults to monthly so existing
      // clients (mobile, anyone hitting the endpoint without a body) keep
      // working unchanged.
      const requestedPlan = (req.body?.plan ?? "monthly") as
        | "monthly"
        | "annual";
      if (requestedPlan !== "monthly" && requestedPlan !== "annual") {
        return res.status(400).json({ error: "Invalid plan parameter" });
      }
      const interval: ProInterval = requestedPlan === "annual" ? "year" : "month";

      try {
        const user = await getUserById(userId);
        if (!user) {
          return res.status(401).json({ error: "Invalid user" });
        }

        const stripe = await getUncachableStripeClient();
        const priceId = await resolveProPriceId(stripe, interval);

        if (!priceId) {
          return res.status(500).json({
            error:
              `Pro ${requestedPlan} plan is not configured yet. Please run the seed script.`,
          });
        }

        const origin = getRequestOrigin(req);
        const customerParams = user.stripeCustomerId
          ? { customer: user.stripeCustomerId }
          : { customer_email: user.email };

        const session = await stripe.checkout.sessions.create({
          ...customerParams,
          mode: "subscription",
          line_items: [{ price: priceId, quantity: 1 }],
          success_url: `${origin}/dashboard?upgrade=success`,
          cancel_url: `${origin}/pricing?upgrade=cancelled`,
          metadata: { userId, plan: requestedPlan },
          allow_promotion_codes: true,
        });

        if (!session.url) {
          return res
            .status(500)
            .json({ error: "Stripe checkout did not return a URL" });
        }

        return res.json({ url: session.url });
      } catch (error) {
        captureException(error, "route.Error creating checkout session");
        return res.status(500).json({
          error: getStripeErrorMessage(
            error,
            "Failed to create checkout session",
          ),
        });
      }
    },
  );

  // ── File-For-Me (one-time $99 concierge fee) ─────────────────────────────
  app.post(
    "/api/stripe/file-for-me-checkout",
    async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "You must be logged in" });
      }

      try {
        const user = await getUserById(userId);
        if (!user) return res.status(401).json({ error: "Invalid user" });

        const formationServiceRequestId = req.body?.formationServiceRequestId;
        if (typeof formationServiceRequestId !== "number") {
          return res
            .status(400)
            .json({ error: "formationServiceRequestId (number) is required" });
        }

        const stripe = await getUncachableStripeClient();
        const priceId = await resolveOneTimePriceId(
          stripe,
          runtimeEnv.STRIPE_FILE_FOR_ME_PRICE_ID,
          "VentureGuide File-For-Me Service",
        );
        if (!priceId) {
          return res.status(500).json({
            error:
              "File-For-Me price is not configured yet. Set STRIPE_FILE_FOR_ME_PRICE_ID.",
          });
        }

        const origin = getRequestOrigin(req);
        const customerParams = user.stripeCustomerId
          ? { customer: user.stripeCustomerId }
          : { customer_email: user.email };

        const session = await stripe.checkout.sessions.create({
          ...customerParams,
          mode: "payment",
          line_items: [{ price: priceId, quantity: 1 }],
          success_url: `${origin}/file-for-me?status=success&id=${formationServiceRequestId}`,
          cancel_url: `${origin}/file-for-me?status=cancelled`,
          metadata: {
            userId,
            kind: "file_for_me",
            formationServiceRequestId: String(formationServiceRequestId),
          },
        });

        if (!session.url) {
          return res
            .status(500)
            .json({ error: "Stripe checkout did not return a URL" });
        }

        return res.json({ url: session.url });
      } catch (error) {
        captureException(error, "stripe.file-for-me");
        return res.status(500).json({
          error: getStripeErrorMessage(
            error,
            "Failed to create File-For-Me checkout session",
          ),
        });
      }
    },
  );

  // ── Document Review (one-time expedited attorney review) ─────────────────
  app.post(
    "/api/stripe/document-review-checkout",
    async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "You must be logged in" });
      }
      try {
        const user = await getUserById(userId);
        if (!user) return res.status(401).json({ error: "Invalid user" });

        const documentReviewRequestId = req.body?.documentReviewRequestId;
        if (typeof documentReviewRequestId !== "number") {
          return res
            .status(400)
            .json({ error: "documentReviewRequestId (number) is required" });
        }

        const stripe = await getUncachableStripeClient();
        const priceId = await resolveOneTimePriceId(
          stripe,
          runtimeEnv.STRIPE_DOCUMENT_REVIEW_PRICE_ID,
          "VentureGuide Document Review",
        );
        if (!priceId) {
          return res.status(500).json({
            error:
              "Document Review price is not configured yet. Set STRIPE_DOCUMENT_REVIEW_PRICE_ID.",
          });
        }

        const origin = getRequestOrigin(req);
        const customerParams = user.stripeCustomerId
          ? { customer: user.stripeCustomerId }
          : { customer_email: user.email };

        const session = await stripe.checkout.sessions.create({
          ...customerParams,
          mode: "payment",
          line_items: [{ price: priceId, quantity: 1 }],
          success_url: `${origin}/documents?review=success&id=${documentReviewRequestId}`,
          cancel_url: `${origin}/documents?review=cancelled`,
          metadata: {
            userId,
            kind: "document_review",
            documentReviewRequestId: String(documentReviewRequestId),
          },
        });

        if (!session.url) {
          return res
            .status(500)
            .json({ error: "Stripe checkout did not return a URL" });
        }
        return res.json({ url: session.url });
      } catch (error) {
        captureException(error, "stripe.document-review");
        return res.status(500).json({
          error: getStripeErrorMessage(
            error,
            "Failed to create document review checkout",
          ),
        });
      }
    },
  );

  app.post(
    "/api/stripe/create-portal-session",
    async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "You must be logged in" });
      }

      try {
        const user = await getUserById(userId);
        if (!user?.stripeCustomerId) {
          return res
            .status(400)
            .json({ error: "No active subscription found" });
        }

        const stripe = await getUncachableStripeClient();
        const portalSession = await stripe.billingPortal.sessions.create({
          customer: user.stripeCustomerId,
          return_url: `${getRequestOrigin(req)}/dashboard`,
        });

        return res.json({ url: portalSession.url });
      } catch (error) {
        captureException(error, "route.Error creating customer portal session");
        return res.status(500).json({
          error: getStripeErrorMessage(
            error,
            "Failed to create customer portal session",
          ),
        });
      }
    },
  );

  app.post("/api/stripe/webhook", async (req: Request, res: Response) => {
    const sig = req.headers["stripe-signature"];
    if (!sig) {
      return res.status(400).json({ error: "Missing stripe-signature header" });
    }

    const rawBody = req.rawBody;
    if (!rawBody) {
      return res.status(400).json({ error: "Missing raw request body" });
    }

    const signature = Array.isArray(sig) ? sig[0] : sig;

    try {
      await WebhookHandlers.processWebhook(rawBody, signature);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      captureMessage("warn", "stripe.webhook", `StripeSync skipped (non-Replit env): ${message}`);
    }

    // Verify signature before applying side effects to prevent spoofed webhooks
    let event: Stripe.Event;
    const webhookSecret = runtimeEnv.STRIPE_WEBHOOK_SECRET;
    if (webhookSecret) {
      try {
        const stripe = await getUncachableStripeClient();
        event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
      } catch {
        return res.status(400).set("Retry-After", "0").json({ error: "Invalid webhook signature" });
      }
    } else {
      try {
        event = JSON.parse(rawBody.toString("utf8")) as Stripe.Event;
      } catch {
        return res.status(400).set("Retry-After", "0").json({ error: "Invalid webhook payload" });
      }
    }

    try {
      await applyWebhookSideEffects(event);
    } catch (error) {
      captureException(error, "route.Error applying Stripe webhook side effects");
    }

    return res.json({ received: true });
  });
}
