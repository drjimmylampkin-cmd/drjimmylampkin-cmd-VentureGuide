import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

const { securityByUserId, mfaEnabledByUserId } = vi.hoisted(() => ({
  securityByUserId: new Map<
    string,
    { role: string; emailVerified?: "true" | "false" }
  >(),
  mfaEnabledByUserId: new Map<string, boolean>(),
}));

vi.mock("../server/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where(predicate: { id?: string }) {
          return {
            async limit() {
              const id = predicate?.id;
              if (!id) return [];
              const security = securityByUserId.get(id);
              return security
                ? [
                    {
                      role: security.role,
                      emailVerified: security.emailVerified ?? "true",
                    },
                  ]
                : [];
            },
          };
        },
      }),
    }),
  },
}));

vi.mock("@shared/schema", () => ({
  users: { id: "id", role: "role", emailVerified: "emailVerified" },
}));

vi.mock("drizzle-orm", () => ({
  eq: (column: string, value: unknown) => ({ [column]: value }),
}));

vi.mock("../server/services/mfa.service", () => ({
  mfaRequiredForRole: (role: string) =>
    role === "admin" || role === "developer" || role === "deployment_smoke",
  getMfaStatus: async (userId: string) => ({
    configured: mfaEnabledByUserId.get(userId) === true,
    enabled: mfaEnabledByUserId.get(userId) === true,
    verifiedAt: null,
    lastUsedAt: null,
  }),
}));

import {
  requireAuth,
  requireAdminOrDeveloper,
  requireProAccess,
  requireRole,
} from "../server/middleware/auth";

function buildApp(handlers: {
  protect: (req: express.Request, res: express.Response, next: express.NextFunction) => unknown;
  userId?: string;
  mfaVerified?: boolean;
  mfaEnrollmentRequired?: boolean;
}) {
  const app = express();
  app.use((req, _res, next) => {
    (
      req as express.Request & {
        session: {
          userId?: string;
          mfaVerified?: boolean;
          mfaEnrollmentRequired?: boolean;
          destroy: (callback: () => void) => void;
        };
      }
    ).session = {
      userId: handlers.userId,
      mfaVerified: handlers.mfaVerified,
      mfaEnrollmentRequired: handlers.mfaEnrollmentRequired,
      destroy: (callback) => callback(),
    };
    next();
  });
  app.get(
    "/protected",
    handlers.protect as express.RequestHandler,
    (_req, res) => res.json({ ok: true }),
  );
  return app;
}

describe("requireAuth", () => {
  beforeEach(() => {
    securityByUserId.clear();
    mfaEnabledByUserId.clear();
  });

  it("returns 401 when no session userId is set", async () => {
    const res = await request(buildApp({ protect: requireAuth })).get("/protected");
    expect(res.status).toBe(401);
  });

  it("passes when a session userId is present", async () => {
    securityByUserId.set("u1", { role: "user" });
    const res = await request(buildApp({ protect: requireAuth, userId: "u1" })).get(
      "/protected",
    );
    expect(res.status).toBe(200);
  });

  it("rejects a stale session for a deleted user", async () => {
    const res = await request(
      buildApp({ protect: requireAuth, userId: "deleted-user" }),
    ).get("/protected");
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Invalid session");
  });
});

