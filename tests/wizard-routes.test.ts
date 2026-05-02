import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

vi.mock("../server/db", () => {
  const selectLimit = vi
    .fn()
    .mockResolvedValue([
      {
        id: 1,
        userId: "user_123",
        currentStep: 3,
        data: { businessName: "Acme" },
        completed: false,
      },
    ]);
  const selectWhere = vi.fn(() => ({ limit: selectLimit }));
  const selectFrom = vi.fn(() => ({ where: selectWhere }));
  const select = vi.fn(() => ({ from: selectFrom }));

  const updateReturning = vi
    .fn()
    .mockResolvedValue([
      {
        id: 1,
        userId: "user_123",
        currentStep: 4,
        data: { businessName: "Acme" },
        completed: false,
      },
    ]);
  const updateWhere = vi.fn(() => ({ returning: updateReturning }));
  const updateSet = vi.fn(() => ({ where: updateWhere }));
  const update = vi.fn(() => ({ set: updateSet }));

  const insertReturning = vi
    .fn()
    .mockResolvedValue([
      {
        id: 2,
        userId: "user_123",
        currentStep: 1,
        data: {},
        completed: false,
      },
    ]);
  const insertValues = vi.fn(() => ({ returning: insertReturning }));
  const insert = vi.fn(() => ({ values: insertValues }));

  return {
    db: { select, update, insert },
  };
});

vi.mock("../server/auth", () => ({
  getUserById: vi.fn().mockResolvedValue({ id: "user_123", role: "pro" }),
}));

import { registerWizardRoutes } from "../server/routes/wizard";

function createApp(userId?: string) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as express.Request & { session: any }).session = {
      userId: userId ?? null,
      userRole: userId ? "user" : null,
    };
    next();
  });
  registerWizardRoutes(app);
  return app;
}

describe("wizard routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects anonymous access to wizard progress", async () => {
    const response = await request(createApp()).get("/api/wizard/progress");

    expect(response.status).toBe(401);
    expect(response.body.error).toMatch(/authentication required/i);
  });

  it("rejects invalid step numbers when saving progress", async () => {
    const { getUserById } = await import("../server/auth");
    vi.mocked(getUserById).mockResolvedValue({ id: "user_123", role: "pro" } as any);

    const response = await request(createApp("user_123"))
      .put("/api/wizard/progress")
      .send({ currentStep: 11, data: {} });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/invalid step number/i);
  });

  it("returns saved wizard progress for authenticated users", async () => {
    const { getUserById } = await import("../server/auth");
    vi.mocked(getUserById).mockResolvedValue({ id: "user_123", role: "pro" } as any);

    const response = await request(createApp("user_123")).get(
      "/api/wizard/progress",
    );

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual(
      expect.objectContaining({
        userId: "user_123",
        currentStep: 3,
      }),
    );
  });
});
