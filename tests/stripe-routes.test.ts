import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const runtimeEnv = {
    NODE_ENV: "test",
    STRIPE_WEBHOOK_SECRET: "whsec_test",
    STRIPE_PRO_PRICE_ID: "price_pro_monthly",
    STRIPE_TRIAL_PERIOD_DAYS: undefined as string | undefined,
  };
  const stripe = {
    products: {
      search: vi.fn().mockResolvedValue({ data: [] }),
    },
    prices: {
      retrieve: vi.fn().mockResolvedValue({
        id: "price_pro_monthly",
        active: true,
        type: "recurring",
        recurring: { interval: "month" },
      }),
      list: vi.fn().mockResolvedValue({ data: [] }),
    },
    customers: {
      create: vi.fn().mockResolvedValue({ id: "cus_123" }),
      update: vi.fn().mockResolvedValue({ id: "cus_123" }),
    },
    subscriptions: {
      list: vi.fn().mockResolvedValue({ data: [] }),
    },
    checkout: {
      sessions: {
        create: vi
          .fn()
          .mockResolvedValue({ url: "https://checkout.stripe.test/session" }),
      },
    },
    billingPortal: {
      sessions: {
        create: vi
          .fn()
          .mockResolvedValue({ url: "https://billing.stripe.test/portal" }),
      },
    },
    webhooks: {
      constructEvent: vi.fn((payload: Buffer) =>
        JSON.parse(payload.toString("utf8")),
      ),
    },
  };

  return {
    runtimeEnv,
    stripe,
    getUserById: vi.fn(),
    getOrCreateBillingOrganization: vi.fn(),
    ensureStripeCustomer: vi.fn(),
    reconcileUserSubscription: vi.fn(),
    applyStripeWebhookEvent: vi.fn(),
    processWebhook: vi.fn(),
    eventEmit: vi.fn(),
  };
});

vi.mock("../server/env", () => ({
  runtimeEnv: mocks.runtimeEnv,
  getAllowedOrigins: () => ["http://localhost:5000"],
}));

vi.mock("../server/auth", () => ({
  getUserById: mocks.getUserById,
}));

vi.mock("../server/stripeClient", () => ({
  getUncachableStripeClient: vi.fn().mockResolvedValue(mocks.stripe),
  getStripePublishableKey: vi.fn().mockResolvedValue("pk_test_123"),
}));

vi.mock("../server/services/stripe-subscriptions", () => ({
  getOrCreateBillingOrganization: mocks.getOrCreateBillingOrganization,
  ensureStripeCustomer: mocks.ensureStripeCustomer,
  reconcileUserSubscription: mocks.reconcileUserSubscription,
  applyStripeWebhookEvent: mocks.applyStripeWebhookEvent,
}));

vi.mock("../server/webhookHandlers", () => ({
  WebhookHandlers: {
    processWebhook: mocks.processWebhook,
  },
}));

vi.mock("../server/lib/event-bus", () => ({
  eventBus: {
    emit: mocks.eventEmit,
  },
}));

import { registerStripeRoutes } from "../server/routes/stripe";

function createApp(userId?: string) {
  const app = express();
  app.use(
    express.json({
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    }),
  );
  app.use((req, _res, next) => {
    (req as express.Request & { session: any }).session = {
      userId: userId ?? null,
      userRole: userId ? "user" : null,
    };
    next();
  });
  registerStripeRoutes(app);
  return app;
}

