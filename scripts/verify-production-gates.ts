#!/usr/bin/env tsx
import { parseProductionRedisUrl } from "../server/lib/production-config";

const required = [
  "DATABASE_URL",
  "SESSION_SECRET",
  "AUTH_TOKEN_PEPPER",
  "MFA_ENCRYPTION_KEY",
  "ALLOWED_ORIGINS",
  "REDIS_URL",
  "STRIPE_SECRET_KEY",
  "STRIPE_PUBLISHABLE_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "STRIPE_PRO_PRICE_ID",
  "OPENAI_API_KEY",
  "PASSWORD_RESET_WEBHOOK_URL",
  "PASSWORD_RESET_BASE_URL",
  "EMAIL_DELIVERY_WEBHOOK_URL",
  "OBSERVABILITY_WEBHOOK_URL",
  "ML_SERVICE_URL",
  "ML_SERVICE_TOKEN",
  "MODEL_VERSION",
  "RELEASE_SHA",
] as const;

const booleanVariables = [
  "MFA_ENFORCE_PRIVILEGED",
  "FEATURE_LIVE_FILINGS",
  "FEATURE_PRODUCTION_ML",
  "FEATURE_AUTONOMOUS_AGENTS",
  "FEATURE_COMPLEX_ORGANIZATIONS",
] as const;

const placeholderFragments = [
  "change-me",
  "example.com",
  "example.test",
  "sk-...",
  "pk_...",
  "whsec_...",
  "price_...",
  "localhost",
  "127.0.0.1",
];

function fail(message: string): never {
  console.error(`Production gate failed: ${message}`);
  process.exit(1);
}

function value(name: string): string {
  return process.env[name]?.trim() ?? "";
}

function assertUrl(name: string, protocols: string[]): URL {
  let parsed: URL;
  try {
    parsed = new URL(value(name));
  } catch {
    fail(`${name} must be a valid URL.`);
  }
  if (!protocols.includes(parsed.protocol)) {
    fail(`${name} must use ${protocols.join(" or ")}.`);
  }
  if (["localhost", "127.0.0.1", "::1"].includes(parsed.hostname)) {
    fail(`${name} must not target a loopback host in production.`);
  }
  return parsed;
}

if (process.env.NODE_ENV !== "production") fail("NODE_ENV must be production.");

const missing = required.filter((name) => !value(name));
if (missing.length > 0) fail(`missing required variables: ${missing.join(", ")}`);

for (const name of required) {
  const current = value(name).toLowerCase();
  if (placeholderFragments.some((fragment) => current.includes(fragment))) {
    fail(`${name} contains a development or placeholder value.`);
  }
}

for (const name of booleanVariables) {
  if (!value(name)) fail(`${name} must be explicitly set to true or false.`);
  if (!["true", "false"].includes(value(name))) fail(`${name} must be true or false.`);
}

if (value("SESSION_SECRET").length < 48) {
  fail("SESSION_SECRET must contain at least 48 characters.");
}
if (value("AUTH_TOKEN_PEPPER").length < 32) {
  fail("AUTH_TOKEN_PEPPER must contain at least 32 random characters.");
}
if (value("MFA_ENCRYPTION_KEY").length < 32) {
  fail("MFA_ENCRYPTION_KEY must contain at least 32 random characters.");
}
if (value("MFA_ENFORCE_PRIVILEGED") !== "true") {
  fail("MFA_ENFORCE_PRIVILEGED must be true in production.");
}
if (value("RUN_MIGRATIONS_IN_APP") === "true") {
  fail("RUN_MIGRATIONS_IN_APP must not be enabled in production.");
}
if (value("DEFAULT_USERS_PASSWORD")) {
  fail("DEFAULT_USERS_PASSWORD must not be configured in production.");
}

