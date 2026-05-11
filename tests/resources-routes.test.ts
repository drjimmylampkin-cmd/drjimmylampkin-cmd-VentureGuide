import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

const RESOURCE_ROWS = [
  { id: 1, title: "SBA Guide", type: "guide", format: "html", description: "x", url: "https://sba.gov", active: "true" },
  { id: 2, title: "IRS SS-4", type: "form", format: "pdf", description: "x", url: "https://irs.gov", active: "true" },
];

vi.mock("../server/db", () => {
  function selectFromResources() {
    const builder = {
      where() {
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
      then(resolve: (rows: typeof RESOURCE_ROWS) => unknown) {
        return Promise.resolve(RESOURCE_ROWS).then(resolve);
      },
    };
    return builder;
  }

  function selectCount() {
    const builder = {
      where() {
        return builder;
      },
      then(resolve: (rows: { count: number }[]) => unknown) {
        return Promise.resolve([{ count: RESOURCE_ROWS.length }]).then(resolve);
      },
    };
    return builder;
  }

  return {
    db: {
      select(shape?: { count?: unknown }) {
        if (shape?.count) {
          return { from: () => selectCount() };
        }
        return { from: () => selectFromResources() };
      },
    },
  };
});

vi.mock("@shared/schema", () => ({
  resources: { active: "active", type: "type", title: "title" },
}));

vi.mock("drizzle-orm", () => ({
  eq: (column: string, value: unknown) => ({ [column]: value }),
  sql: (strings: TemplateStringsArray, ...values: unknown[]) => ({ strings, values }),
}));

const { runResourceAgentMock, seedResourcesMock, getUserByIdMock } = vi.hoisted(() => ({
  runResourceAgentMock: vi.fn(),
  seedResourcesMock: vi.fn(),
  getUserByIdMock: vi.fn(),
}));

vi.mock("../server/resourceAgent", () => ({
  runResourceAgent: runResourceAgentMock,
  seedResources: seedResourcesMock,
}));

vi.mock("../server/auth", () => ({
  getUserById: getUserByIdMock,
}));

vi.mock("../server/startupTasks", () => ({
  runStartupTask: vi.fn(),
}));

vi.mock("../server/jobQueue", () => ({
  enqueueJob: vi.fn().mockResolvedValue({ id: "job_42" }),
}));

vi.mock("../server/lib/observability", () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));

import { registerResourceRoutes } from "../server/routes/resources";

function createApp(userId?: string) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as express.Request & { session: { userId?: string } }).session = {
      userId,
    };
    next();
  });
  registerResourceRoutes(app);
  return app;
}

describe("resources routes", () => {
  beforeEach(() => {
    runResourceAgentMock.mockReset();
    runResourceAgentMock.mockResolvedValue({ added: 3, errors: [] });
    getUserByIdMock.mockReset();
  });

  describe("GET /api/resources", () => {
    it("returns the active resource list to anonymous users", async () => {
      const response = await request(createApp()).get("/api/resources");
      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(2);
      expect(response.body.total).toBe(2);
      expect(response.body.limit).toBe(50);
    });

    it("respects custom limit/offset query params", async () => {
      const response = await request(createApp()).get("/api/resources?limit=25&offset=10");
      expect(response.status).toBe(200);
      expect(response.body.limit).toBe(25);
      expect(response.body.offset).toBe(10);
    });
  });

  describe("POST /api/agents/resources/refresh", () => {
    it("requires authentication", async () => {
      const response = await request(createApp()).post("/api/agents/resources/refresh");
      expect(response.status).toBe(401);
      expect(runResourceAgentMock).not.toHaveBeenCalled();
    });

    it("rejects standard users with 403", async () => {
      getUserByIdMock.mockResolvedValue({ id: "u1", role: "user" });
      const response = await request(createApp("u1")).post(
        "/api/agents/resources/refresh",
      );
      expect(response.status).toBe(403);
      expect(runResourceAgentMock).not.toHaveBeenCalled();
    });

    it("rejects pro users with 403 (canManageContent is admin/developer only)", async () => {
      getUserByIdMock.mockResolvedValue({ id: "u2", role: "pro" });
      const response = await request(createApp("u2")).post(
        "/api/agents/resources/refresh",
      );
      expect(response.status).toBe(403);
      expect(runResourceAgentMock).not.toHaveBeenCalled();
    });

    it("runs the resource agent for admin users (sync)", async () => {
      getUserByIdMock.mockResolvedValue({ id: "u3", role: "admin" });
      const response = await request(createApp("u3")).post(
        "/api/agents/resources/refresh",
      );
      expect(response.status).toBe(200);
      expect(response.body.added).toBe(3);
      expect(runResourceAgentMock).toHaveBeenCalledTimes(1);
    });

    it("queues the resource agent when ?async=true", async () => {
      getUserByIdMock.mockResolvedValue({ id: "u4", role: "developer" });
      const response = await request(createApp("u4")).post(
        "/api/agents/resources/refresh?async=true",
      );
      expect(response.status).toBe(202);
      expect(response.body.jobId).toBe("job_42");
      // Sync agent should NOT have been invoked directly; it runs via job queue.
      expect(runResourceAgentMock).not.toHaveBeenCalled();
    });
  });
});
