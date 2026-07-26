import type Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";

const database = vi.hoisted(() => {
  const eventIds = new Set<string>();
  const state = {
    userRole: "user",
    userStatus: "inactive",
    userCustomerId: "cus_123" as string | null,
    organizationPlan: "free",
    organizationCustomerId: null as string | null,
    entitlementPlan: "free",
    entitlementFeatures: {} as Record<string, unknown>,
    entitlementWrites: 0,
  };

  const query = vi.fn(
    async (statement: string, parameters: unknown[] = []) => {
      const sql = statement.replace(/\s+/g, " ").trim();

      if (
        sql === "BEGIN" ||
        sql === "COMMIT" ||
        sql === "ROLLBACK" ||
        sql.includes("pg_advisory_xact_lock")
      ) {
        return { rows: [], rowCount: 0 };
      }

      if (sql.includes("INSERT INTO stripe_events")) {
        const eventId = String(parameters[0]);
        if (eventIds.has(eventId)) {
          return { rows: [], rowCount: 0 };
        }
        eventIds.add(eventId);
        return { rows: [{ id: eventId }], rowCount: 1 };
      }

      if (
        sql.includes("FROM organizations AS organization") &&
        sql.includes("membership.user_id = $2")
      ) {
        return { rows: [{ id: "org_123" }], rowCount: 1 };
      }

      if (
        sql.includes("FROM organization_members AS membership") &&
        sql.includes("ORDER BY")
      ) {
        return {
          rows: [{ id: "org_123", name: "Owner's Venture" }],
          rowCount: 1,
        };
      }

      if (sql.startsWith("SELECT id FROM users WHERE stripe_customer_id")) {
        return { rows: [{ id: "user_123" }], rowCount: 1 };
      }

      if (sql.startsWith("SELECT id FROM organizations WHERE stripe_customer_id")) {
        return { rows: [{ id: "org_123" }], rowCount: 1 };
      }

      if (sql.startsWith("UPDATE users")) {
        const entitled = Boolean(parameters[1]);
        state.userRole = entitled ? "pro" : "user";
        state.userStatus = String(parameters[2]);
        state.userCustomerId =
          (parameters[3] as string | null) ?? state.userCustomerId;
        return { rows: [], rowCount: 1 };
      }

      if (sql.startsWith("UPDATE organizations")) {
        state.organizationPlan = String(parameters[1]);
        state.organizationCustomerId =
          (parameters[2] as string | null) ?? state.organizationCustomerId;
        return { rows: [], rowCount: 1 };
      }

      if (sql.includes("INSERT INTO organization_entitlements")) {
        state.entitlementPlan = String(parameters[1]);
        state.entitlementFeatures = JSON.parse(String(parameters[2]));
        state.entitlementWrites += 1;
        return { rows: [], rowCount: 1 };
      }

      throw new Error(`Unexpected SQL in Stripe test: ${sql}`);
    },
  );

  const client = {
    query,
    release: vi.fn(),
  };

  return {
    eventIds,
    state,
    query,
    client,
    pool: {
      connect: vi.fn().mockResolvedValue(client),
      query: vi.fn(),
    },
  };
});

vi.mock("../server/db", () => ({
  pool: database.pool,
}));

import {
  applyStripeWebhookEvent,
  reconcileUserSubscription,
} from "../server/services/stripe-subscriptions";

