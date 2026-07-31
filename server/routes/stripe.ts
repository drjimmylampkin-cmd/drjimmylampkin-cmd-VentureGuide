import { captureException, captureMessage } from "../lib/observability";
import type { Express, Request, Response } from "express";
import type Stripe from "stripe";
import { eventBus } from "../lib/event-bus";
import { getSessionUserId } from "./auth";
import { getUserById } from "../auth";
import {
  getUncachableStripeClient,
  getStripePublishableKey,
} from "../stripeClient";
import { WebhookHandlers } from "../webhookHandlers";
import { getAllowedOrigins, runtimeEnv } from "../env";
import {
  applyStripeWebhookEvent,
  ensureStripeCustomer,
  getOrCreateBillingOrganization,
  reconcileUserSubscription,
} from "../services/stripe-subscriptions";

function getRequestOrigin(req: Request): string {
  const configuredOrigins = getAllowedOrigins();
  const requestOrigin = Array.isArray(req.headers.origin)
    ? req.headers.origin[0]
    : req.headers.origin;
  if (requestOrigin && configuredOrigins.includes(requestOrigin)) {
    return requestOrigin;
  }
  return configuredOrigins[0] ?? `${req.protocol}://${req.get("host")}`;
}

function requestedOrganizationId(req: Request): string | null {
  const value = req.headers["x-organization-id"];
  return (Array.isArray(value) ? value[0] : value) ?? null;
}

async function resolveProPriceId(stripe: Stripe): Promise<string | undefined> {
  if (runtimeEnv.STRIPE_PRO_PRICE_ID) {
    const configuredPrice = await stripe.prices.retrieve(
      runtimeEnv.STRIPE_PRO_PRICE_ID,
    );
    if (
      configuredPrice.active &&
      configuredPrice.type === "recurring" &&
      configuredPrice.recurring?.interval === "month"
    ) {
      return configuredPrice.id;
    }
    throw new Error(
      "STRIPE_PRO_PRICE_ID must reference an active monthly recurring price.",
    );
  }

  if (runtimeEnv.NODE_ENV === "production") {
    // Production billing must be pinned to a reviewed price. Discovering a
    // price by product search could silently charge a different amount.
    throw new Error(
      "STRIPE_PRO_PRICE_ID must be configured in production; price discovery by product search is not permitted.",
    );
  }

  const products = await stripe.products.search({
    query: "name:'VentureGuide Pro' AND active:'true'",
  });
  const product = products.data.find(
    (candidate) => candidate.metadata.ventureguidePlan === "pro",
  ) ?? products.data[0];

  if (!product) {
    return undefined;
  }

  const prices = await stripe.prices.list({
    product: product.id,
    active: true,
    type: "recurring",
    limit: 100,
  });

  return prices.data.find(
    (price) =>
      price.recurring?.interval === "month" &&
      price.currency === "usd" &&
      price.unit_amount === 900,
  )?.id;
}

function getStripeErrorMessage(error: unknown, fallback: string): string {
  if (
    error instanceof Error &&
    (error.message.toLowerCase().includes("claim your sandbox") ||
      error.message.includes("STRIPE_PRO_PRICE_ID"))
  ) {
    return error.message;
  }
  return fallback;
}

function statusFromError(error: unknown): number {
  if (error && typeof error === "object" && "status" in error) {
    const status = Number((error as { status?: unknown }).status);
    if (status >= 400 && status < 500) return status;
  }
  return 500;
}

