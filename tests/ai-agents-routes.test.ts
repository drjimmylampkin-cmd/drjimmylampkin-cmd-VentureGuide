import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

vi.mock("../server/agents/agent-registry", () => ({
  agentRegistry: {
    naming: {
      name: "naming",
      label: "Business Naming Agent",
      description: "x",
      requiresAdmin: false,
      run: vi.fn(),
    },
    tutor: {
      name: "tutor",
      label: "AI Tutor Agent",
      description: "x",
      requiresAdmin: false,
      run: vi.fn(),
    },
    funding_refresh: {
      name: "funding_refresh",
      label: "Funding Refresh Agent",
      description: "x",
      requiresAdmin: true,
      run: vi.fn(),
    },
    resources_refresh: {
      name: "resources_refresh",
      label: "Resources Refresh Agent",
      description: "x",
      requiresAdmin: true,
      run: vi.fn(),
    },
  },
  listAgents: vi.fn(() => [
    { name: "naming", label: "Naming", description: "x", requiresAdmin: false },
    { name: "tutor", label: "Tutor", description: "x", requiresAdmin: false },
  ]),
}));

vi.mock("../server/services/ai-run.service", () => ({
  recordAiRun: vi.fn(),
}));

const requireAdminMock = vi.fn();
const requireAuthMock = vi.fn();
vi.mock("../server/middleware/auth", () => ({
  requireAdminOrDeveloper: (req: any, res: any, next: any) =>
    requireAdminMock(req, res, next),
  requireAuth: (req: any, res: any, next: any) =>
    requireAuthMock(req, res, next),
}));

vi.mock("../server/routes/auth", () => ({
  getSessionUserId: () => "user_123",
}));

import { agentRegistry } from "../server/agents/agent-registry";
import { registerAiAgentRoutes } from "../server/routes/ai-agents";

function buildApp() {
  const app = express();
  app.use(express.json());
  registerAiAgentRoutes(app);
  return app;
}

const liveProvenance = {
  aiMode: "live" as const,
  purpose: "business_naming",
  provider: "openai",
  model: "gpt-4.1",
  generatedAt: new Date().toISOString(),
  confidence: "medium" as const,
  warnings: [],
  citations: [],
};

