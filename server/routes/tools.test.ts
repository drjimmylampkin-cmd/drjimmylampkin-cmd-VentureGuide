import test from "node:test";
import assert from "node:assert/strict";
import express from "express";

const ORIGINAL_ENV = { ...process.env };

function resetEnv() {
  process.env = { ...ORIGINAL_ENV };
}

async function postJson(url: string, body: unknown) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("name generator returns 503 when AI keys are missing", async () => {
  resetEnv();
  process.env.DATABASE_URL = "postgres://postgres:postgres@127.0.0.1:5432/ventureguide";
  delete process.env.OPENAI_API_KEY;
  delete process.env.AI_INTEGRATIONS_OPENAI_API_KEY;

  const { registerToolRoutes } = await import("./tools");

  const app = express();
  app.use(express.json());
  registerToolRoutes(app);

  const server = app.listen(0);
  const address = server.address();
  assert.ok(address && typeof address === "object");

  try {
    const response = await postJson(`http://127.0.0.1:${address.port}/api/tools/name-generator`, {
      industry: "technology",
      keywords: "automation",
      entityType: "LLC",
    });

    assert.equal(response.status, 503);
    const body = await response.json();
    assert.equal(body.error, "AI service unavailable");
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
});
