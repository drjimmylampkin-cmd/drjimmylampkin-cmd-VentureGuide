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
}));

vi.mock("../server/llm/llm-gateway", () => ({
  getLLMStatus: vi.fn(),
}));

vi.mock("../server/agents/agent-registry", () => ({
  listAgents: vi.fn(),
}));

vi.mock("@shared/schema", () => ({
  aiRuns: {
    id: "id",
    createdAt: "createdAt",
  },
}));

vi.mock("drizzle-orm", () => ({
  desc: (col: unknown) => ({ desc: col }),
}));

import { db } from "../server/db";
import { getLLMStatus } from "../server/llm/llm-gateway";
import { listAgents } from "../server/agents/agent-registry";
import { registerAdminAiRoutes } from "../server/routes/admin-ai";

function buildApp() {
  const app = express();
  app.use(express.json());
  registerAdminAiRoutes(app);
  return app;
}

beforeEach(() => {
  vi.clearAllMocks();
  requireAdminMock.mockImplementation((_req, _res, next) => next());
});

describe("GET /api/admin/ai/status", () => {
  it("returns the LLM status and the registered agents", async () => {
    vi.mocked(getLLMStatus).mockReturnValue({
      configured: true,
      provider: "openai",
      model: "gpt-4.1",
      baseUrlConfigured: false,
    });
    vi.mocked(listAgents).mockReturnValue([
      { name: "naming", label: "Naming", description: "x", requiresAdmin: false },
    ]);

    const response = await request(buildApp()).get("/api/admin/ai/status");
    expect(response.status).toBe(200);
    expect(response.body.data.llm.provider).toBe("openai");
    expect(response.body.data.agents).toHaveLength(1);
  });

  it("returns 403 when the admin guard rejects", async () => {
    requireAdminMock.mockImplementationOnce((_req, res) =>
      res.status(403).json({ error: "Insufficient permissions" }),
    );
    const response = await request(buildApp()).get("/api/admin/ai/status");
    expect(response.status).toBe(403);
    expect(getLLMStatus).not.toHaveBeenCalled();
  });
});

describe("GET /api/admin/ai/runs", () => {
  it("returns paginated runs with the supplied limit", async () => {
    vi.mocked(db.select).mockReturnValue({
      from: vi.fn().mockReturnValue({
        orderBy: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([
            { id: "run-1", purpose: "chat", aiMode: "live" },
            { id: "run-2", purpose: "tutor", aiMode: "degraded" },
          ]),
        }),
      }),
    } as any);

    const response = await request(buildApp())
      .get("/api/admin/ai/runs")
      .query({ limit: "2" });
    expect(response.status).toBe(200);
    expect(response.body.data.runs).toHaveLength(2);
    expect(response.body.data.count).toBe(2);
  });

  it("clamps an over-large limit to the maximum (500)", async () => {
    let appliedLimit: number | undefined;
    vi.mocked(db.select).mockReturnValue({
      from: vi.fn().mockReturnValue({
        orderBy: vi.fn().mockReturnValue({
          limit: vi.fn((n: number) => {
            appliedLimit = n;
            return Promise.resolve([]);
          }),
        }),
      }),
    } as any);

    const response = await request(buildApp())
      .get("/api/admin/ai/runs")
      .query({ limit: "9999" });
    expect(response.status).toBe(200);
    expect(appliedLimit).toBe(500);
  });

  it("falls back to the default limit (100) for non-numeric input", async () => {
    let appliedLimit: number | undefined;
    vi.mocked(db.select).mockReturnValue({
      from: vi.fn().mockReturnValue({
        orderBy: vi.fn().mockReturnValue({
          limit: vi.fn((n: number) => {
            appliedLimit = n;
            return Promise.resolve([]);
          }),
        }),
      }),
    } as any);

    const response = await request(buildApp())
      .get("/api/admin/ai/runs")
      .query({ limit: "abc" });
    expect(response.status).toBe(200);
    expect(appliedLimit).toBe(100);
  });
});
