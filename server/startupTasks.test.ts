import test from "node:test";
import assert from "node:assert/strict";
import { hasDatabaseConfig, hasOpenAIConfig } from "./startupTasks";

const ORIGINAL_ENV = { ...process.env };

function resetEnv() {
  process.env = { ...ORIGINAL_ENV };
}

test("hasDatabaseConfig returns true when DATABASE_URL is set", () => {
  resetEnv();
  process.env.DATABASE_URL = "postgres://example";
  assert.equal(hasDatabaseConfig(), true);
});

test("hasDatabaseConfig returns false when DATABASE_URL is missing", () => {
  resetEnv();
  delete process.env.DATABASE_URL;
  assert.equal(hasDatabaseConfig(), false);
});

test("hasOpenAIConfig supports OPENAI_API_KEY fallback", () => {
  resetEnv();
  delete process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = "test-key";
  assert.equal(hasOpenAIConfig(), true);
});

test("hasOpenAIConfig returns false when both keys are missing", () => {
  resetEnv();
  delete process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  assert.equal(hasOpenAIConfig(), false);
});