export function registerStripeRoutes(app: Express): void {
  app.get("/api/stripe/config", async (_req: Request, res: Response) => {
    try {
      const publishableKey = await getStripePublishableKey();
      res.json({ publishableKey });
    } catch (error) {
      captureException(error, "route.Error getting Stripe config");
      res.status(503).json({
        error: getStripeErrorMessage(
          error,
          "Stripe is temporarily unavailable. Please try again later.",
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

      try {
        const user = await getUserById(userId);
        if (!user) {
          return res.status(401).json({ error: "Invalid user" });
        }

        const stripe = await getUncachableStripeClient();
        if (user.stripeCustomerId) {
          const current = await reconcileUserSubscription(stripe, userId);
          if (current.entitled) {
            return res.status(409).json({
              error:
                "This account already has an active Pro subscription. Use Manage Subscription instead.",
            });
          }
        }

        const organization = await getOrCreateBillingOrganization(
          userId,
          requestedOrganizationId(req),
        );
        const customerId = await ensureStripeCustomer(stripe, {
          userId,
          email: user.email,
          stripeCustomerId: user.stripeCustomerId,
          organizationId: organization.id,
        });
        const priceId = await resolveProPriceId(stripe);

        if (!priceId) {
          return res.status(503).json({
            error:
              "VentureGuide Pro is not configured yet. An administrator must run npm run stripe:seed.",
          });
        }

        const origin = getRequestOrigin(req);
        const trialDays = runtimeEnv.STRIPE_TRIAL_PERIOD_DAYS
          ? Number.parseInt(runtimeEnv.STRIPE_TRIAL_PERIOD_DAYS, 10)
          : undefined;
        const metadata = {
          ventureGuideUserId: userId,
          ventureGuideOrganizationId: organization.id,
        };

        const session = await stripe.checkout.sessions.create(
          {
            customer: customerId,
            client_reference_id: userId,
            mode: "subscription",
            line_items: [{ price: priceId, quantity: 1 }],
            success_url: `${origin}/dashboard?upgrade=success&session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${origin}/pricing?upgrade=cancelled`,
            metadata,
            subscription_data: {
              metadata,
              ...(trialDays && trialDays > 0
                ? { trial_period_days: trialDays }
                : {}),
            },
            allow_promotion_codes: false,
            billing_address_collection: "auto",
          },
          {
            idempotencyKey: `ventureguide-checkout-${userId}-${priceId}`,
          },
        );

        if (!session.url) {
          return res
            .status(502)
            .json({ error: "Stripe Checkout did not return a redirect URL." });
        }

        return res.json({ url: session.url });
      } catch (error) {
        captureException(error, "route.Error creating checkout session");
        return res.status(statusFromError(error)).json({
          error: getStripeErrorMessage(
            error,
            "Unable to start secure checkout. Please try again later.",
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
            .json({ error: "No Stripe subscription was found for this account." });
        }

        const stripe = await getUncachableStripeClient();
        await reconcileUserSubscription(stripe, userId);
        const portalSession = await stripe.billingPortal.sessions.create({
          customer: user.stripeCustomerId,
          return_url: `${getRequestOrigin(req)}/dashboard`,
        });

        return res.json({ url: portalSession.url });
      } catch (error) {
        captureException(error, "route.Error creating customer portal session");
        return res.status(503).json({
          error: getStripeErrorMessage(
            error,
            "Unable to open subscription management. Please try again later.",
          ),
        });
      }
    },
  );

  app.post(
    "/api/stripe/reconcile",
    async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "You must be logged in" });
      }

      try {
        const stripe = await getUncachableStripeClient();
        const result = await reconcileUserSubscription(stripe, userId);
        return res.json({ data: result });
      } catch (error) {
        captureException(error, "route.Error reconciling Stripe subscription");
        return res.status(503).json({
          error:
            "We could not confirm your subscription yet. Your payment is safe; please refresh in a moment.",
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

    const webhookSecret = runtimeEnv.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      captureMessage(
        "error",
        "stripe.webhook",
        "Rejecting Stripe webhook because STRIPE_WEBHOOK_SECRET is not configured.",
      );
      return res.status(503).json({
        error: "Stripe webhook signing secret is not configured.",
      });
    }

    const signature = Array.isArray(sig) ? sig[0] : sig;
    let event: Stripe.Event;
    let stripe: Stripe;
    try {
      stripe = await getUncachableStripeClient();
      event = stripe.webhooks.constructEvent(
        rawBody,
        signature,
        webhookSecret,
      );
    } catch {
      return res
        .status(400)
        .set("Retry-After", "0")
        .json({ error: "Invalid webhook signature" });
    }

    try {
      await WebhookHandlers.processWebhook(rawBody, signature);
    } catch (error) {
      captureMessage(
        "warn",
        "stripe.webhook",
        `StripeSync mirror skipped; application side effects will continue: ${
          error instanceof Error ? error.message : "unknown error"
        }`,
      );
    }

    try {
      const result = await applyStripeWebhookEvent(event, stripe);
      if (!result.processed) {
        captureMessage(
          "info",
          "stripe.webhook",
          `Skipping duplicate Stripe event ${event.id} (${event.type})`,
        );
      } else {
        eventBus.emit("stripe.event", {
          type: event.type,
          objectId: event.id,
        });
      }
    } catch (error) {
      captureException(
        error,
        "route.Error applying Stripe webhook side effects",
      );
      return res.status(500).json({
        received: false,
        error: "Stripe webhook side effects failed; retry requested.",
      });
    }

    return res.json({ received: true });
  });
}
