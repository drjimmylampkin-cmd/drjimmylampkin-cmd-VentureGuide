import { z } from "zod";
import { parseProductionRedisUrl } from "./lib/production-config";

const optionalString = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? undefined : value,
  z.string().optional(),
);

const optionalUrl = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? undefined : value,
  z.string().url().optional(),
);

const optionalBooleanString = z.enum(["true", "false"]).optional();

const portNumber = z.preprocess((value) => {
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : value;
  }
  return value;
}, z.number().int().positive().max(65535).default(5000));

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: portNumber,
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DATABASE_RUNTIME_ROLE: z
    .string()
    .regex(
      /^[A-Za-z_][A-Za-z0-9_$]*$/,
      "DATABASE_RUNTIME_ROLE must be a bare PostgreSQL role name",
    )
    .optional(),
  SESSION_SECRET: optionalString,
  AUTH_TOKEN_PEPPER: optionalString,
  MFA_ENCRYPTION_KEY: optionalString,
  MFA_ENFORCE_PRIVILEGED: optionalBooleanString,
  ALLOWED_ORIGINS: optionalString,
  REPLIT_DEPLOYMENT: z.enum(["0", "1"]).optional(),
  REPLIT_DOMAINS: optionalString,
  REPL_ID: optionalString,
  REPL_IDENTITY: optionalString,
  WEB_REPL_RENEWAL: optionalString,
  REPLIT_CONNECTORS_HOSTNAME: optionalString,
  STRIPE_SECRET_KEY: optionalString,
  STRIPE_PUBLISHABLE_KEY: optionalString,
  VITE_STRIPE_PUBLIC_KEY: optionalString,
  STRIPE_WEBHOOK_SECRET: optionalString,
  STRIPE_PRO_PRICE_ID: optionalString,
  OPENAI_API_KEY: optionalString,
  AI_INTEGRATIONS_OPENAI_API_KEY: optionalString,
  AI_INTEGRATIONS_OPENAI_BASE_URL: optionalUrl,
  PASSWORD_RESET_WEBHOOK_URL: optionalUrl,
  PASSWORD_RESET_BASE_URL: optionalUrl,
  EMAIL_DELIVERY_WEBHOOK_URL: optionalUrl,
  REDIS_URL: optionalUrl,
  STRIPE_TRIAL_PERIOD_DAYS: optionalString,
  OBSERVABILITY_WEBHOOK_URL: optionalUrl,
  DEFAULT_USERS_PASSWORD: optionalString,
  LOG_FORMAT: z.enum(["text", "json"]).optional(),
  TRUST_PROXY: optionalString,
  ML_SERVICE_URL: optionalUrl,
  ML_SERVICE_TOKEN: optionalString,
  MODEL_VERSION: optionalString,
  MODEL_ARTIFACT_PATH: optionalString,
  MODEL_ARTIFACT_SHA256: optionalString,
  RUN_MIGRATIONS_IN_APP: optionalBooleanString,
  FEATURE_LIVE_FILINGS: optionalBooleanString,
  FEATURE_PRODUCTION_ML: optionalBooleanString,
  FEATURE_AUTONOMOUS_AGENTS: optionalBooleanString,
  FEATURE_COMPLEX_ORGANIZATIONS: optionalBooleanString,
  OTEL_EXPORTER_OTLP_ENDPOINT: optionalUrl,
  OTEL_SERVICE_NAME: optionalString,
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const message = parsedEnv.error.issues
    .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration: ${message}`);
}

if (parsedEnv.data.NODE_ENV === "production") {
  const required: Array<[string, string | undefined, number]> = [
    ["SESSION_SECRET", parsedEnv.data.SESSION_SECRET, 48],
    ["AUTH_TOKEN_PEPPER", parsedEnv.data.AUTH_TOKEN_PEPPER, 32],
    ["MFA_ENCRYPTION_KEY", parsedEnv.data.MFA_ENCRYPTION_KEY, 32],
  ];
  for (const [name, value, minimum] of required) {
    if (!value || value.length < minimum) {
      throw new Error(`${name} must be configured with at least ${minimum} characters in production`);
    }
  }
  if (!parsedEnv.data.REDIS_URL) {
    throw new Error("REDIS_URL is required in production for distributed authentication protection");
  }
  parseProductionRedisUrl(parsedEnv.data.REDIS_URL);
  if (parsedEnv.data.DEFAULT_USERS_PASSWORD) {
    throw new Error("DEFAULT_USERS_PASSWORD must not be configured in production; use bootstrap:admin");
  }
  if (parsedEnv.data.RUN_MIGRATIONS_IN_APP === "true") {
    throw new Error("RUN_MIGRATIONS_IN_APP must not be enabled in production; use the migration job");
  }
}

if (
  parsedEnv.data.NODE_ENV === "production" &&
  parsedEnv.data.STRIPE_SECRET_KEY &&
  !parsedEnv.data.STRIPE_WEBHOOK_SECRET
) {
  throw new Error(
    "STRIPE_WEBHOOK_SECRET is required in production when STRIPE_SECRET_KEY is set; otherwise webhook signatures are not verified.",
  );
}

export const runtimeEnv = parsedEnv.data;

/**
 * Number of proxy hops that may set X-Forwarded-For. Production must state the
 * value explicitly so client identification for secure cookies and rate
 * limiting cannot silently trust a spoofable header chain.
 */
export function getTrustProxyHops(): number {
  const configured = runtimeEnv.TRUST_PROXY?.trim();
  if (configured) {
    const hops = Number(configured);
    if (!Number.isInteger(hops) || hops < 0) {
      throw new Error(
        "TRUST_PROXY must be a non-negative integer count of trusted proxy hops",
      );
    }
    return hops;
  }
  if (runtimeEnv.NODE_ENV === "production") {
    throw new Error(
      "TRUST_PROXY must be set explicitly in production (use 0 for direct exposure, 1 behind a single load balancer)",
    );
  }
  return 1;
}

export function getLogFormat(): "text" | "json" {
  if (runtimeEnv.LOG_FORMAT) return runtimeEnv.LOG_FORMAT;
  return runtimeEnv.NODE_ENV === "production" ? "json" : "text";
}

export function getOpenAIApiKey(): string | undefined {
  return runtimeEnv.AI_INTEGRATIONS_OPENAI_API_KEY ?? runtimeEnv.OPENAI_API_KEY;
}

export function getOpenAIBaseUrl(): string | undefined {
  return runtimeEnv.AI_INTEGRATIONS_OPENAI_BASE_URL;
}

export function getEnvStripePublishableKey(): string | undefined {
  return runtimeEnv.STRIPE_PUBLISHABLE_KEY ?? runtimeEnv.VITE_STRIPE_PUBLIC_KEY;
}

const malformedOriginEntries = new Set<string>();

export function getAllowedOrigins(): string[] {
  const origins = new Set<string>();
  const addOrigin = (value: string | undefined) => {
    const candidate = value?.trim();
    if (!candidate) return;
    try {
      origins.add(new URL(candidate).origin);
    } catch (error) {
      // Reported through getEnvironmentWarnings so a typo in ALLOWED_ORIGINS is
      // visible instead of silently narrowing the allow-list.
      malformedOriginEntries.add(
        `${candidate} (${error instanceof Error ? error.message : String(error)})`,
      );
    }
  };

  for (const entry of runtimeEnv.ALLOWED_ORIGINS?.split(",") ?? []) {
    addOrigin(entry);
  }

  // Replit exposes deployed hostnames without a scheme. Including them here
  // keeps same-origin login and setup requests working even when an operator
  // uses REPLIT_DOMAINS as the canonical deployment source.
  for (const domain of runtimeEnv.REPLIT_DOMAINS?.split(",") ?? []) {
    const normalized = domain.trim();
    if (normalized) addOrigin(`https://${normalized}`);
  }

  addOrigin(runtimeEnv.PASSWORD_RESET_BASE_URL);

  if (origins.size === 0 && runtimeEnv.NODE_ENV !== "production") {
    origins.add("http://localhost:5000");
  }
  return [...origins];
}

