import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

vi.mock("../server/storage", () => ({
  storage: {
    updateUser: vi.fn().mockResolvedValue(undefined),
    getUserByStripeCustomerId: vi
      .fn()
      .mockResolvedValue({ id: "user_123", subscriptionStatus: "inactive" }),
  },
}));

vi.mock("../server/auth", () => ({
  getUserById: vi
    .fn()
    .mockResolvedValue({
      id: "user_123",
      email: "owner@example.com",
      stripeCustomerId: null,
    }),
}));

vi.mock("../server/stripeClient", () => ({
  getUncachableStripeClient: vi.fn().mockResolvedValue({
    products: {
      search: vi.fn().mockResolvedValue({ data: [{ id: "prod_123" }] }),
    },
    prices: {
      list: vi
        .fn()
        .mockResolvedValue({
          data: [{ id: "price_monthly", recurring: { interval: "month" } }],
        }),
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
  }),
  getStripePublishableKey: vi.fn().mockResolvedValue("pk_test_123"),
}));

vi.mock("../server/webhookHandlers", () => ({
  WebhookHandlers: {
    processWebhook: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock("../server/lib/event-bus", () => ({
  eventBus: {
    emit: vi.fn(),
  },
}));

import { registerStripeRoutes } from "../server/routes/stripe";
import { storage } from "../server/storage";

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

describe("stripe routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("requires authentication before creating a checkout session", async () => {
    const response = await request(createApp())
      .post("/api/stripe/create-checkout-session")
      .send({});

    expect(response.status).toBe(401);
    expect(response.body.error).toMatch(/logged in/i);
  });

  it("returns the publishable Stripe config", async () => {
    const response = await request(createApp()).get("/api/stripe/config");

    expect(response.status).toBe(200);
    expect(response.body.publishableKey).toBe("pk_test_123");
  });

  it("upgrades the user on checkout.session.completed webhook events", async () => {
    const event = {
      id: "evt_123",
      type: "checkout.session.completed",
      data: {
        object: {
          metadata: { userId: "user_123" },
          customer: "cus_123",
        },
      },
    };

    const response = await request(createApp())
      .post("/api/stripe/webhook")
      .set("stripe-signature", "test_signature")
      .send(event);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ received: true });
    expect(storage.updateUser).toHaveBeenCalledWith(
      "user_123",
      expect.objectContaining({
        role: "pro",
        subscriptionStatus: "active",
        stripeCustomerId: "cus_123",
      }),
    );
  });
});
