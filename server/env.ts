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

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  SESSION_SECRET: optionalString,
  REPLIT_DEPLOYMENT: z.enum(["0", "1"]).optional(),
  REPLIT_DOMAINS: optionalString,
  STRIPE_SECRET_KEY: optionalString,
  STRIPE_WEBHOOK_SECRET: optionalString,
  OPENAI_API_KEY: optionalString,
  AI_INTEGRATIONS_OPENAI_API_KEY: optionalString,
  AI_INTEGRATIONS_OPENAI_BASE_URL: optionalUrl,
  PASSWORD_RESET_WEBHOOK_URL: optionalUrl,
  PASSWORD_RESET_BASE_URL: optionalUrl,
  OBSERVABILITY_WEBHOOK_URL: optionalUrl,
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

export const runtimeEnv = parsedEnv.data;

export function getOpenAIApiKey(): string | undefined {
  return runtimeEnv.AI_INTEGRATIONS_OPENAI_API_KEY ?? runtimeEnv.OPENAI_API_KEY;
}

export function getOpenAIBaseUrl(): string | undefined {
  return runtimeEnv.AI_INTEGRATIONS_OPENAI_BASE_URL;
}

export function getEnvironmentWarnings(): string[] {
  const warnings: string[] = [];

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
