import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

const { roleByUserId } = vi.hoisted(() => ({
  roleByUserId: new Map<string, string>(),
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
              const role = roleByUserId.get(id);
              return role ? [{ role }] : [];
            },
          };
        },
      }),
    }),
  },
}));

vi.mock("@shared/schema", () => ({
  users: { id: "id", role: "role" },
}));

vi.mock("drizzle-orm", () => ({
  eq: (column: string, value: unknown) => ({ [column]: value }),
}));

import {
  requireAuth,
  requireAdminOrDeveloper,
  requireRole,
} from "../server/middleware/auth";

function buildApp(handlers: {
  protect: (req: express.Request, res: express.Response, next: express.NextFunction) => unknown;
  userId?: string;
}) {
  const app = express();
  app.use((req, _res, next) => {
    (req as express.Request & { session: { userId?: string } }).session = {
      userId: handlers.userId,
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
  it("returns 401 when no session userId is set", async () => {
    const res = await request(buildApp({ protect: requireAuth })).get("/protected");
    expect(res.status).toBe(401);
  });

  it("passes when a session userId is present", async () => {
    const res = await request(buildApp({ protect: requireAuth, userId: "u1" })).get(
      "/protected",
    );
    expect(res.status).toBe(200);
  });
});

describe("requireAdminOrDeveloper", () => {
  beforeEach(() => {
    roleByUserId.clear();
  });

  it("returns 401 with no session", async () => {
    const res = await request(buildApp({ protect: requireAdminOrDeveloper })).get(
      "/protected",
    );
    expect(res.status).toBe(401);
  });

  it("returns 403 for a regular user", async () => {
    roleByUserId.set("u_regular", "user");
    const res = await request(
      buildApp({ protect: requireAdminOrDeveloper, userId: "u_regular" }),
    ).get("/protected");
    expect(res.status).toBe(403);
  });

  it("returns 403 for a pro user (Pro is not staff)", async () => {
    roleByUserId.set("u_pro", "pro");
    const res = await request(
      buildApp({ protect: requireAdminOrDeveloper, userId: "u_pro" }),
    ).get("/protected");
    expect(res.status).toBe(403);
  });

  it("passes for admin", async () => {
    roleByUserId.set("u_admin", "admin");
    const res = await request(
      buildApp({ protect: requireAdminOrDeveloper, userId: "u_admin" }),
    ).get("/protected");
    expect(res.status).toBe(200);
  });

  it("passes for developer", async () => {
    roleByUserId.set("u_dev", "developer");
    const res = await request(
      buildApp({ protect: requireAdminOrDeveloper, userId: "u_dev" }),
    ).get("/protected");
    expect(res.status).toBe(200);
  });
});

describe("requireRole (custom allow set)", () => {
  beforeEach(() => {
    roleByUserId.clear();
  });

  it("respects a Pro-only allow list", async () => {
    roleByUserId.set("u_pro", "pro");
    roleByUserId.set("u_user", "user");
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
