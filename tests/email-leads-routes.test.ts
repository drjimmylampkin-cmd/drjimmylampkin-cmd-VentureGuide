import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

interface LeadRow {
  id: number;
  email: string;
  source: string;
  context: Record<string, unknown> | null;
  createdAt: Date;
}

const insertedLeads: LeadRow[] = [];
const userRolesById = new Map<string, string>();

vi.mock("../server/db", () => {
  function selectFrom(table: { _table?: string } | undefined) {
    let userIdFilter: string | undefined;
    let sourceFilter: string | undefined;
    const builder = {
      where(predicate: { id?: string; source?: string }) {
        if (predicate?.id) userIdFilter = predicate.id;
        if (predicate?.source) sourceFilter = predicate.source;
        return builder;
      },
      orderBy() {
        return builder;
      },
      limit() {
        return builder;
      },
      offset() {
        return builder;
      },
      then(resolve: (rows: unknown[]) => unknown) {
        if (table?._table === "users") {
          if (!userIdFilter) return Promise.resolve([]).then(resolve);
          const role = userRolesById.get(userIdFilter);
          return Promise.resolve(role ? [{ role }] : []).then(resolve);
        }
        if (table?._table === "email_leads_count") {
          // For the count query
          const filtered = sourceFilter
            ? insertedLeads.filter((l) => l.source === sourceFilter)
            : insertedLeads;
          return Promise.resolve([{ count: filtered.length }]).then(resolve);
        }
        // Default: list email leads
        const filtered = sourceFilter
          ? insertedLeads.filter((l) => l.source === sourceFilter)
          : insertedLeads;
        return Promise.resolve(filtered.slice().reverse()).then(resolve);
      },
    };
    return builder;
  }

  return {
    db: {
      select(shape?: { count?: unknown }) {
        if (shape?.count) {
          // count(*) query — divert via a synthetic table marker.
          return {
            from: () => selectFrom({ _table: "email_leads_count" }),
          };
        }
        return {
          from: (table: { _table?: string } | undefined) => selectFrom(table),
        };
      },
      insert(table: { _table?: string } | undefined) {
        return {
          values(row: Omit<LeadRow, "id" | "createdAt">) {
            if (table?._table === "email_leads") {
              const lead: LeadRow = {
                id: insertedLeads.length + 1,
                createdAt: new Date(),
                ...row,
              };
              insertedLeads.push(lead);
            }
            return {
              async returning() {
                return [{ id: insertedLeads[insertedLeads.length - 1]?.id ?? 1 }];
              },
            };
          },
        };
      },
    },
  };
});

vi.mock("@shared/schema", () => ({
  emailLeads: Object.assign(
    { id: "id", source: "source", createdAt: "createdAt" },
    { _table: "email_leads" },
  ),
  users: Object.assign({ id: "id", role: "role" }, { _table: "users" }),
}));

vi.mock("drizzle-orm", () => ({
  eq: (column: string, value: unknown) => ({ [column]: value }),
  desc: (col: unknown) => col,
  sql: (strings: TemplateStringsArray, ...values: unknown[]) => ({ strings, values }),
}));

vi.mock("../server/lib/observability", () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));

vi.mock("../server/routes/auth", () => ({
  getSessionUserId: (req: express.Request) =>
    (req as express.Request & { session?: { userId?: string } }).session?.userId ?? null,
}));

import { registerEmailLeadRoutes } from "../server/routes/email-leads";

function createApp(userId?: string) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as express.Request & { session: { userId?: string } }).session = {
      userId,
    };
    next();
  });
  registerEmailLeadRoutes(app);
  return app;
}

describe("email-leads routes", () => {
  beforeEach(() => {
    insertedLeads.length = 0;
    userRolesById.clear();
  });

  describe("POST /api/email-leads (public capture)", () => {
    it("accepts a valid lead and returns 201 with the new id", async () => {
      const response = await request(createApp())
        .post("/api/email-leads")
        .send({ email: "founder@example.com", source: "footer", context: { page: "/" } });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(insertedLeads).toHaveLength(1);
      expect(insertedLeads[0].email).toBe("founder@example.com");
    });

    it("rejects malformed emails with 400", async () => {
      const response = await request(createApp())
        .post("/api/email-leads")
        .send({ email: "not-an-email", source: "footer" });

      expect(response.status).toBe(400);
      expect(insertedLeads).toHaveLength(0);
    });

    it("rejects missing source with 400", async () => {
      const response = await request(createApp())
        .post("/api/email-leads")
        .send({ email: "founder@example.com" });

      expect(response.status).toBe(400);
    });
  });

  describe("GET /api/admin/email-leads (admin only)", () => {
    it("requires authentication", async () => {
      const response = await request(createApp()).get("/api/admin/email-leads");
      expect(response.status).toBe(401);
    });

    it("rejects authenticated non-admin users with 403", async () => {
      userRolesById.set("user_x", "user");
      const response = await request(createApp("user_x")).get("/api/admin/email-leads");
      expect(response.status).toBe(403);
      expect(response.body.error).toMatch(/permissions/i);
    });

    it("rejects pro users with 403 (only admin can manage users)", async () => {
      userRolesById.set("pro_y", "pro");
      const response = await request(createApp("pro_y")).get("/api/admin/email-leads");
      expect(response.status).toBe(403);
    });

    it("returns the lead list to admin users", async () => {
      userRolesById.set("admin_z", "admin");
      insertedLeads.push(
        { id: 1, email: "a@example.com", source: "footer", context: null, createdAt: new Date() },
        { id: 2, email: "b@example.com", source: "wizard", context: null, createdAt: new Date() },
      );
      const response = await request(createApp("admin_z")).get("/api/admin/email-leads");
      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(2);
      expect(response.body.leads).toHaveLength(2);
      expect(response.body.total).toBe(2);
    });
  });
});
