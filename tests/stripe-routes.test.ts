import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

const { stripeEventsStore, dbMock } = vi.hoisted(() => {
  const store = new Set<string>();

  function buildOnConflict() {
    let pendingValue: { id: string; type: string } | null = null;
    const builder = {
      values(row: { id: string; type: string }) {
        pendingValue = row;
        return builder;
      },
      onConflictDoNothing() {
        return builder;
      },
      returning() {
        const row = pendingValue;
        if (!row) return Promise.resolve([]);
        if (store.has(row.id)) {
          // ON CONFLICT DO NOTHING returns zero rows for duplicates.
          return Promise.resolve([]);
        }
        store.add(row.id);
        return Promise.resolve([{ id: row.id }]);
      },
    };
    return builder;
  }

  return {
    stripeEventsStore: store,
    dbMock: {
      insert: () => buildOnConflict(),
    },
  };
});

vi.mock("../server/db", () => ({ db: dbMock }));

vi.mock("@shared/schema", () => ({
  stripeEvents: { id: "id", type: "type" },
}));

vi.mock("drizzle-orm", () => ({
  eq: (col: string, value: unknown) => ({ [col]: value }),
}));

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
    stripeEventsStore.clear();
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

  it("rejects webhook requests without a stripe-signature header", async () => {
    const response = await request(createApp())
      .post("/api/stripe/webhook")
      .send({ type: "checkout.session.completed" });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/stripe-signature/i);
  });

  it("upgrades a user on customer.subscription.created with active status", async () => {
    const event = {
      id: "evt_sub_created",
      type: "customer.subscription.created",
      data: {
        object: {
          customer: "cus_active",
          status: "active",
        },
      },
    };

    const response = await request(createApp())
      .post("/api/stripe/webhook")
      .set("stripe-signature", "test_signature")
      .send(event);

    expect(response.status).toBe(200);
    expect(storage.updateUser).toHaveBeenCalledWith(
      "user_123",
      expect.objectContaining({
        role: "pro",
        subscriptionStatus: "active",
        stripeCustomerId: "cus_active",
      }),
    );
  });

  it("downgrades a user on customer.subscription.deleted", async () => {
    const event = {
      id: "evt_sub_deleted",
      type: "customer.subscription.deleted",
      data: {
        object: {
          customer: "cus_deleted",
          status: "canceled",
        },
      },
    };

    const response = await request(createApp())
      .post("/api/stripe/webhook")
      .set("stripe-signature", "test_signature")
      .send(event);

    expect(response.status).toBe(200);
    expect(storage.updateUser).toHaveBeenCalledWith(
      "user_123",
      expect.objectContaining({
        role: "user",
        subscriptionStatus: "inactive",
      }),
    );
  });

  it("downgrades a user on customer.subscription.updated when status becomes canceled", async () => {
    const event = {
      id: "evt_sub_updated",
      type: "customer.subscription.updated",
      data: {
        object: {
          customer: "cus_updated",
          status: "canceled",
        },
      },
    };

    const response = await request(createApp())
      .post("/api/stripe/webhook")
      .set("stripe-signature", "test_signature")
      .send(event);

    expect(response.status).toBe(200);
    expect(storage.updateUser).toHaveBeenCalledWith(
      "user_123",
      expect.objectContaining({
        role: "user",
        subscriptionStatus: "inactive",
      }),
    );
  });

  it("marks subscription past_due (without downgrading) on invoice.payment_failed", async () => {
    const event = {
      id: "evt_invoice_failed",
      type: "invoice.payment_failed",
      data: {
        object: {
          customer: "cus_past_due",
        },
      },
    };

    const response = await request(createApp())
      .post("/api/stripe/webhook")
      .set("stripe-signature", "test_signature")
      .send(event);

    expect(response.status).toBe(200);
    expect(storage.updateUser).toHaveBeenCalledWith(
      "user_123",
      { subscriptionStatus: "past_due" },
    );
  });

  it("returns 400 when express.json did not capture a raw body (non-JSON content-type)", async () => {
    const response = await request(createApp())
      .post("/api/stripe/webhook")
      .set("stripe-signature", "test_signature")
      .set("Content-Type", "text/plain")
      .send("not json at all");

    // express.json only fires on application/json, so the route's rawBody
    // guard fires first.
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/raw request body/i);
  });

  describe("portal sessions", () => {
    it("requires authentication", async () => {
      const response = await request(createApp()).post(
        "/api/stripe/create-portal-session",
      );
      expect(response.status).toBe(401);
    });

    it("returns 400 when the user has no stripeCustomerId", async () => {
      const response = await request(createApp("user_123")).post(
        "/api/stripe/create-portal-session",
      );
      expect(response.status).toBe(400);
      expect(response.body.error).toMatch(/no active subscription/i);
    });
  });

  describe("webhook idempotency", () => {
    it("skips side effects on duplicate event.id delivery", async () => {
      const event = {
        id: "evt_dedupe_1",
        type: "checkout.session.completed",
        data: {
          object: {
            metadata: { userId: "user_123" },
            customer: "cus_dedupe",
          },
        },
      };

      const first = await request(createApp())
        .post("/api/stripe/webhook")
        .set("stripe-signature", "test_signature")
        .send(event);
      expect(first.status).toBe(200);
      const firstCallCount = vi.mocked(storage.updateUser).mock.calls.length;
      expect(firstCallCount).toBeGreaterThanOrEqual(1);

      const second = await request(createApp())
        .post("/api/stripe/webhook")
        .set("stripe-signature", "test_signature")
        .send(event);
      expect(second.status).toBe(200);
      // updateUser must NOT fire a second time for the same event.
      expect(vi.mocked(storage.updateUser).mock.calls.length).toBe(firstCallCount);
    });
  });
});
