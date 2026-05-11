import { describe, expect, it, beforeEach } from "vitest";

const ORIGINAL_ENV = { ...process.env };

function reset() {
  process.env = { ...ORIGINAL_ENV };
}

async function loadEnvFresh(env: Record<string, string | undefined>) {
  reset();
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  // Bust the module cache so the env loader re-runs against the new
  // process.env. Each call returns the module's fresh exports.
  const url = new URL("../server/env.ts?ts=" + Date.now(), import.meta.url);
  return import(url.href);
}

describe("server/env validation", () => {
  beforeEach(reset);

  it("requires SESSION_SECRET in production", async () => {
    await expect(
      loadEnvFresh({
        NODE_ENV: "production",
        DATABASE_URL: "postgres://x",
        SESSION_SECRET: undefined,
      }),
    ).rejects.toThrow(/SESSION_SECRET/);
  });

  it("requires STRIPE_WEBHOOK_SECRET when STRIPE_SECRET_KEY is set in production", async () => {
    await expect(
      loadEnvFresh({
        NODE_ENV: "production",
        DATABASE_URL: "postgres://x",
        SESSION_SECRET: "x".repeat(32),
        STRIPE_SECRET_KEY: "sk_test_123",
        STRIPE_WEBHOOK_SECRET: undefined,
      }),
    ).rejects.toThrow(/STRIPE_WEBHOOK_SECRET/);
  });

  it("accepts production env when Stripe is fully configured", async () => {
    const mod = await loadEnvFresh({
      NODE_ENV: "production",
      DATABASE_URL: "postgres://x",
      SESSION_SECRET: "x".repeat(32),
      STRIPE_SECRET_KEY: "sk_test_123",
      STRIPE_WEBHOOK_SECRET: "whsec_test",
    });
    expect(mod.runtimeEnv.STRIPE_WEBHOOK_SECRET).toBe("whsec_test");
  });

  it("accepts production env when Stripe is not configured at all", async () => {
    const mod = await loadEnvFresh({
      NODE_ENV: "production",
      DATABASE_URL: "postgres://x",
      SESSION_SECRET: "x".repeat(32),
      STRIPE_SECRET_KEY: undefined,
      STRIPE_WEBHOOK_SECRET: undefined,
    });
    expect(mod.runtimeEnv.STRIPE_SECRET_KEY).toBeUndefined();
  });

  it("defaults LOG_FORMAT to json in production", async () => {
    const mod = await loadEnvFresh({
      NODE_ENV: "production",
      DATABASE_URL: "postgres://x",
      SESSION_SECRET: "x".repeat(32),
    });
    expect(mod.getLogFormat()).toBe("json");
  });

  it("defaults LOG_FORMAT to text in development", async () => {
    const mod = await loadEnvFresh({
      NODE_ENV: "development",
      DATABASE_URL: "postgres://x",
    });
    expect(mod.getLogFormat()).toBe("text");
  });

  it("respects an explicit LOG_FORMAT override", async () => {
    const mod = await loadEnvFresh({
      NODE_ENV: "production",
      DATABASE_URL: "postgres://x",
      SESSION_SECRET: "x".repeat(32),
      LOG_FORMAT: "text",
    });
    expect(mod.getLogFormat()).toBe("text");
  });
});
