import { createHash } from "node:crypto";
import { runtimeEnv } from "../env";
import { getRedisClient } from "../lib/redis";

function positiveIntegerSetting(
  value: string | undefined,
  fallback: number,
): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

const LOGIN_WINDOW_SECONDS = positiveIntegerSetting(
  process.env.AUTH_LOGIN_WINDOW_SECONDS,
  15 * 60,
);
const LOGIN_MAX_ATTEMPTS = positiveIntegerSetting(
  process.env.AUTH_LOGIN_MAX_ATTEMPTS,
  5,
);
const LOGIN_IP_MAX_ATTEMPTS = positiveIntegerSetting(
  process.env.AUTH_LOGIN_IP_MAX_ATTEMPTS,
  LOGIN_MAX_ATTEMPTS * 5,
);

function opaqueKey(value: string): string {
  return createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
}

async function redisOrThrow() {
  const redis = await getRedisClient();
  if (!redis && runtimeEnv.NODE_ENV === "production") {
    throw new Error("Authentication protection is unavailable because Redis is offline");
  }
  return redis;
}

function loginKeys(identifier: string, ip: string | undefined): string[] {
  return [
    `auth:login:account:${opaqueKey(identifier)}`,
    `auth:login:ip:${opaqueKey(ip || "unknown")}`,
  ];
}

function accountLoginKey(identifier: string): string {
  return `auth:login:account:${opaqueKey(identifier)}`;
}

export async function getLoginProtectionState(input: {
  identifier: string;
  ip: string | undefined;
}): Promise<{
  locked: boolean;
  retryAfterSeconds: number;
  remaining: number;
  protectionAvailable: boolean;
}> {
  const redis = await redisOrThrow();
  if (!redis) {
    return {
      locked: false,
      retryAfterSeconds: 0,
      remaining: LOGIN_MAX_ATTEMPTS,
      protectionAvailable: false,
    };
  }

  const keys = loginKeys(input.identifier, input.ip);
  const pipeline = redis.pipeline();
  for (const key of keys) {
    pipeline.get(key);
    pipeline.ttl(key);
  }
  const results = await pipeline.exec();
  const counts = [Number(results?.[0]?.[1] ?? 0), Number(results?.[2]?.[1] ?? 0)];
  const ttls = [Number(results?.[1]?.[1] ?? 0), Number(results?.[3]?.[1] ?? 0)];
  const accountLocked = counts[0] >= LOGIN_MAX_ATTEMPTS;
  const ipLocked = counts[1] >= LOGIN_IP_MAX_ATTEMPTS;
  return {
    locked: accountLocked || ipLocked,
    retryAfterSeconds: Math.max(0, ...ttls),
    remaining: Math.max(
      0,
      Math.min(
        LOGIN_MAX_ATTEMPTS - counts[0],
        LOGIN_IP_MAX_ATTEMPTS - counts[1],
      ),
    ),
    protectionAvailable: true,
  };
}

export async function recordFailedLogin(input: {
  identifier: string;
  ip: string | undefined;
}): Promise<{
  locked: boolean;
  retryAfterSeconds: number;
  remaining: number;
}> {
  const redis = await redisOrThrow();
  if (!redis) {
    return { locked: false, retryAfterSeconds: 0, remaining: LOGIN_MAX_ATTEMPTS - 1 };
  }

  const script = `
    local value = redis.call('INCR', KEYS[1])
    if value == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
    local ttl = redis.call('TTL', KEYS[1])
    return {value, ttl}
  `;
  const results = await Promise.all(
    loginKeys(input.identifier, input.ip).map((key) =>
      redis.eval(script, 1, key, String(LOGIN_WINDOW_SECONDS)) as Promise<[number, number]>,
    ),
  );
  const counts = results.map(([count]) => Number(count));
  const accountLocked = counts[0] >= LOGIN_MAX_ATTEMPTS;
  const ipLocked = counts[1] >= LOGIN_IP_MAX_ATTEMPTS;
  return {
    locked: accountLocked || ipLocked,
    retryAfterSeconds: Math.max(0, ...results.map(([, ttl]) => Number(ttl))),
    remaining: Math.max(
      0,
      Math.min(
        LOGIN_MAX_ATTEMPTS - counts[0],
        LOGIN_IP_MAX_ATTEMPTS - counts[1],
      ),
    ),
  };
}

export async function clearFailedLogins(input: {
  identifier: string;
  ip: string | undefined;
}): Promise<void> {
  const redis = await redisOrThrow();
  if (!redis) return;
  // A successful login proves control of this account, but it does not prove
  // that every failed attempt from the same IP was benign. Clearing the IP
  // bucket here let an attacker repeatedly log in to their own account to
  // erase the distributed brute-force limit before attacking another user.
  await redis.del(accountLoginKey(input.identifier));
}

export async function consumeAuthActionLimit(input: {
  action: "password_reset" | "verification" | "mfa";
  identifier: string;
  ip: string | undefined;
  max: number;
  windowSeconds: number;
}): Promise<{
  allowed: boolean;
  retryAfterSeconds: number;
  remaining: number;
}> {
  const redis = await redisOrThrow();
  if (!redis) {
    return { allowed: true, retryAfterSeconds: 0, remaining: Math.max(0, input.max - 1) };
  }

  // Enforce independent subject and IP buckets. A composite-only key lets a
  // distributed attacker reset the counter by changing IPs, and lets one IP
  // attack many accounts/tokens without ever reaching a limit.
  const keys = [
    `auth:${input.action}:subject:${opaqueKey(input.identifier)}`,
    `auth:${input.action}:ip:${opaqueKey(input.ip || "unknown")}`,
  ];
  const script = `
    local value = redis.call('INCR', KEYS[1])
    if value == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
    local ttl = redis.call('TTL', KEYS[1])
    return {value, ttl}
  `;
  const results = await Promise.all(
    keys.map(
      (key) =>
        redis.eval(
          script,
          1,
          key,
          String(Math.max(1, input.windowSeconds)),
        ) as Promise<[number, number]>,
    ),
  );
  const count = Math.max(...results.map(([value]) => Number(value)));
  return {
    allowed: count <= input.max,
    retryAfterSeconds: Math.max(
      0,
      ...results.map(([, ttl]) => Number(ttl)),
    ),
    remaining: Math.max(0, input.max - count),
  };
}
