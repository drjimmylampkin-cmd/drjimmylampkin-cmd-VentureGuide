#!/usr/bin/env tsx
/**
 * Executable go/no-go check for a production deploy. Verifies NODE_ENV and the
 * required runtime secrets are present. Exits non-zero on the first failure so
 * it can gate a deploy pipeline.
 */

const required = [
  "DATABASE_URL",
  "SESSION_SECRET",
  "ALLOWED_ORIGINS",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "OPENAI_API_KEY",
  "REDIS_URL",
  "OBSERVABILITY_WEBHOOK_URL",
  "PASSWORD_RESET_WEBHOOK_URL",
  "EMAIL_DELIVERY_WEBHOOK_URL",
];

const recommended = [
  "ML_SERVICE_URL",
  "ML_SERVICE_TOKEN",
  "STRIPE_PRO_PRICE_ID",
  "LOG_FORMAT",
];

if (process.env.NODE_ENV !== "production") {
  console.error("NODE_ENV must be production.");
  process.exit(1);
}

const missing = required.filter((key) => !process.env[key]);

if (missing.length > 0) {
  console.error("Missing required production environment variables:");
  for (const key of missing) console.error(`- ${key}`);
  process.exit(1);
}

const origins = process.env.ALLOWED_ORIGINS ?? "";
if (
  origins.includes("*") ||
  origins.includes("localhost") ||
  origins.includes("127.0.0.1")
) {
  console.error(
    "ALLOWED_ORIGINS must not include wildcard or localhost in production.",
  );
  process.exit(1);
}

const missingRecommended = recommended.filter((key) => !process.env[key]);

if (missingRecommended.length > 0) {
  console.warn("Recommended production variables are missing:");
  for (const key of missingRecommended) console.warn(`- ${key}`);
}

console.log("Production gate environment check passed.");