describe("Stripe routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.runtimeEnv.STRIPE_WEBHOOK_SECRET = "whsec_test";
    mocks.getUserById.mockResolvedValue({
      id: "user_123",
      email: "owner@example.com",
      stripeCustomerId: null,
    });
    mocks.getOrCreateBillingOrganization.mockResolvedValue({
      id: "org_123",
      name: "Owner's Venture",
    });
    mocks.ensureStripeCustomer.mockResolvedValue("cus_123");
    mocks.reconcileUserSubscription.mockResolvedValue({
      userId: "user_123",
      customerId: "cus_123",
      organizationId: "org_123",
      subscriptionId: "sub_123",
      subscriptionStatus: "active",
      entitled: true,
    });
    mocks.applyStripeWebhookEvent.mockResolvedValue({
      processed: true,
      entitled: true,
    });
    mocks.processWebhook.mockResolvedValue(undefined);
    mocks.stripe.webhooks.constructEvent.mockImplementation((payload: Buffer) =>
      JSON.parse(payload.toString("utf8")),
    );
  });

  it("requires authentication before creating Checkout", async () => {
    const response = await request(createApp())
      .post("/api/stripe/create-checkout-session")
      .send({});

    expect(response.status).toBe(401);
    expect(response.body.error).toMatch(/logged in/i);
  });

  it("returns the publishable Stripe configuration", async () => {
    const response = await request(createApp()).get("/api/stripe/config");

    expect(response.status).toBe(200);
    expect(response.body.publishableKey).toBe("pk_test_123");
  });

  it("creates a Pro Checkout session bound to the user and organization", async () => {
    const response = await request(createApp("user_123"))
      .post("/api/stripe/create-checkout-session")
      .set("Origin", "http://localhost:5000")
      .send({});

    expect(response.status).toBe(200);
    expect(response.body.url).toBe("https://checkout.stripe.test/session");
    expect(mocks.getOrCreateBillingOrganization).toHaveBeenCalledWith(
      "user_123",
      null,
    );
    expect(mocks.ensureStripeCustomer).toHaveBeenCalledWith(
      mocks.stripe,
      expect.objectContaining({
        userId: "user_123",
        organizationId: "org_123",
      }),
    );
    expect(mocks.stripe.checkout.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        customer: "cus_123",
        client_reference_id: "user_123",
        mode: "subscription",
        metadata: {
          ventureGuideUserId: "user_123",
          ventureGuideOrganizationId: "org_123",
        },
        subscription_data: expect.objectContaining({
          metadata: {
            ventureGuideUserId: "user_123",
            ventureGuideOrganizationId: "org_123",
          },
        }),
        success_url:
          "http://localhost:5000/dashboard?upgrade=success&session_id={CHECKOUT_SESSION_ID}",
        cancel_url: "http://localhost:5000/pricing?upgrade=cancelled",
      }),
      expect.any(Object),
    );
  });

  it("prevents a second Checkout for an already-entitled customer", async () => {
    mocks.getUserById.mockResolvedValueOnce({
      id: "user_123",
      email: "owner@example.com",
      stripeCustomerId: "cus_existing",
    });

    const response = await request(createApp("user_123"))
      .post("/api/stripe/create-checkout-session")
      .send({});

    expect(response.status).toBe(409);
    expect(response.body.error).toMatch(/already has an active Pro/i);
    expect(mocks.stripe.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("requires authentication before opening the billing portal", async () => {
    const response = await request(createApp())
      .post("/api/stripe/create-portal-session")
      .send({});

    expect(response.status).toBe(401);
  });

  it("returns a clear error when no Stripe customer exists", async () => {
    const response = await request(createApp("user_123"))
      .post("/api/stripe/create-portal-session")
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/No Stripe subscription/i);
  });

  it("opens the billing portal for an existing Stripe customer", async () => {
    mocks.getUserById.mockResolvedValueOnce({
      id: "user_123",
      email: "owner@example.com",
      stripeCustomerId: "cus_existing",
    });

    const response = await request(createApp("user_123"))
      .post("/api/stripe/create-portal-session")
      .send({});

    expect(response.status).toBe(200);
    expect(response.body.url).toBe("https://billing.stripe.test/portal");
    expect(mocks.reconcileUserSubscription).toHaveBeenCalledWith(
      mocks.stripe,
      "user_123",
    );
  });

  it("reconciles an authenticated account on demand", async () => {
    const response = await request(createApp("user_123"))
      .post("/api/stripe/reconcile")
      .send({});

    expect(response.status).toBe(200);
    expect(response.body.data.entitled).toBe(true);
    expect(mocks.reconcileUserSubscription).toHaveBeenCalledWith(
      mocks.stripe,
      "user_123",
    );
  });

  it("rejects a webhook without a signature", async () => {
    const response = await request(createApp())
      .post("/api/stripe/webhook")
      .send({ id: "evt_1", type: "checkout.session.completed" });

    expect(response.status).toBe(400);
    expect(mocks.applyStripeWebhookEvent).not.toHaveBeenCalled();
  });

  it("fails closed when the signing secret is absent", async () => {
    mocks.runtimeEnv.STRIPE_WEBHOOK_SECRET = undefined;

    const response = await request(createApp())
      .post("/api/stripe/webhook")
      .set("stripe-signature", "test_signature")
      .send({ id: "evt_1", type: "checkout.session.completed" });

    expect(response.status).toBe(503);
    expect(mocks.stripe.webhooks.constructEvent).not.toHaveBeenCalled();
    expect(mocks.applyStripeWebhookEvent).not.toHaveBeenCalled();
  });

  it("verifies the signature before invoking either webhook processor", async () => {
    mocks.stripe.webhooks.constructEvent.mockImplementationOnce(() => {
      throw new Error("bad signature");
    });

    const response = await request(createApp())
      .post("/api/stripe/webhook")
      .set("stripe-signature", "invalid")
      .send({ id: "evt_invalid", type: "checkout.session.completed" });

    expect(response.status).toBe(400);
    expect(mocks.processWebhook).not.toHaveBeenCalled();
    expect(mocks.applyStripeWebhookEvent).not.toHaveBeenCalled();
  });

  it("applies a verified webhook and emits an application event", async () => {
    const event = {
      id: "evt_checkout",
      type: "checkout.session.completed",
      data: { object: { customer: "cus_123" } },
    };

    const response = await request(createApp())
      .post("/api/stripe/webhook")
      .set("stripe-signature", "test_signature")
      .send(event);

    expect(response.status).toBe(200);
    expect(mocks.processWebhook).toHaveBeenCalledOnce();
    expect(mocks.applyStripeWebhookEvent).toHaveBeenCalledWith(event, mocks.stripe);
    expect(mocks.eventEmit).toHaveBeenCalledWith("stripe.event", {
      type: event.type,
      objectId: event.id,
    });
  });

  it("keeps replayed webhook events as no-ops", async () => {
    mocks.applyStripeWebhookEvent.mockResolvedValueOnce({ processed: false });
    const event = {
      id: "evt_duplicate",
      type: "customer.subscription.updated",
      data: { object: { customer: "cus_123", status: "active" } },
    };

    const response = await request(createApp())
      .post("/api/stripe/webhook")
      .set("stripe-signature", "test_signature")
      .send(event);

    expect(response.status).toBe(200);
    expect(mocks.eventEmit).not.toHaveBeenCalled();
  });

  it("returns 500 so Stripe retries an atomic side-effect failure", async () => {
    mocks.applyStripeWebhookEvent.mockRejectedValueOnce(
      new Error("database unavailable"),
    );

    const response = await request(createApp())
      .post("/api/stripe/webhook")
      .set("stripe-signature", "test_signature")
      .send({
        id: "evt_retry",
        type: "customer.subscription.deleted",
        data: { object: { customer: "cus_123", status: "canceled" } },
      });

    expect(response.status).toBe(500);
    expect(response.body.received).toBe(false);
  });
});