describe("AI agent routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminMock.mockImplementation((_req, _res, next) => next());
    requireAuthMock.mockImplementation((_req, _res, next) => next());
  });

  it("GET /api/ai/agents lists the registered agents", async () => {
    const response = await request(buildApp()).get("/api/ai/agents");
    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.data.map((a: { name: string }) => a.name)).toEqual([
      "naming",
      "tutor",
    ]);
  });

  it("POST /api/ai/agents/naming/run forwards input to the registry and returns the result", async () => {
    vi.mocked(agentRegistry.naming.run).mockResolvedValueOnce({
      success: true,
      agent: "naming",
      data: { suggestions: [{ name: "Acme Consulting", risk: "low" }] },
      durationMs: 12,
      warnings: [],
      provenance: liveProvenance,
    });

    const response = await request(buildApp())
      .post("/api/ai/agents/naming/run")
      .send({ input: { industry: "software" } });

    expect(response.status).toBe(200);
    expect(response.body.data.success).toBe(true);
    expect(response.body.data.agent).toBe("naming");
    expect(vi.mocked(agentRegistry.naming.run)).toHaveBeenCalledWith({
      industry: "software",
      userId: "user_123",
    });
  });

  it("POST /api/ai/agents/tutor/run forwards input and reports failure as 500", async () => {
    vi.mocked(agentRegistry.tutor.run).mockResolvedValueOnce({
      success: false,
      agent: "tutor",
      error: "AI returned non-JSON",
      durationMs: 12,
      warnings: [],
    });

    const response = await request(buildApp())
      .post("/api/ai/agents/tutor/run")
      .send({
        input: {
          topic: "business_formation",
          skillLevel: "beginner",
          userMessage: "where do I start?",
        },
      });

    expect(response.status).toBe(500);
    expect(response.body.data.success).toBe(false);
    expect(response.body.data.error).toMatch(/non-JSON/);
  });

  it("requires authentication for user-facing agent execution", async () => {
    requireAuthMock.mockImplementationOnce((_req, res) =>
      res.status(401).json({ error: "Authentication required" }),
    );
    const response = await request(buildApp())
      .post("/api/ai/agents/tutor/run")
      .send({ input: { topic: "business_formation", userMessage: "hello" } });
    expect(response.status).toBe(401);
    expect(vi.mocked(agentRegistry.tutor.run)).not.toHaveBeenCalled();
  });

  it("POST /api/ai/agents/funding_refresh/run requires admin/developer", async () => {
    requireAdminMock.mockImplementationOnce((_req, res) =>
      res.status(403).json({ error: "Insufficient permissions" }),
    );

    const response = await request(buildApp())
      .post("/api/ai/agents/funding_refresh/run")
      .send({ input: {} });

    expect(response.status).toBe(403);
    expect(vi.mocked(agentRegistry.funding_refresh.run)).not.toHaveBeenCalled();
  });

  it("POST /api/ai/agents/resources_refresh/run requires admin/developer", async () => {
    requireAdminMock.mockImplementationOnce((_req, res) =>
      res.status(401).json({ error: "Authentication required" }),
    );

    const response = await request(buildApp())
      .post("/api/ai/agents/resources_refresh/run")
      .send({ input: {} });

    expect(response.status).toBe(401);
    expect(vi.mocked(agentRegistry.resources_refresh.run)).not.toHaveBeenCalled();
  });

  it("POST /api/ai/agents/pipeline runs each agent and accumulates results", async () => {
    vi.mocked(agentRegistry.naming.run).mockResolvedValueOnce({
      success: true,
      agent: "naming",
      data: { suggestions: [] },
      durationMs: 5,
      warnings: [],
      provenance: liveProvenance,
    });
    vi.mocked(agentRegistry.tutor.run).mockResolvedValueOnce({
      success: true,
      agent: "tutor",
      data: { text: "ok" },
      durationMs: 8,
      warnings: [],
      provenance: { ...liveProvenance, purpose: "tutor" },
    });

    const response = await request(buildApp())
      .post("/api/ai/agents/pipeline")
      .send({
        agents: ["naming", "tutor"],
        inputs: {
          naming: { industry: "tech" },
          tutor: {
            topic: "business_formation",
            skillLevel: "beginner",
            userMessage: "hi",
          },
        },
      });

    expect(response.status).toBe(200);
    expect(response.body.data.results).toHaveLength(2);
    expect(response.body.data.results.map((r: { agent: string }) => r.agent)).toEqual([
      "naming",
      "tutor",
    ]);
  });

  it("POST /api/ai/agents/pipeline stopOnError halts after the first failure", async () => {
    vi.mocked(agentRegistry.naming.run).mockResolvedValueOnce({
      success: false,
      agent: "naming",
      error: "boom",
      durationMs: 1,
      warnings: [],
    });

    const response = await request(buildApp())
      .post("/api/ai/agents/pipeline")
      .send({
        agents: ["naming", "tutor"],
        inputs: { naming: {}, tutor: {} },
        stopOnError: true,
      });

    expect(response.status).toBe(200);
    expect(response.body.data.results).toHaveLength(1);
    expect(vi.mocked(agentRegistry.tutor.run)).not.toHaveBeenCalled();
  });

  it("POST /api/ai/agents/naming/run rejects a non-object `input` field via validateBody", async () => {
    const bad = await request(buildApp())
      .post("/api/ai/agents/naming/run")
      .send({ input: "not-an-object" });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe("VALIDATION_ERROR");
    expect(vi.mocked(agentRegistry.naming.run)).not.toHaveBeenCalled();
  });
});
