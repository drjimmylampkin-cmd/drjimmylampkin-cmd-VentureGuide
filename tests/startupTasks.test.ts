import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { hasDatabaseConfig, hasOpenAIConfig } from "../server/startupTasks";

const ORIGINAL_ENV = { ...process.env };

beforeEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe("startupTasks env helpers", () => {
  it("hasDatabaseConfig returns true when DATABASE_URL is set", () => {
    process.env.DATABASE_URL = "postgres://example";
    expect(hasDatabaseConfig()).toBe(true);
  });

  it("hasDatabaseConfig returns false when DATABASE_URL is missing", () => {
    delete process.env.DATABASE_URL;
    expect(hasDatabaseConfig()).toBe(false);
  });

  it("hasOpenAIConfig accepts OPENAI_API_KEY fallback", () => {
    delete process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = "test-key";
    expect(hasOpenAIConfig()).toBe(true);
  });

  it("hasOpenAIConfig returns false when neither key is set", () => {
    delete process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    expect(hasOpenAIConfig()).toBe(false);
  });
});
