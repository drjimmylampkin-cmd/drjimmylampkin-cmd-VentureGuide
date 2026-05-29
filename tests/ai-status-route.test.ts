import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { registerAiRoutes } from "../server/routes/ai";
import { resetLLMGatewayForTests } from "../server/llm/llm-gateway";

function makeApp() {
  const app = express();
  registerAiRoutes(app);
  return app;
}

describe("GET /api/ai/status", () => {
  beforeEach(() => {
    delete process.env.OPENAI_API_KEY;
    delete process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
    resetLLMGatewayForTests();
  });

  it("reports unconfigured when no API key is set", async () => {
    const response = await request(makeApp()).get("/api/ai/status");
    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.data.configured).toBe(false);
    expect(response.body.data.capabilities.chat).toBe(false);
    expect(response.body.data.capabilities.tutor).toBe(false);
  });

  it("returns the standard ok/data/meta envelope", async () => {
    const response = await request(makeApp()).get("/api/ai/status");
    expect(response.body).toHaveProperty("ok");
    expect(response.body).toHaveProperty("data");
    expect(response.body.data).toHaveProperty("capabilities");
    expect(response.body.meta.timestamp).toEqual(expect.any(String));
  });
});