if (
  runtimeEnv.NODE_ENV === "production" &&
  getAllowedOrigins().length === 0
) {
  throw new Error(
    "A production web origin is required. Configure ALLOWED_ORIGINS, REPLIT_DOMAINS, or PASSWORD_RESET_BASE_URL.",
  );
}

export function isFeatureEnabled(
  feature:
    | "liveFilings"
    | "productionMl"
    | "autonomousAgents"
    | "complexOrganizations",
): boolean {
  const key = {
    liveFilings: runtimeEnv.FEATURE_LIVE_FILINGS,
    productionMl: runtimeEnv.FEATURE_PRODUCTION_ML,
    autonomousAgents: runtimeEnv.FEATURE_AUTONOMOUS_AGENTS,
    complexOrganizations: runtimeEnv.FEATURE_COMPLEX_ORGANIZATIONS,
  }[feature];
  return key === "true";
}

export function getEnvironmentWarnings(): string[] {
  const warnings: string[] = [];

  // Populate malformedOriginEntries for the current configuration.
  getAllowedOrigins();
  if (malformedOriginEntries.size > 0) {
    warnings.push(
      `Ignoring malformed configured web origins: ${[...malformedOriginEntries].join(", ")}`,
    );
  }

  if (!runtimeEnv.SESSION_SECRET && runtimeEnv.NODE_ENV !== "production") {
    warnings.push("SESSION_SECRET is not set — using an ephemeral development secret.");
  }
  if (!runtimeEnv.AUTH_TOKEN_PEPPER && runtimeEnv.NODE_ENV !== "production") {
    warnings.push("AUTH_TOKEN_PEPPER is not set — development token hashing uses SESSION_SECRET.");
  }
  if (!runtimeEnv.MFA_ENCRYPTION_KEY && runtimeEnv.NODE_ENV !== "production") {
    warnings.push("MFA_ENCRYPTION_KEY is not set — development MFA encryption uses SESSION_SECRET.");
  }
  if (
    runtimeEnv.STRIPE_SECRET_KEY &&
    !runtimeEnv.STRIPE_WEBHOOK_SECRET &&
    runtimeEnv.NODE_ENV !== "production"
  ) {
    warnings.push(
      "STRIPE_WEBHOOK_SECRET is not set — webhook signatures are not verified. Set it before deploying.",
    );
  }
  if (!runtimeEnv.OBSERVABILITY_WEBHOOK_URL) {
    warnings.push(
      "OBSERVABILITY_WEBHOOK_URL is not set; only local structured logs will be captured.",
    );
  }
  if (!runtimeEnv.PASSWORD_RESET_WEBHOOK_URL) {
    warnings.push(
      "PASSWORD_RESET_WEBHOOK_URL is not set; password recovery is unavailable.",
    );
  }
  if (
    !runtimeEnv.EMAIL_DELIVERY_WEBHOOK_URL &&
    !runtimeEnv.PASSWORD_RESET_WEBHOOK_URL
  ) {
    warnings.push(
      "No email delivery webhook is configured; public registration verification is unavailable.",
    );
  }
  if (!getOpenAIApiKey()) {
    warnings.push(
      "OPENAI_API_KEY is not set; AI features will be unavailable.",
    );
  }
  if (runtimeEnv.REPLIT_DEPLOYMENT === "1" && !runtimeEnv.REPLIT_DOMAINS) {
    warnings.push(
      "REPLIT_DOMAINS is not set; managed Stripe webhook registration may be skipped.",
    );
  }
  return warnings;
}
