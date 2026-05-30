import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

vi.mock("../server/db", () => ({
  db: {
    select: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("../server/middleware/auth", () => ({
  requireAuth: (_req: any, _res: any, next: any) => next(),
  requireAdminOrDeveloper: (_req: any, _res: any, next: any) => next(),
}));

vi.mock("@shared/schema", () => ({
  formationLaunchPackages: {
    id: "id",
    userId: "userId",
    createdAt: "createdAt",
  },
}));

vi.mock("drizzle-orm", () => ({
  and: (...args: unknown[]) => ({ and: args }),
  desc: (col: unknown) => ({ desc: col }),
  eq: (col: string, val: unknown) => ({ eq: [col, val] }),
}));

import { db } from "../server/db";
import { registerFormationRoutes } from "../server/routes/formation";

function buildApp(userId?: string) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as any).session = { userId: userId ?? null };
    next();
  });
  registerFormationRoutes(app);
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

function mockDeleteReturns(rows: unknown[]) {
  vi.mocked(db.delete).mockReturnValue({
    where: vi.fn().mockReturnValue({
      returning: vi.fn().mockResolvedValue(rows),
    }),
  } as any);
}

describe("GET /api/formation/packages", () => {
  beforeEach(() => vi.clearAllMocks());

  it("requires authentication", async () => {
    const response = await request(buildApp()).get("/api/formation/packages");
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("returns the authenticated user's packages", async () => {
    mockSelectReturns([
      { id: 1, userId: "user-1", title: "Acme" },
      { id: 2, userId: "user-1", title: "Beta" },
    ]);
    const response = await request(buildApp("user-1")).get(
      "/api/formation/packages",
    );
    expect(response.status).toBe(200);
    expect(response.body.data.items).toHaveLength(2);
  });
});

describe("GET /api/formation/packages/:id", () => {
  beforeEach(() => vi.clearAllMocks());

  it("requires authentication", async () => {
    const response = await request(buildApp()).get(
      "/api/formation/packages/7",
    );
    expect(response.status).toBe(401);
  });

  it("rejects a non-integer id with 400", async () => {
    const response = await request(buildApp("user-1")).get(
      "/api/formation/packages/abc",
    );
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("BAD_REQUEST");
  });

  it("returns 404 when the package does not belong to the user", async () => {
    mockSelectReturns([]);
    const response = await request(buildApp("user-1")).get(
      "/api/formation/packages/99",
    );
    expect(response.status).toBe(404);
  });

  it("returns the package when ownership matches", async () => {
    mockSelectReturns([{ id: 7, userId: "user-1", title: "Acme" }]);
    const response = await request(buildApp("user-1")).get(
      "/api/formation/packages/7",
    );
    expect(response.status).toBe(200);
    expect(response.body.data.package.id).toBe(7);
  });
});

describe("DELETE /api/formation/packages/:id", () => {
  beforeEach(() => vi.clearAllMocks());

  it("requires authentication", async () => {
    const response = await request(buildApp()).delete(
      "/api/formation/packages/7",
    );
    expect(response.status).toBe(401);
  });

  it("returns 404 when nothing was deleted (wrong user or missing row)", async () => {
    mockDeleteReturns([]);
    const response = await request(buildApp("user-2")).delete(
      "/api/formation/packages/7",
    );
    expect(response.status).toBe(404);
  });

  it("returns 200 with the deleted id on success", async () => {
    mockDeleteReturns([{ id: 7 }]);
    const response = await request(buildApp("user-1")).delete(
      "/api/formation/packages/7",
    );
    expect(response.status).toBe(200);
    expect(response.body.data.deletedId).toBe(7);
  });
});