describe("requireAdminOrDeveloper", () => {
  beforeEach(() => {
    securityByUserId.clear();
    mfaEnabledByUserId.clear();
  });

  it("returns 401 with no session", async () => {
    const res = await request(buildApp({ protect: requireAdminOrDeveloper })).get(
      "/protected",
    );
    expect(res.status).toBe(401);
  });

  it("returns 403 for a regular user", async () => {
    securityByUserId.set("u_regular", { role: "user" });
    const res = await request(
      buildApp({ protect: requireAdminOrDeveloper, userId: "u_regular" }),
    ).get("/protected");
    expect(res.status).toBe(403);
  });

  it("returns 403 for a pro user (Pro is not staff)", async () => {
    securityByUserId.set("u_pro", { role: "pro" });
    const res = await request(
      buildApp({ protect: requireAdminOrDeveloper, userId: "u_pro" }),
    ).get("/protected");
    expect(res.status).toBe(403);
  });

  it("passes for admin", async () => {
    securityByUserId.set("u_admin", { role: "admin" });
    mfaEnabledByUserId.set("u_admin", true);
    const res = await request(
      buildApp({
        protect: requireAdminOrDeveloper,
        userId: "u_admin",
        mfaVerified: true,
      }),
    ).get("/protected");
    expect(res.status).toBe(200);
  });

  it("passes for developer", async () => {
    securityByUserId.set("u_dev", { role: "developer" });
    mfaEnabledByUserId.set("u_dev", true);
    const res = await request(
      buildApp({
        protect: requireAdminOrDeveloper,
        userId: "u_dev",
        mfaVerified: true,
      }),
    ).get("/protected");
    expect(res.status).toBe(200);
  });

  it("rejects privileged sessions that have not completed MFA", async () => {
    securityByUserId.set("u_admin", { role: "admin" });
    const res = await request(
      buildApp({
        protect: requireAdminOrDeveloper,
        userId: "u_admin",
        mfaEnrollmentRequired: true,
      }),
    ).get("/protected");
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({
      code: "MFA_REQUIRED",
      enrollmentRequired: true,
    });
  });

  it("rejects a stale MFA-verified flag after the staff factor is disabled", async () => {
    securityByUserId.set("u_admin", { role: "admin" });
    const res = await request(
      buildApp({
        protect: requireAdminOrDeveloper,
        userId: "u_admin",
        mfaVerified: true,
      }),
    ).get("/protected");
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({
      code: "MFA_REQUIRED",
      enrollmentRequired: true,
    });
  });

  it("rejects an unverified privileged account", async () => {
    securityByUserId.set("u_admin", {
      role: "admin",
      emailVerified: "false",
    });
    const res = await request(
      buildApp({
        protect: requireAdminOrDeveloper,
        userId: "u_admin",
        mfaVerified: true,
      }),
    ).get("/protected");
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("EMAIL_VERIFICATION_REQUIRED");
  });
});

describe("requireRole (custom allow set)", () => {
  beforeEach(() => {
    securityByUserId.clear();
    mfaEnabledByUserId.clear();
  });

  it("respects a Pro-only allow list", async () => {
    securityByUserId.set("u_pro", { role: "pro" });
    securityByUserId.set("u_user", { role: "user" });
    const guard = requireRole(["pro"]);
    const proRes = await request(
      buildApp({ protect: guard, userId: "u_pro" }),
    ).get("/protected");
    expect(proRes.status).toBe(200);
    const userRes = await request(
      buildApp({ protect: guard, userId: "u_user" }),
    ).get("/protected");
    expect(userRes.status).toBe(403);
  });
});

describe("requireProAccess", () => {
  beforeEach(() => {
    securityByUserId.clear();
    mfaEnabledByUserId.clear();
  });

  it("allows Pro and rejects free users", async () => {
    securityByUserId.set("u_pro", { role: "pro" });
    securityByUserId.set("u_user", { role: "user" });
    const proRes = await request(
      buildApp({ protect: requireProAccess, userId: "u_pro" }),
    ).get("/protected");
    const userRes = await request(
      buildApp({ protect: requireProAccess, userId: "u_user" }),
    ).get("/protected");
    expect(proRes.status).toBe(200);
    expect(userRes.status).toBe(403);
  });

  it("requires proof when a Pro user voluntarily enabled MFA", async () => {
    securityByUserId.set("u_pro", { role: "pro" });
    mfaEnabledByUserId.set("u_pro", true);
    const blocked = await request(
      buildApp({ protect: requireProAccess, userId: "u_pro" }),
    ).get("/protected");
    const verified = await request(
      buildApp({
        protect: requireProAccess,
        userId: "u_pro",
        mfaVerified: true,
      }),
    ).get("/protected");
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe("MFA_REQUIRED");
    expect(verified.status).toBe(200);
  });
});
