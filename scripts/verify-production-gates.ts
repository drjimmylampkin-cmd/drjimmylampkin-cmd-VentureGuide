#!/usr/bin/env tsx
/**
 * Executable go/no-go check for a production deploy. Verifies NODE_ENV and the
 * required runtime secrets are present. Exits non-zero on the first failure so
 * it can gate a deploy pipeline.
 */
const required = [
  "DATABASE_URL",
  "SESSION_SECRET",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "OPENAI_API_KEY",
  "ALLOWED_ORIGINS",
];

const missing = required.filter((key) => !process.env[key]);

if (missing.length > 0) {
  console.error("Missing required production environment variables:");
  for (const key of missing) console.error(`- ${key}`);
  process.exit(1);
}

if (process.env.NODE_ENV !== "production") {
  console.error("NODE_ENV must be production.");
  process.exit(1);
}

console.log("Production gate environment check passed.");
