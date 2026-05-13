/**
 * Centralised Redis client for VentureGuide.
 *
 * Provides a shared connection for session caching, rate limiting,
 * real-time notifications (pub/sub), and general-purpose caching.
 * Falls back gracefully when REDIS_URL is absent.
 *
 * Usage:
 *   import { getRedisClient, cacheGet, cacheSet, withRedis } from "../lib/redis";
 */

import { captureMessage, captureException } from "./observability";
import { runtimeEnv } from "../env";

type IORedisClient = import("ioredis").default;

let _client: IORedisClient | null = null;
let _connecting: Promise<IORedisClient | null> | null = null;
let _healthy = false;

function resolveUrl(): string | undefined {
  return runtimeEnv.REDIS_URL;
}

export async function getRedisClient(): Promise<IORedisClient | null> {
  if (_client && _client.status === "ready") return _client;
  if (_connecting) return _connecting;

  // Clean up stale client whose connection dropped — its internal
  // retryStrategy keeps it alive forever, leaking resources.
  if (_client) {
    const stale = _client;
    _client = null;
    stale.disconnect();
  }

  const url = resolveUrl();
  if (!url) return null;

  _connecting = (async (): Promise<IORedisClient | null> => {
    try {
      const { default: IORedis } = await import("ioredis");
      const client = new IORedis(url, {
        lazyConnect: true,
        maxRetriesPerRequest: 3,
        retryStrategy: (times: number) => Math.min(times * 500, 30_000),
        connectTimeout: 5_000,
        enableReadyCheck: true,
      });

      client.on("error", (err) => {
        _healthy = false;
        captureException(err, "redis.error");
      });

      client.on("ready", () => {
        _healthy = true;
        captureMessage("info", "redis", "Redis client ready");
      });

      client.on("close", () => {
        _healthy = false;
      });

      await client.connect();
      _client = client;
      _healthy = true;
      return client;
    } catch (err) {
      captureException(err, "redis.connect_failed");
      _client = null;
      _healthy = false;
      return null;
    } finally {
      _connecting = null;
    }
  })();

  return _connecting;
}

export async function withRedis<T>(
  fn: (client: IORedisClient) => Promise<T>,
  fallback: T,
): Promise<T> {
  const client = await getRedisClient();
  if (!client) return fallback;
  try {
    return await fn(client);
  } catch {
    return fallback;
  }
}

// ── Cache helpers ────────────────────────────────────────────────────────────

export async function cacheGet<T = unknown>(key: string): Promise<T | null> {
  return withRedis(async (c) => {
    const raw = await c.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  }, null);
}

export async function cacheSet(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
  await withRedis(async (c) => {
    const serialised = JSON.stringify(value);
    if (ttlSeconds && ttlSeconds > 0) {
      await c.set(key, serialised, "EX", ttlSeconds);
    } else {
      await c.set(key, serialised);
    }
  }, undefined);
}

export async function cacheDel(...keys: string[]): Promise<number> {
  return withRedis(async (c) => c.del(...keys), 0);
}

// ── Pub/Sub ──────────────────────────────────────────────────────────────────

export async function publish(channel: string, message: string): Promise<void> {
  await withRedis(async (c) => {
    await c.publish(channel, message);
  }, undefined);
}

// ── Health ────────────────────────────────────────────────────────────────────

export interface RedisHealthStatus {
  status: "healthy" | "degraded" | "unavailable";
  latencyMs?: number;
  error?: string;
}

export async function checkHealth(): Promise<RedisHealthStatus> {
  if (!resolveUrl()) {
    return { status: "unavailable", error: "REDIS_URL not configured" };
  }

  const client = await getRedisClient();
  if (!client) return { status: "unavailable", error: "connection failed" };

  const start = performance.now();
  try {
    await client.ping();
    return { status: "healthy", latencyMs: Math.round(performance.now() - start) };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { status: "degraded", error: msg, latencyMs: Math.round(performance.now() - start) };
  }
}

export function isHealthy(): boolean {
  return _healthy;
}

export async function disconnect(): Promise<void> {
  const client = _client;
  if (client) {
    _client = null;
    _healthy = false;
    try {
      await client.quit();
    } catch {
      client.disconnect();
    }
    captureMessage("info", "redis", "Redis disconnected");
  }
}
