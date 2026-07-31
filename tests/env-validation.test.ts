import { describe, expect, it, beforeEach } from "vitest";
import { productionEnv } from "./helpers/production-env";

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
      loadEnvFresh(productionEnv({ SESSION_SECRET: undefined })),
    ).rejects.toThrow(/SESSION_SECRET/);
  });

  it("requires a long SESSION_SECRET, pepper, and MFA key in production", async () => {
    await expect(
      loadEnvFresh(productionEnv({ SESSION_SECRET: "s".repeat(47) })),
    ).rejects.toThrow(/SESSION_SECRET/);
    await expect(
      loadEnvFresh(productionEnv({ AUTH_TOKEN_PEPPER: undefined })),
    ).rejects.toThrow(/AUTH_TOKEN_PEPPER/);
    await expect(
      loadEnvFresh(productionEnv({ MFA_ENCRYPTION_KEY: "m".repeat(31) })),
    ).rejects.toThrow(/MFA_ENCRYPTION_KEY/);
  });

  it("requires TLS, non-loopback Redis in production", async () => {
    await expect(
      loadEnvFresh(productionEnv({ REDIS_URL: undefined })),
    ).rejects.toThrow(/REDIS_URL is required in production/);
    await expect(
      loadEnvFresh(productionEnv({ REDIS_URL: "redis://cache.internal:6379" })),
    ).rejects.toThrow(/rediss:\/\//);
    await expect(
      loadEnvFresh(productionEnv({ REDIS_URL: "rediss://localhost:6380" })),
    ).rejects.toThrow(/loopback/);
  });

  it("requires an explicit, valid TRUST_PROXY hop count in production", async () => {
    const withoutTrustProxy = await loadEnvFresh(
      productionEnv({ TRUST_PROXY: undefined }),
    );
    expect(() => withoutTrustProxy.getTrustProxyHops()).toThrow(
      /TRUST_PROXY must be set explicitly/,
    );

    const malformed = await loadEnvFresh(productionEnv({ TRUST_PROXY: "edge" }));
    expect(() => malformed.getTrustProxyHops()).toThrow(
      /non-negative integer/,
    );

    const configured = await loadEnvFresh(productionEnv({ TRUST_PROXY: "2" }));
    expect(configured.getTrustProxyHops()).toBe(2);

    const direct = await loadEnvFresh(productionEnv({ TRUST_PROXY: "0" }));
    expect(direct.getTrustProxyHops()).toBe(0);
  });

  it("refuses seeded default passwords and in-app migrations in production", async () => {
    await expect(
      loadEnvFresh(productionEnv({ DEFAULT_USERS_PASSWORD: "hunter2hunter2" })),
    ).rejects.toThrow(/DEFAULT_USERS_PASSWORD/);
    await expect(
      loadEnvFresh(productionEnv({ RUN_MIGRATIONS_IN_APP: "true" })),
    ).rejects.toThrow(/RUN_MIGRATIONS_IN_APP/);
  });

  it("requires a production web origin", async () => {
    await expect(
      loadEnvFresh(productionEnv({ ALLOWED_ORIGINS: undefined })),
    ).rejects.toThrow(/production web origin/);
  });

  it("requires STRIPE_WEBHOOK_SECRET when STRIPE_SECRET_KEY is set in production", async () => {
    await expect(
      loadEnvFresh(
        productionEnv({
          STRIPE_SECRET_KEY: "sk_test_123",
          STRIPE_WEBHOOK_SECRET: undefined,
        }),
      ),
    ).rejects.toThrow(/STRIPE_WEBHOOK_SECRET/);
  });

  it("accepts production env when Stripe is fully configured", async () => {
    const mod = await loadEnvFresh(
      productionEnv({
        STRIPE_SECRET_KEY: "sk_test_123",
        STRIPE_WEBHOOK_SECRET: "whsec_test",
      }),
    );
    expect(mod.runtimeEnv.STRIPE_WEBHOOK_SECRET).toBe("whsec_test");
  });

  it("accepts production env when Stripe is not configured at all", async () => {
    const mod = await loadEnvFresh(productionEnv());
    expect(mod.runtimeEnv.STRIPE_SECRET_KEY).toBeUndefined();
  });

  it("defaults LOG_FORMAT to json in production", async () => {
    const mod = await loadEnvFresh(productionEnv());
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
    const mod = await loadEnvFresh(productionEnv({ LOG_FORMAT: "text" }));
    expect(mod.getLogFormat()).toBe("text");
  });
});