const origins = value("ALLOWED_ORIGINS")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
if (origins.length === 0 || origins.some((origin) => origin === "*")) {
  fail("ALLOWED_ORIGINS must contain exact production origins.");
}
for (const origin of origins) {
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    fail(`ALLOWED_ORIGINS contains an invalid URL: ${origin}`);
  }
  if (parsed.protocol !== "https:" || parsed.pathname !== "/") {
    fail(`ALLOWED_ORIGINS entries must be HTTPS origins without paths: ${origin}`);
  }
}

assertUrl("DATABASE_URL", ["postgres:", "postgresql:"]);
try {
  parseProductionRedisUrl(value("REDIS_URL"));
} catch (error) {
  fail(error instanceof Error ? error.message : "REDIS_URL is invalid.");
}
assertUrl("PASSWORD_RESET_WEBHOOK_URL", ["https:"]);
assertUrl("PASSWORD_RESET_BASE_URL", ["https:"]);
assertUrl("EMAIL_DELIVERY_WEBHOOK_URL", ["https:"]);
assertUrl("OBSERVABILITY_WEBHOOK_URL", ["https:"]);
assertUrl("ML_SERVICE_URL", ["http:", "https:"]);

if (!/^sk_(live|test)_/.test(value("STRIPE_SECRET_KEY"))) {
  fail("STRIPE_SECRET_KEY must be a Stripe secret key.");
}
if (!/^pk_(live|test)_/.test(value("STRIPE_PUBLISHABLE_KEY"))) {
  fail("STRIPE_PUBLISHABLE_KEY must be a Stripe publishable key.");
}
if (!value("STRIPE_WEBHOOK_SECRET").startsWith("whsec_")) {
  fail("STRIPE_WEBHOOK_SECRET must begin with whsec_.");
}
if (!value("STRIPE_PRO_PRICE_ID").startsWith("price_")) {
  fail("STRIPE_PRO_PRICE_ID must begin with price_.");
}
if (!value("OPENAI_API_KEY").startsWith("sk-")) {
  fail("OPENAI_API_KEY must use the expected OpenAI key prefix.");
}
if (value("ML_SERVICE_TOKEN").length < 32) {
  fail("ML_SERVICE_TOKEN must contain at least 32 characters.");
}
if (!/^[0-9a-f]{7,64}$/i.test(value("RELEASE_SHA"))) {
  fail("RELEASE_SHA must be a Git commit SHA.");
}
if (value("LOG_FORMAT") && value("LOG_FORMAT") !== "json") {
  fail("LOG_FORMAT must be json in production when explicitly set.");
}

if (value("FEATURE_PRODUCTION_ML") === "true") {
  if (!value("MODEL_ARTIFACT_PATH")) fail("MODEL_ARTIFACT_PATH is required for production ML.");
  if (!/^[0-9a-f]{64}$/i.test(value("MODEL_ARTIFACT_SHA256"))) {
    fail("MODEL_ARTIFACT_SHA256 must be a full SHA-256 digest for production ML.");
  }
  if (value("MODEL_ARTIFACT_SIGNING_KEY").length < 32) {
    fail("MODEL_ARTIFACT_SIGNING_KEY is required for signed production ML artifacts.");
  }
}

const webhookValues = [
  value("PASSWORD_RESET_WEBHOOK_URL"),
  value("EMAIL_DELIVERY_WEBHOOK_URL"),
  value("OBSERVABILITY_WEBHOOK_URL"),
];
if (new Set(webhookValues).size !== webhookValues.length) {
  fail("Webhook URLs must be independently scoped endpoints.");
}

console.log(
  JSON.stringify({
    ok: true,
    checked: required.length + booleanVariables.length,
    origins: origins.length,
    modelVersion: value("MODEL_VERSION"),
    releaseSha: value("RELEASE_SHA"),
    features: Object.fromEntries(
      booleanVariables
        .filter((name) => name.startsWith("FEATURE_"))
        .map((name) => [name, value(name) === "true"]),
    ),
  }),
);
