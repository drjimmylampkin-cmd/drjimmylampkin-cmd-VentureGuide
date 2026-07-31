/**
 * Single source of truth for an environment that satisfies every production
 * guard in server/env.ts. Individual tests override only the variable they
 * exercise, so a new production requirement is added in one place instead of
 * being duplicated (and forgotten) across fixtures.
 */
export const VALID_PRODUCTION_ENV: Record<string, string> = {
  NODE_ENV: "production",
  DATABASE_URL: "postgres://ventureguide:secret@db.internal:5432/ventureguide",
  SESSION_SECRET: "s".repeat(48),
  AUTH_TOKEN_PEPPER: "p".repeat(32),
  MFA_ENCRYPTION_KEY: "m".repeat(32),
  REDIS_URL: "rediss://cache.internal:6380",
  ALLOWED_ORIGINS: "https://ventureguide.com",
  TRUST_PROXY: "1",
};

export function productionEnv(
  overrides: Record<string, string | undefined> = {},
): Record<string, string | undefined> {
  return { ...VALID_PRODUCTION_ENV, ...overrides };
}
