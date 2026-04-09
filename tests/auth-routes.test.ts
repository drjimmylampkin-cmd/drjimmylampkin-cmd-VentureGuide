import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

vi.mock("../server/auth", () => ({
  authenticateUser: vi.fn(),
  getUserById: vi.fn(),
  createUser: vi.fn(),
  getUserByEmail: vi.fn(),
}));

vi.mock("../server/db", () => {
  const updateWhere = vi.fn().mockResolvedValue(undefined);
  const updateSet = vi.fn(() => ({ where: updateWhere }));
  const update = vi.fn(() => ({ set: updateSet }));

  const selectLimit = vi.fn().mockResolvedValue([]);
  const selectWhere = vi.fn(() => ({ limit: selectLimit }));
  const selectFrom = vi.fn(() => ({ where: selectWhere }));
  const select = vi.fn(() => ({ from: selectFrom }));

  return {
    db: { update, select },
    __dbMocks: {
      update,
      updateSet,
      updateWhere,
      select,
      selectFrom,
      selectWhere,
      selectLimit,
    },
  };
});

vi.mock("../server/lib/event-bus", () => ({
  eventBus: {
    emit: vi.fn(),
  },
}));

import { registerAuthRoutes } from "../server/routes/auth";
import * as authModule from "../server/auth";
import { eventBus } from "../server/lib/event-bus";

function createApp() {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as express.Request & { session: any }).session = {
      regenerate: (cb: (err?: Error | null) => void) => cb(null),
      save: (cb: (err?: Error | null) => void) => cb(null),
      destroy: (cb: (err?: Error | null) => void) => cb(null),
      userId: null,
      userRole: null,
    };
    next();
  });
  registerAuthRoutes(app);
  return app;
}

describe("auth routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid login credentials", async () => {
    vi.mocked(authModule.authenticateUser).mockResolvedValue(null);

    const response = await request(createApp())
      .post("/api/auth/login")
      .send({ username: "demo", password: "wrong" });

    expect(response.status).toBe(401);
    expect(response.body.error).toMatch(/invalid credentials/i);
  });

  it("returns a generic forgot-password success response for unknown emails", async () => {
    vi.mocked(authModule.getUserByEmail).mockResolvedValue(null);

    const response = await request(createApp())
      .post("/api/auth/forgot-password")
      .send({ email: "missing@example.com" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: "If that email exists, a reset link has been sent.",
    });
  });

  it("does not leak password reset tokens in logs or emitted events", async () => {
    vi.mocked(authModule.getUserByEmail).mockResolvedValue({
      id: "user_123",
      email: "owner@example.com",
      username: "owner",
      role: "user",
    } as Awaited<ReturnType<typeof authModule.getUserByEmail>>);

    const infoSpy = vi
      .spyOn(console, "info")
      .mockImplementation(() => undefined);

    const response = await request(createApp())
      .post("/api/auth/forgot-password")
      .send({ email: "owner@example.com" });

    expect(response.status).toBe(200);
    expect(infoSpy).not.toHaveBeenCalled();
    expect(eventBus.emit).toHaveBeenCalledWith(
      "user.passwordResetRequested",
      expect.objectContaining({
        userId: "user_123",
        email: "owner@example.com",
      }),
    );
    expect(
      (eventBus.emit as ReturnType<typeof vi.fn>).mock.calls[0][1],
    ).not.toHaveProperty("token");
  });

  it("rejects weak reset passwords before changing credentials", async () => {
    const response = await request(createApp())
      .post("/api/auth/reset-password")
      .send({ token: "abc123", password: "weakpass" });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/uppercase.*lowercase.*number/i);
  });
});
