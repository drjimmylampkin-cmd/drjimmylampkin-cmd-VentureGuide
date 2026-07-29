import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

const { getUserById, getMfaStatus } = vi.hoisted(() => ({
  getUserById: vi.fn(),
  getMfaStatus: vi.fn(),
}));

vi.mock("../server/auth", () => ({
  getUserById,
}));

vi.mock("../server/services/mfa.service", () => ({
  getMfaStatus,
  mfaRequiredForRole: (role: string) =>
    role === "admin" || role === "developer",
}));

vi.mock("../server/db", () => ({
  db: {
    select: () => ({
      from: () => Promise.resolve([]),
    }),
  },
}));

vi.mock("@shared/schema", () => ({
  users: {
    id: "id",
    username: "username",
    email: "email",
    role: "role",
    createdAt: "createdAt",
  },
}));

vi.mock("../server/middleware/auth", () => ({
  requireAdminOrDeveloper: (
    _req: express.Request,
    _res: express.Response,
    next: express.NextFunction,
  ) => next(),
}));

vi.mock("../server/lib/observability", () => ({
  captureException: vi.fn(),
}));

import { registerAuthRoutes } from "../server/routes/auth";

function createApp(input?: {
  userId?: string;
  mfaVerified?: boolean;
  mfaEnrollmentRequired?: boolean;
}) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (
      req as express.Request & {
        session: {
          userId?: string;
          userRole?: string;
          mfaVerified?: boolean;
          mfaEnrollmentRequired?: boolean;
          save: (callback: (error?: Error) => void) => void;
          destroy: (callback: (error?: Error) => void) => void;
        };
      }
    ).session = {
      userId: input?.userId,
      mfaVerified: input?.mfaVerified,
      mfaEnrollmentRequired: input?.mfaEnrollmentRequired,
      save: (callback) => callback(),
      destroy: (callback) => callback(),
    };
    next();
  });
  registerAuthRoutes(app);
  return app;
}

const baseUser = {
  id: "user_123",
  username: "owner",
  email: "owner@example.com",
  role: "user",
  subscriptionStatus: "inactive",
  emailVerified: "true",
  passwordResetToken: "must-not-leak",
  stripeCustomerId: "must-not-leak",
};

describe("auth session routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getMfaStatus.mockResolvedValue({
      configured: false,
      enabled: false,
      verifiedAt: null,
      lastUsedAt: null,
    });
  });

  it("rejects /me without a session", async () => {
    const response = await request(createApp()).get("/api/auth/me");
    expect(response.status).toBe(401);
  });

  it("returns only the public identity and repaired security state", async () => {
    getUserById.mockResolvedValue(baseUser);
    const response = await request(
      createApp({ userId: baseUser.id }),
    ).get("/api/auth/me");

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      id: baseUser.id,
      username: baseUser.username,
      email: baseUser.email,
      role: "user",
      subscriptionStatus: "inactive",
      emailVerified: true,
      mfaVerified: true,
      mfaEnrollmentRequired: false,
    });
    expect(response.body.user).not.toHaveProperty("passwordResetToken");
    expect(response.body.user).not.toHaveProperty("stripeCustomerId");
  });

  it("invalidates an old session that bypassed an enabled MFA factor", async () => {
    getUserById.mockResolvedValue(baseUser);
    getMfaStatus.mockResolvedValue({
      configured: true,
      enabled: true,
      verifiedAt: new Date(),
      lastUsedAt: null,
    });
    const response = await request(
      createApp({ userId: baseUser.id, mfaVerified: false }),
    ).get("/api/auth/me");
    expect(response.status).toBe(401);
    expect(response.body.code).toBe("MFA_REAUTH_REQUIRED");
  });

  it("repairs a privileged session into the MFA enrollment gate", async () => {
    getUserById.mockResolvedValue({ ...baseUser, role: "admin" });
    const response = await request(
      createApp({ userId: baseUser.id }),
    ).get("/api/auth/me");
    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({
      role: "admin",
      mfaVerified: false,
      mfaEnrollmentRequired: true,
    });
  });

  it("clears the session cookie on logout", async () => {
    const response = await request(
      createApp({ userId: baseUser.id }),
    ).post("/api/auth/logout");
    expect(response.status).toBe(200);
    expect(response.headers["set-cookie"]?.join(";")).toContain("vg.sid=");
  });
});
