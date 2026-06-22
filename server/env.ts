import { z } from "zod";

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
  SESSION_SECRET: optionalString,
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
  ML_SERVICE_URL: optionalUrl,
  ML_SERVICE_TOKEN: optionalString,
  MODEL_VERSION: optionalString,
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const message = parsedEnv.error.issues
    .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration: ${message}`);
}

if (
  parsedEnv.data.NODE_ENV === "production" &&
  !parsedEnv.data.SESSION_SECRET
) {
  throw new Error(
    "SESSION_SECRET environment variable is required in production",
  );
}

// If Stripe is wired up via env, the webhook secret must be set too —
// otherwise the webhook route falls back to JSON.parse on the raw body
// and accepts spoofed events. (See server/routes/stripe.ts.)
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

export function getAllowedOrigins(): string[] {
  const raw = runtimeEnv.ALLOWED_ORIGINS;
  if (!raw) return ["http://localhost:5000"];
  return raw
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

export function getEnvironmentWarnings(): string[] {
  const warnings: string[] = [];

  if (!runtimeEnv.SESSION_SECRET && runtimeEnv.NODE_ENV !== "production") {
    warnings.push(
      "SESSION_SECRET is not set — using a weak default. Set a strong secret before deploying.",
    );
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
      "PASSWORD_RESET_WEBHOOK_URL is not set; password resets will fall back to admin review instead of email delivery.",
    );
  }

  if (!getOpenAIApiKey()) {
    warnings.push(
      "OPENAI_API_KEY is not set; AI features (document generation, agent refresh) will be unavailable.",
    );
  }

  if (runtimeEnv.REPLIT_DEPLOYMENT === "1" && !runtimeEnv.REPLIT_DOMAINS) {
    warnings.push(
      "REPLIT_DOMAINS is not set; managed Stripe webhook registration may be skipped.",
    );
  }

  return warnings;
}
