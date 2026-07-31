import type { Request } from "express";
import rateLimit, {
  ipKeyGenerator,
  type ClientRateLimitInfo,
  type Options,
  type RateLimitRequestHandler,
  type Store,
} from "express-rate-limit";
import { getRedisClient } from "../lib/redis";
import { captureException, captureMessage } from "../lib/observability";
import { runtimeEnv } from "../env";

/**
 * Paths that must never be throttled: container probes have to answer during
 * incidents, and Stripe webhook delivery is authenticated by signature and
 * retried by Stripe rather than protected by request counting.
 */
export const RATE_LIMIT_EXEMPT_PATHS = [
  "/api/health",
  "/api/ready",
  "/api/stripe/webhook",
];

export function isRateLimitExempt(req: Request): boolean {
  const path = req.path;
  return RATE_LIMIT_EXEMPT_PATHS.some(
    (exempt) => path === exempt || path.startsWith(`${exempt}/`),
  );
}

/**
 * Redis-backed hit counter so every web replica shares one budget. A missing or
 * unreachable Redis degrades to the local window instead of failing requests;
 * production readiness already requires Redis, so the degradation is visible.
 */
export class RedisRateLimitStore implements Store {
  readonly localKeys = false;
  prefix: string;
  private windowMs = 60_000;

  constructor(prefix: string) {
    this.prefix = `ratelimit:${prefix}:`;
  }

  init(options: Options): void {
    this.windowMs = options.windowMs;
  }

  private redisKey(key: string): string {
    return `${this.prefix}${key}`;
  }

  async get(key: string): Promise<ClientRateLimitInfo | undefined> {
    const client = await getRedisClient();
    if (!client) return undefined;
    try {
      const redisKey = this.redisKey(key);
      const [hits, ttl] = await Promise.all([
        client.get(redisKey),
        client.pttl(redisKey),
      ]);
      if (hits === null) return undefined;
      return {
        totalHits: Number(hits),
        resetTime: ttl > 0 ? new Date(Date.now() + ttl) : undefined,
      };
    } catch (error) {
      captureException(error, "ratelimit.redis.get_failed", { key });
      return undefined;
    }
  }

  async increment(key: string): Promise<ClientRateLimitInfo> {
    const client = await getRedisClient();
    const redisKey = this.redisKey(key);
    if (!client) {
      return this.incrementLocally(redisKey);
    }
    try {
      const totalHits = await client.incr(redisKey);
      if (totalHits === 1) {
        await client.pexpire(redisKey, this.windowMs);
      }
      const ttl = await client.pttl(redisKey);
      if (ttl < 0) await client.pexpire(redisKey, this.windowMs);
      return {
        totalHits,
        resetTime: new Date(Date.now() + (ttl > 0 ? ttl : this.windowMs)),
      };
    } catch (error) {
      captureException(error, "ratelimit.redis.increment_failed", { key });
      return this.incrementLocally(redisKey);
    }
  }

  async decrement(key: string): Promise<void> {
    const client = await getRedisClient();
    const redisKey = this.redisKey(key);
    if (!client) {
      const entry = this.fallback.get(redisKey);
      if (entry && entry.totalHits > 0) entry.totalHits -= 1;
      return;
    }
    try {
      await client.decr(redisKey);
    } catch (error) {
      captureException(error, "ratelimit.redis.decrement_failed", { key });
    }
  }

  async resetKey(key: string): Promise<void> {
    const redisKey = this.redisKey(key);
    this.fallback.delete(redisKey);
    const client = await getRedisClient();
    if (!client) return;
    try {
      await client.del(redisKey);
    } catch (error) {
      captureException(error, "ratelimit.redis.reset_failed", { key });
    }
  }

  private readonly fallback = new Map<
    string,
    { totalHits: number; expiresAt: number }
  >();

  private incrementLocally(redisKey: string): ClientRateLimitInfo {
    const now = Date.now();
    const existing = this.fallback.get(redisKey);
    if (!existing || existing.expiresAt <= now) {
      const entry = { totalHits: 1, expiresAt: now + this.windowMs };
      this.fallback.set(redisKey, entry);
      return { totalHits: 1, resetTime: new Date(entry.expiresAt) };
    }
    existing.totalHits += 1;
    return {
      totalHits: existing.totalHits,
      resetTime: new Date(existing.expiresAt),
    };
  }
}

export interface DistributedLimiterOptions {
  name: string;
  windowMs: number;
  max: number;
  message: unknown;
  skipSuccessfulRequests?: boolean;
  keyGenerator?: (req: Request) => string;
}

export function createDistributedRateLimiter(
  options: DistributedLimiterOptions,
): RateLimitRequestHandler {
  if (!runtimeEnv.REDIS_URL && runtimeEnv.NODE_ENV === "production") {
    captureMessage(
      "warn",
      "ratelimit",
      `REDIS_URL is absent; the ${options.name} limiter degrades to per-replica counting.`,
    );
  }

  return rateLimit({
    windowMs: options.windowMs,
    max: options.max,
    standardHeaders: true,
    legacyHeaders: false,
    message: options.message,
    skipSuccessfulRequests: options.skipSuccessfulRequests ?? false,
    skip: isRateLimitExempt,
    keyGenerator:
      options.keyGenerator ??
      ((req: Request) =>
        ipKeyGenerator(req.ip || req.socket.remoteAddress || "unknown")),
    store: new RedisRateLimitStore(options.name),
  });
}