describe("Stripe subscription entitlement service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    database.eventIds.clear();
    database.state.userRole = "user";
    database.state.userStatus = "inactive";
    database.state.userCustomerId = "cus_123";
    database.state.organizationPlan = "free";
    database.state.organizationCustomerId = null;
    database.state.entitlementPlan = "free";
    database.state.entitlementFeatures = {};
    database.state.entitlementWrites = 0;
  });

  it("upgrades both the user and organization for a completed Checkout", async () => {
    const result = await applyStripeWebhookEvent({
      id: "evt_checkout",
      type: "checkout.session.completed",
      data: {
        object: {
          client_reference_id: "user_123",
          customer: "cus_123",
          payment_status: "paid",
          metadata: {
            ventureGuideUserId: "user_123",
            ventureGuideOrganizationId: "org_123",
          },
        },
      },
    } as unknown as Stripe.Event);

    expect(result).toEqual({ processed: true, entitled: true });
    expect(database.state.userRole).toBe("pro");
    expect(database.state.userStatus).toBe("active");
    expect(database.state.organizationPlan).toBe("pro");
    expect(database.state.entitlementPlan).toBe("pro");
    expect(database.state.entitlementFeatures).toEqual(
      expect.objectContaining({
        formationWizard: true,
        fullDocumentLibrary: true,
        fundingDirectory: true,
      }),
    );
  });

  it("downgrades the user and organization when Stripe deletes a subscription", async () => {
    await applyStripeWebhookEvent({
      id: "evt_deleted",
      type: "customer.subscription.deleted",
      data: {
        object: {
          customer: "cus_123",
          status: "canceled",
          metadata: {
            ventureGuideUserId: "user_123",
            ventureGuideOrganizationId: "org_123",
          },
        },
      },
    } as unknown as Stripe.Event);

    expect(database.state.userRole).toBe("user");
    expect(database.state.userStatus).toBe("inactive");
    expect(database.state.organizationPlan).toBe("free");
    expect(database.state.entitlementPlan).toBe("free");
    expect(database.state.entitlementFeatures).toEqual(
      expect.objectContaining({
        formationWizard: false,
        fullDocumentLibrary: false,
      }),
    );
  });

  it("does not let an older cancellation event override a current active subscription", async () => {
    const stripe = {
      subscriptions: {
        list: vi.fn().mockResolvedValue({
          data: [
            {
              id: "sub_current",
              customer: "cus_123",
              created: 200,
              status: "active",
              metadata: {
                ventureGuideUserId: "user_123",
                ventureGuideOrganizationId: "org_123",
              },
            },
          ],
        }),
      },
    } as unknown as Stripe;

    await applyStripeWebhookEvent(
      {
        id: "evt_stale_deleted",
        type: "customer.subscription.deleted",
        data: {
          object: {
            customer: "cus_123",
            status: "canceled",
            metadata: {
              ventureGuideUserId: "user_123",
              ventureGuideOrganizationId: "org_123",
            },
          },
        },
      } as unknown as Stripe.Event,
      stripe,
    );

    expect(database.state.userRole).toBe("pro");
    expect(database.state.userStatus).toBe("active");
    expect(database.state.organizationPlan).toBe("pro");
  });

  it("keeps Pro access while marking a failed invoice past due", async () => {
    await applyStripeWebhookEvent({
      id: "evt_past_due",
      type: "invoice.payment_failed",
      data: {
        object: {
          customer: "cus_123",
        },
      },
    } as unknown as Stripe.Event);

    expect(database.state.userRole).toBe("pro");
    expect(database.state.userStatus).toBe("past_due");
    expect(database.state.organizationPlan).toBe("pro");
  });

  it("makes a replayed event a no-op", async () => {
    const event = {
      id: "evt_duplicate",
      type: "checkout.session.completed",
      data: {
        object: {
          customer: "cus_123",
          payment_status: "paid",
          metadata: {
            ventureGuideUserId: "user_123",
            ventureGuideOrganizationId: "org_123",
          },
        },
      },
    } as unknown as Stripe.Event;

    const first = await applyStripeWebhookEvent(event);
    const writesAfterFirst = database.state.entitlementWrites;
    const second = await applyStripeWebhookEvent(event);

    expect(first.processed).toBe(true);
    expect(second).toEqual({ processed: false });
    expect(database.state.entitlementWrites).toBe(writesAfterFirst);
  });

  it("recovers missed webhook state by reconciling from Stripe", async () => {
    database.pool.query.mockResolvedValueOnce({
      rows: [{ id: "user_123", stripe_customer_id: "cus_123" }],
      rowCount: 1,
    });
    const stripe = {
      subscriptions: {
        list: vi.fn().mockResolvedValue({
          data: [
            {
              id: "sub_123",
              customer: "cus_123",
              created: 100,
              status: "active",
              metadata: {
                ventureGuideOrganizationId: "org_123",
              },
            },
          ],
        }),
      },
    } as unknown as Stripe;

    const result = await reconcileUserSubscription(stripe, "user_123");

    expect(result).toEqual(
      expect.objectContaining({
        subscriptionId: "sub_123",
        subscriptionStatus: "active",
        entitled: true,
        organizationId: "org_123",
      }),
    );
    expect(database.state.userRole).toBe("pro");
    expect(database.state.organizationPlan).toBe("pro");
    expect(database.state.entitlementPlan).toBe("pro");
  });

  it("uses one transaction for dedupe and entitlement side effects", async () => {
    await applyStripeWebhookEvent({
      id: "evt_atomic",
      type: "checkout.session.completed",
      data: {
        object: {
          customer: "cus_123",
          payment_status: "paid",
          metadata: {
            ventureGuideUserId: "user_123",
            ventureGuideOrganizationId: "org_123",
          },
        },
      },
    } as unknown as Stripe.Event);

    const statements = database.query.mock.calls.map(([sql]) =>
      String(sql).replace(/\s+/g, " ").trim(),
    );
    expect(statements[0]).toBe("BEGIN");
    expect(statements.some((sql) => sql.includes("INSERT INTO stripe_events"))).toBe(
      true,
    );
    expect(statements.some((sql) => sql.startsWith("UPDATE users"))).toBe(true);
    expect(
      statements.some((sql) => sql.includes("INSERT INTO organization_entitlements")),
    ).toBe(true);
    expect(statements.at(-1)).toBe("COMMIT");
  });
});
