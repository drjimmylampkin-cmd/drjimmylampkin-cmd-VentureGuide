import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

vi.mock("../server/db", () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock("../server/middleware/auth", () => ({
  requireAuth: (_req: any, _res: any, next: any) => next(),
  requireAdminOrDeveloper: (_req: any, _res: any, next: any) => next(),
}));

vi.mock("@shared/schema", () => ({
  formationFilings: {
    id: "id",
    userId: "userId",
    packageId: "packageId",
    stateAbbr: "stateAbbr",
    createdAt: "createdAt",
  },
  formationLaunchPackages: {
    id: "id",
    userId: "userId",
  },
}));

vi.mock("drizzle-orm", () => ({
  and: (...args: unknown[]) => ({ and: args }),
  desc: (col: unknown) => ({ desc: col }),
  eq: (col: string, val: unknown) => ({ eq: [col, val] }),
}));

import { db } from "../server/db";
import { registerFormationFilingRoutes } from "../server/routes/formation-filings";

function buildApp(userId?: string) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as any).session = { userId: userId ?? null };
    next();
  });
  registerFormationFilingRoutes(app);
  return app;
}

function mockSelectReturns(rows: unknown[]) {
  vi.mocked(db.select).mockReturnValue({
    from: vi.fn().mockReturnValue({
      where: vi.fn().mockReturnValue({
        orderBy: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue(rows),
        }),
        limit: vi.fn().mockResolvedValue(rows),
      }),
    }),
  } as any);
}

function mockInsertReturns(rows: unknown[]) {
  vi.mocked(db.insert).mockReturnValue({
    values: vi.fn().mockReturnValue({
      returning: vi.fn().mockResolvedValue(rows),
    }),
  } as any);
}

const validBody = {
  packageId: 5,
  stateAbbr: "WY",
  entityType: "llc",
  legalName: "Acme Holdings LLC",
  principalAddress: {
    line1: "1 Main St",
    city: "Cheyenne",
    state: "WY",
    postalCode: "82001",
  },
  registeredAgent: {
    name: "Agent Co",
    addressLine1: "2 Agent Rd",
    city: "Cheyenne",
    state: "WY",
    postalCode: "82001",
  },
  organizers: [{ name: "Jane Founder", email: "jane@example.com" }],
};

describe("GET /api/formation/filings", () => {
  beforeEach(() => vi.clearAllMocks());

  it("requires authentication", async () => {
    const response = await request(buildApp()).get("/api/formation/filings");
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("returns the authenticated user's filings", async () => {
    mockSelectReturns([
      { id: 1, userId: "user-1", legalName: "Acme" },
      { id: 2, userId: "user-1", legalName: "Beta" },
    ]);
    const response = await request(buildApp("user-1")).get(
      "/api/formation/filings",
    );
    expect(response.status).toBe(200);
    expect(response.body.data.items).toHaveLength(2);
  });
});

describe("GET /api/formation/filings/:id", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects a non-integer id with 400", async () => {
    const response = await request(buildApp("user-1")).get(
      "/api/formation/filings/abc",
    );
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("BAD_REQUEST");
  });

  it("returns 404 when the filing belongs to another user", async () => {
    mockSelectReturns([]);
    const response = await request(buildApp("user-2")).get(
      "/api/formation/filings/99",
    );
    expect(response.status).toBe(404);
  });

  it("returns the filing when ownership matches", async () => {
    mockSelectReturns([{ id: 7, userId: "user-1" }]);
    const response = await request(buildApp("user-1")).get(
      "/api/formation/filings/7",
    );
    expect(response.status).toBe(200);
    expect(response.body.data.filing.id).toBe(7);
  });
});

describe("POST /api/formation/filings", () => {
  beforeEach(() => vi.clearAllMocks());

  it("requires authentication", async () => {
    const response = await request(buildApp())
      .post("/api/formation/filings")
      .send(validBody);
    expect(response.status).toBe(401);
  });

  it("rejects an invalid body with a validation error", async () => {
    const response = await request(buildApp("user-1"))
      .post("/api/formation/filings")
      .send({ stateAbbr: "WY" });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 404 when the package does not belong to the user", async () => {
    mockSelectReturns([]);
    const response = await request(buildApp("user-1"))
      .post("/api/formation/filings")
      .send(validBody);
    expect(response.status).toBe(404);
  });

  it("persists a manual-review filing for an unconfigured state", async () => {
    mockSelectReturns([{ id: 5, userId: "user-1" }]);
    mockInsertReturns([
      { id: 11, userId: "user-1", provider: "manual-review", status: "requires_manual_review" },
    ]);
    const response = await request(buildApp("user-1"))
      .post("/api/formation/filings")
      .send(validBody);
    expect(response.status).toBe(201);
    expect(response.body.data.filing.status).toBe("requires_manual_review");
    expect(response.body.meta.warnings.join(" ")).toMatch(/human filing review/i);
  });
});

describe("POST /api/formation/filings/:id/refresh-status", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 422 when the filing has no external provider id", async () => {
    mockSelectReturns([
      { id: 7, userId: "user-1", stateAbbr: "WY", externalFilingId: null },
    ]);
    const response = await request(buildApp("user-1")).post(
      "/api/formation/filings/7/refresh-status",
    );
    expect(response.status).toBe(422);
  });

  it("returns 404 when the filing belongs to another user", async () => {
    mockSelectReturns([]);
    const response = await request(buildApp("user-2")).post(
      "/api/formation/filings/7/refresh-status",
    );
    expect(response.status).toBe(404);
  });
});
