import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

const partnerRow = {
  id: 42,
  name: "Acme Bank",
  category: "Banking",
  description: "Test partner",
  affiliateUrl: "https://acme.example/affiliate",
  regularUrl: "https://acme.example",
  recommended: "true",
  recommendedReason: "test",
  wizardSteps: [10],
  features: ["No fees"],
  active: "true",
  createdAt: new Date(),
  updatedAt: new Date(),
};

const insertedClicks: Array<{ partnerId: number; referrerPage: string | null }> = [];

vi.mock("../server/db", () => {
  // Build small chainable shims that emulate the bits of the drizzle query
  // builder used by partners.ts. Uses a tiny in-memory store so the
  // affiliate-click insert is observable from the test.
  function selectFromPartners() {
    let filterId: number | undefined;
    const builder: {
      where(predicate: { id?: number }): typeof builder;
      orderBy(): typeof builder;
      limit(): Promise<typeof partnerRow[]>;
      then(resolve: (rows: typeof partnerRow[]) => unknown): unknown;
    } = {
      where(predicate: { id?: number }) {
        if (predicate?.id !== undefined) filterId = predicate.id;
        return builder;
      },
      orderBy() {
        return builder;
      },
      async limit() {
        if (filterId !== undefined && filterId !== partnerRow.id) return [];
        return [partnerRow];
      },
      then(resolve) {
        return Promise.resolve([partnerRow]).then(resolve);
      },
    };
    return builder;
  }

  return {
    db: {
      select() {
        return {
          from(table: { _table?: string } | undefined) {
            if (table?._table === "partner_clicks") {
              return {
                where: () => Promise.resolve([]),
              };
            }
            return selectFromPartners();
          },
        };
      },
      insert(table: { _table?: string } | undefined) {
        return {
          values(row: { partnerId: number; referrerPage: string | null }) {
            if (table?._table === "partner_clicks") {
              insertedClicks.push(row);
            }
            return { returning: async () => [{ id: 1, ...row }] };
          },
        };
      },
    },
  };
});

// Tag the schema mock so vi.mock("../server/db") above can detect which
// table is being queried. Each column is also a string so reads like
// `partners.id` are stable across the whole test file.
vi.mock("@shared/schema", () => ({
  partners: Object.assign(
    { id: "id", active: "active", category: "category", name: "name" },
    { _table: "partners" },
  ),
  partnerClicks: Object.assign(
    { partnerId: "partner_id" },
    { _table: "partner_clicks" },
  ),
}));

vi.mock("drizzle-orm", () => ({
  eq: (column: string, value: unknown) => ({ [column]: value }),
  and: (...predicates: unknown[]) => Object.assign({}, ...predicates),
}));

vi.mock("../server/startupTasks", () => ({
  runStartupTask: vi.fn(),
}));

vi.mock("../server/lib/observability", () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));

import { registerPartnerRoutes } from "../server/routes/partners";

function createApp() {
  const app = express();
  app.use(express.json());
  registerPartnerRoutes(app);
  return app;
}

describe("partners routes", () => {
  beforeEach(() => {
    insertedClicks.length = 0;
    vi.clearAllMocks();
  });

  it("GET /api/partners returns active partners as { data }", async () => {
    const response = await request(createApp()).get("/api/partners");
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].name).toBe("Acme Bank");
  });

  it("GET /api/partners/:id/redirect logs a partnerClicks row before redirecting", async () => {
    const response = await request(createApp())
      .get("/api/partners/42/redirect")
      .query({ ref: "wizard-step-10" });

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe(partnerRow.affiliateUrl);
    expect(insertedClicks).toHaveLength(1);
    expect(insertedClicks[0]).toEqual({
      partnerId: 42,
      referrerPage: "wizard-step-10",
    });
  });

  it("GET /api/partners/:id/redirect rejects non-numeric IDs with 400", async () => {
    const response = await request(createApp()).get("/api/partners/not-a-number/redirect");
    expect(response.status).toBe(400);
    expect(insertedClicks).toHaveLength(0);
  });

  it("GET /api/partners/:id/redirect returns 404 for unknown partners", async () => {
    const response = await request(createApp()).get("/api/partners/9999/redirect");
    expect(response.status).toBe(404);
    expect(insertedClicks).toHaveLength(0);
  });
});
