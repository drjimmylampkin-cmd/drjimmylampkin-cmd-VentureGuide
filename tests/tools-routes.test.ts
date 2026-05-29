import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/ventureguide_test";

vi.mock("../server/engines/ai/ai-gateway", () => ({
  generateAiText: vi.fn(),
  resetAiGatewayForTests: vi.fn(),
}));

vi.mock("../server/lib/observability", () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));

vi.mock("../server/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({ limit: () => Promise.resolve([]) }),
      }),
    }),
    insert: () => ({ values: () => Promise.resolve() }),
    update: () => ({ set: () => ({ where: () => Promise.resolve() }) }),
  },
}));

vi.mock("@shared/schema", () => ({
  toolUsage: {
    id: "id",
    userId: "userId",
    anonymousKey: "anonymousKey",
    tool: "tool",
    period: "period",
    count: "count",
  },
}));

vi.mock("drizzle-orm", () => ({
  and: (...clauses: unknown[]) => ({ and: clauses }),
  eq: (column: string, value: unknown) => ({ [column]: value }),
  sql: (strings: TemplateStringsArray, ...values: unknown[]) => ({ strings, values }),
}));

vi.mock("../server/routes/auth", () => ({
  getSessionUserId: () => null,
}));

vi.mock("../server/auth", () => ({
  getUserById: vi.fn(),
}));

vi.mock("../server/roleConfig", () => ({
  isProRole: () => false,
}));

import { registerToolRoutes } from "../server/routes/tools";
import { generateAiText } from "../server/engines/ai/ai-gateway";

function createApp() {
  const app = express();
  app.use(express.json());
  registerToolRoutes(app);
  return app;
}

function mockDisabled() {
  vi.mocked(generateAiText).mockResolvedValue({
    text: "",
    provenance: {
      aiMode: "disabled",
      purpose: "business_naming",
      generatedAt: new Date().toISOString(),
      confidence: "low",
      warnings: ["OPENAI_API_KEY not configured."],
      citations: [],
    },
  });
}

function mockLive(text: string) {
  vi.mocked(generateAiText).mockResolvedValue({
    text,
    provenance: {
      aiMode: "live",
      provider: "openai",
      model: "gpt-4.1",
      purpose: "business_naming",
      generatedAt: new Date().toISOString(),
      confidence: "medium",
      warnings: [],
      citations: [],
    },
  });
}

describe("tools routes — /api/tools/name-generator", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 503 when the AI provider is disabled", async () => {
    mockDisabled();

    const response = await request(createApp())
      .post("/api/tools/name-generator")
      .send({ industry: "technology", keywords: "automation", entityType: "LLC" });

    expect(response.status).toBe(503);
    expect(response.body.error).toBe("AI service unavailable");
    expect(response.body.provenance.aiMode).toBe("disabled");
  });

  it("returns 400 when the industry is missing", async () => {
    const response = await request(createApp())
      .post("/api/tools/name-generator")
      .send({ keywords: "automation" });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Invalid request");
  });

  it("returns 502 when the AI returns non-JSON text", async () => {
    mockLive("I cannot answer that");

    const response = await request(createApp())
      .post("/api/tools/name-generator")
      .send({ industry: "technology" });

    expect(response.status).toBe(502);
    expect(response.body.error).toMatch(/unexpected format/i);
  });

  it("returns filtered, low-risk results with provenance when the AI returns valid JSON", async () => {
    const aiResponse = JSON.stringify([
      { name: "Acme Management LLC", risk: "low", explanation: "Clear, broad." },
      { name: "Beta Consulting", risk: "low", explanation: "Service oriented." },
      { name: "Charlie Solutions", risk: "low", explanation: "Tech friendly." },
      { name: "Delta Holdings", risk: "low", explanation: "Investments." },
      { name: "Echo Group", risk: "low", explanation: "Holding." },
      { name: "Fox Cannabis Holdings", risk: "low", explanation: "Should be filtered." },
      { name: "Granite Bare", risk: "low", explanation: "Missing approved suffix." },
    ]);

    mockLive(aiResponse);

    const response = await request(createApp())
      .post("/api/tools/name-generator")
      .send({ industry: "technology" });

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.data)).toBe(true);
    const names = response.body.data.map((n: { name: string }) => n.name);
    expect(names).not.toContain("Fox Cannabis Holdings");
    expect(names).not.toContain("Granite Bare");
    expect(names.length).toBeGreaterThanOrEqual(5);
    expect(response.body.provenance.aiMode).toBe("live");
    expect(response.body.warnings.length).toBeGreaterThan(0);
  });
});
