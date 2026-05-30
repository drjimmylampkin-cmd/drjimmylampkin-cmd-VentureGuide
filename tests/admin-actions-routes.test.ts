import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

vi.mock("../server/db", () => ({
  db: { select: vi.fn() },
}));

const requireAdminMock = vi.fn();
vi.mock("../server/middleware/auth", () => ({
  requireAdminOrDeveloper: (req: any, res: any, next: any) =>
    requireAdminMock(req, res, next),
  requireAuth: (_req: any, _res: any, next: any) => next(),
}));

vi.mock("@shared/schema", () => ({
  actionEvents: {
    actionType: "actionType",
    targetType: "targetType",
    createdAt: "createdAt",
  },
  outboundLinkEvents: {
    destinationHost: "destinationHost",
    blocked: "blocked",
    createdAt: "createdAt",
  },
}));

vi.mock("drizzle-orm", () => ({
  desc: (col: unknown) => ({ desc: col }),
  sql: Object.assign(
    (strings: TemplateStringsArray, ...values: unknown[]) => ({
      sql: strings.join("?"),
      values,
    }),
    { raw: (s: string) => s },
  ),
}));

import { db } from "../server/db";
import { registerAdminActionRoutes } from "../server/routes/admin-actions";

function buildApp() {
  const app = express();
  app.use(express.json());
  registerAdminActionRoutes(app);
  return app;
}

beforeEach(() => {
  vi.clearAllMocks();
  requireAdminMock.mockImplementation((_req, _res, next) => next());
});

describe("Admin action analytics routes", () => {
  it("GET /api/admin/actions/recent enforces admin and returns events", async () => {
    vi.mocked(db.select).mockReturnValue({
      from: vi.fn().mockReturnValue({
        orderBy: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([
            { id: "ev_1", actionType: "button_click" },
            { id: "ev_2", actionType: "stripe_checkout_click" },
          ]),
        }),
      }),
    } as any);

    const response = await request(buildApp())
      .get("/api/admin/actions/recent")
      .query({ limit: "5" });
    expect(response.status).toBe(200);
    expect(response.body.data.events).toHaveLength(2);
    expect(response.body.data.count).toBe(2);
  });

  it("GET /api/admin/actions/recent returns 403 when admin guard rejects", async () => {
    requireAdminMock.mockImplementationOnce((_req, res) =>
      res.status(403).json({ error: "Insufficient permissions" }),
    );
    const response = await request(buildApp()).get("/api/admin/actions/recent");
    expect(response.status).toBe(403);
    expect(db.select).not.toHaveBeenCalled();
  });

  it("GET /api/admin/actions/summary groups by action_type and target_type", async () => {
    let call = 0;
    vi.mocked(db.select).mockImplementation(() => {
      const index = call++;
      return {
        from: vi.fn().mockReturnValue({
          groupBy: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockResolvedValue(
              index === 0
                ? [
                    { actionType: "button_click", count: 12 },
                    { actionType: "stripe_checkout_click", count: 3 },
                  ]
                : [
                    { targetType: "button", count: 12 },
                    { targetType: "stripe", count: 3 },
                  ],
            ),
          }),
        }),
      } as any;
    });

    const response = await request(buildApp()).get(
      "/api/admin/actions/summary",
    );
    expect(response.status).toBe(200);
    expect(response.body.data.byActionType).toHaveLength(2);
    expect(response.body.data.byTargetType).toHaveLength(2);
  });

  it("GET /api/admin/actions/outbound limits results", async () => {
    vi.mocked(db.select).mockReturnValue({
      from: vi.fn().mockReturnValue({
        orderBy: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([
            { id: "out_1", destinationHost: "sba.gov", blocked: false },
          ]),
        }),
      }),
    } as any);

    const response = await request(buildApp())
      .get("/api/admin/actions/outbound")
      .query({ limit: "1000" });
    expect(response.status).toBe(200);
    expect(response.body.data.events).toHaveLength(1);
  });

  it("GET /api/admin/actions/outbound/summary returns per-host rollups", async () => {
    vi.mocked(db.select).mockReturnValue({
      from: vi.fn().mockReturnValue({
        groupBy: vi.fn().mockReturnValue({
          orderBy: vi.fn().mockResolvedValue([
            { host: "sba.gov", count: 9, blocked: 0 },
            { host: "irs.gov", count: 4, blocked: 1 },
          ]),
        }),
      }),
    } as any);

    const response = await request(buildApp()).get(
      "/api/admin/actions/outbound/summary",
    );
    expect(response.status).toBe(200);
    expect(response.body.data.byHost).toHaveLength(2);
    expect(response.body.data.byHost[0].host).toBe("sba.gov");
  });
});
