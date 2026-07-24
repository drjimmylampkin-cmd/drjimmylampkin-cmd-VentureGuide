#!/usr/bin/env tsx

const required = [
  "DATABASE_URL",
  "SESSION_SECRET",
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

function value(name: (typeof required)[number]): string {
  return process.env[name]?.trim() ?? "";
}

function assertUrl(name: (typeof required)[number], protocols: string[]): URL {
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

if (process.env.NODE_ENV !== "production") {
  fail("NODE_ENV must be production.");
}

const missing = required.filter((name) => !value(name));
if (missing.length > 0) {
  fail(`missing required variables: ${missing.join(", ")}`);
}

for (const name of required) {
  const current = value(name).toLowerCase();
  if (placeholderFragments.some((fragment) => current.includes(fragment))) {
    fail(`${name} contains a development or placeholder value.`);
  }
}

if (value("SESSION_SECRET").length < 48) {
  fail("SESSION_SECRET must contain at least 48 characters.");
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
assertUrl("REDIS_URL", ["redis:", "rediss:"]);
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
    checked: required.length,
    origins: origins.length,
    modelVersion: value("MODEL_VERSION"),
    releaseSha: value("RELEASE_SHA"),
  }),
);
