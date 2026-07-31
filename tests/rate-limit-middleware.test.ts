import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VALID_PRODUCTION_ENV } from "./helpers/production-env";

process.env.DATABASE_URL ??= VALID_PRODUCTION_ENV.DATABASE_URL;

const redisState = {
  counters: new Map<string, number>(),
  client: null as unknown,
};

vi.mock("../server/lib/redis", () => ({
  getRedisClient: vi.fn(async () => redisState.client),
}));

import {
  RATE_LIMIT_EXEMPT_PATHS,
  RedisRateLimitStore,
  createDistributedRateLimiter,
  isRateLimitExempt,
} from "../server/middleware/rate-limit";

function fakeRedis() {
  const expiries = new Map<string, number>();
  return {
    async incr(key: string) {
      const next = (redisState.counters.get(key) ?? 0) + 1;
      redisState.counters.set(key, next);
      return next;
    },
    async decr(key: string) {
      const next = Math.max(0, (redisState.counters.get(key) ?? 0) - 1);
      redisState.counters.set(key, next);
      return next;
    },
    async get(key: string) {
      const value = redisState.counters.get(key);
      return value === undefined ? null : String(value);
    },
    async pexpire(key: string, ms: number) {
      expiries.set(key, Date.now() + ms);
      return 1;
    },
    async pttl(key: string) {
      const expiresAt = expiries.get(key);
      return expiresAt ? expiresAt - Date.now() : -1;
    },
    async del(key: string) {
      redisState.counters.delete(key);
      return 1;
    },
  };
}

describe("distributed rate limiting", () => {
  beforeEach(() => {
    redisState.counters.clear();
    redisState.client = fakeRedis();
  });

  it("exempts probes and the Stripe webhook", () => {
    expect(RATE_LIMIT_EXEMPT_PATHS).toContain("/api/health");
    expect(RATE_LIMIT_EXEMPT_PATHS).toContain("/api/ready");
    expect(RATE_LIMIT_EXEMPT_PATHS).toContain("/api/stripe/webhook");

    for (const path of RATE_LIMIT_EXEMPT_PATHS) {
      expect(isRateLimitExempt({ path } as never)).toBe(true);
    }
    expect(isRateLimitExempt({ path: "/api/business-plans" } as never)).toBe(
      false,
    );
  });

  it("shares one counter across limiter instances so replicas cannot multiply the budget", async () => {
    const store = new RedisRateLimitStore("shared");
    store.init({ windowMs: 60_000 } as never);
    const other = new RedisRateLimitStore("shared");
    other.init({ windowMs: 60_000 } as never);

    await store.increment("client");
    const second = await other.increment("client");

    expect(second.totalHits).toBe(2);
    expect(await store.get("client")).toEqual(
      expect.objectContaining({ totalHits: 2 }),
    );
  });

  it("keeps counting when Redis is unavailable instead of failing requests", async () => {
    redisState.client = null;
    const store = new RedisRateLimitStore("degraded");
    store.init({ windowMs: 60_000 } as never);

    expect((await store.increment("client")).totalHits).toBe(1);
    expect((await store.increment("client")).totalHits).toBe(2);
  });

  it("throttles a normal route but never an exempt path", async () => {
    const app = express();
    app.use(
      createDistributedRateLimiter({
        name: "test",
        windowMs: 60_000,
        max: 1,
        message: { message: "slow down" },
      }),
    );
    app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
    app.get("/api/things", (_req, res) => res.json({ ok: true }));

    expect((await request(app).get("/api/things")).status).toBe(200);
    expect((await request(app).get("/api/things")).status).toBe(429);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await request(app).get("/api/health")).status).toBe(200);
    }
  });
});
