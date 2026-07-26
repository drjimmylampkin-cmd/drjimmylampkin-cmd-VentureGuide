const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

/**
 * Production Redis carries distributed authentication protection state.
 * Require authenticated server-side TLS and reject development endpoints.
 */
export function parseProductionRedisUrl(raw: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("REDIS_URL must be a valid URL");
  }

  if (parsed.protocol !== "rediss:") {
    throw new Error("REDIS_URL must use rediss:// in production");
  }
  if (LOOPBACK_HOSTS.has(parsed.hostname)) {
    throw new Error("REDIS_URL must not target a loopback host in production");
  }

  return parsed;
}

