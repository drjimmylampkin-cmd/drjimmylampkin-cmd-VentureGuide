import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

vi.mock("../server/engines/funding/funding-refresh-engine", () => ({
  refreshFundingOptionsFromVerifiedCandidates: vi.fn(),
}));

vi.mock("../server/engines/resources/resource-refresh-engine", () => ({
  refreshResourcesFromVerifiedCandidates: vi.fn(),
}));

vi.mock("../server/complianceAgent", () => ({
  runComplianceAgent: vi.fn(),
}));

vi.mock("../server/middleware/auth", () => ({
  requireAuth: (_req: any, _res: any, next: any) => next(),
  requireRole: () => (_req: any, _res: any, next: any) => next(),
  requireAdminOrDeveloper: (_req: any, _res: any, next: any) => next(),
}));

vi.mock("../server/lib/observability", () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));

import { refreshFundingOptionsFromVerifiedCandidates } from "../server/engines/funding/funding-refresh-engine";
import { refreshResourcesFromVerifiedCandidates } from "../server/engines/resources/resource-refresh-engine";
import { runComplianceAgent } from "../server/complianceAgent";
import { registerAgentCompatRoutes } from "../server/routes/agents";

function createApp() {
  const app = express();
  app.use(express.json());
  registerAgentCompatRoutes(app);
  return app;
}

describe("legacy /api/agents/*/refresh compat routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("funding refresh: returns added + verification counts + provenance", async () => {
    vi.mocked(refreshFundingOptionsFromVerifiedCandidates).mockResolvedValueOnce({
      added: 5,
      rejected: 1,
      unverified: 2,
      errors: ["Unverified funding URL skipped: https://x.example/ (status=404)"],
      provenance: {
        aiMode: "live",
        purpose: "funding_recommendation",
        provider: "openai",
        model: "gpt-4.1",
        generatedAt: new Date().toISOString(),
        confidence: "medium",
        warnings: [],
        citations: [],
      },
    });

    const response = await request(createApp()).post(
      "/api/agents/funding/refresh",
    );

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.added).toBe(5);
    expect(response.body.unverified).toBe(2);
    expect(response.body.provenance.aiMode).toBe("live");
  });

  it("resources refresh: returns success=false when nothing was added", async () => {
    vi.mocked(refreshResourcesFromVerifiedCandidates).mockResolvedValueOnce({
      added: 0,
      rejected: 0,
      unverified: 0,
      errors: ["AI resource candidate generation is unavailable."],
      provenance: {
        aiMode: "disabled",
        purpose: "resource_discovery",
        generatedAt: new Date().toISOString(),
        confidence: "low",
        warnings: ["disabled"],
        citations: [],
      },
    });

    const response = await request(createApp()).post(
      "/api/agents/resources/refresh",
    );

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(false);
    expect(response.body.added).toBe(0);
  });

  it("compliance refresh: returns success=true when there are no errors", async () => {
    vi.mocked(runComplianceAgent).mockResolvedValueOnce({
      added: 3,
      errors: [],
    });

    const response = await request(createApp()).post(
      "/api/agents/compliance/refresh",
    );

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.added).toBe(3);
  });

  it("returns 500 when the underlying engine throws", async () => {
    vi.mocked(refreshFundingOptionsFromVerifiedCandidates).mockRejectedValueOnce(
      new Error("boom"),
    );

    const response = await request(createApp()).post(
      "/api/agents/funding/refresh",
    );

    expect(response.status).toBe(500);
    expect(response.body.success).toBe(false);
  });
});
