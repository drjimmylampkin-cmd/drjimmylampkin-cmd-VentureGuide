/** Named constants — replace all magic numbers scattered throughout the codebase. */
import type { Response } from "express";

export const AUTH_CONFIG = {
  PASSWORD_RESET_EXPIRY_MS: 60 * 60 * 1000, // 1 hour
  EMAIL_VERIFICATION_EXPIRY_MS: 24 * 60 * 60 * 1000, // 24 hours
  SESSION_MAX_AGE_MS: 7 * 24 * 60 * 60 * 1000, // 7 days
  BCRYPT_ROUNDS: 10,
} as const;

export const RATE_LIMIT_CONFIG = {
  GLOBAL: { windowMs: 15 * 60 * 1000, max: 100 },
  LOGIN: { windowMs: 15 * 60 * 1000, max: 10 },
  REGISTER: { windowMs: 60 * 60 * 1000, max: 5 },
  FORGOT_PASSWORD: { windowMs: 60 * 60 * 1000, max: 5 },
  VERIFY_EMAIL: { windowMs: 15 * 60 * 1000, max: 10 },
  AGENT_REFRESH: { windowMs: 60 * 60 * 1000, max: 10 },
  EMAIL_LEAD_CAPTURE: { windowMs: 60 * 60 * 1000, max: 20 },
  // AI endpoint limiters — prevent runaway OpenAI costs (H5, M5)
  CONVERSATION_MESSAGE: { windowMs: 15 * 60 * 1000, max: 20 },
  DOCUMENT_GENERATE: { windowMs: 60 * 60 * 1000, max: 10 },
  NAME_GENERATOR: { windowMs: 60 * 60 * 1000, max: 10 },
} as const;

export const AI_CONFIG = {
  TIMEOUT_MS: 30_000, // 30 seconds — prevents indefinitely-hanging requests
  DOCUMENT_MAX_TOKENS: 4096,
  COMPLIANCE_MAX_TOKENS: 8000, // capped from 16000 to limit runaway costs (H5)
  COMPLETION_MODEL: "gpt-4.1",
  COMPLETION_TEMPERATURE: 0.7,
  MAX_COMPLETION_TOKENS: 1000,
  CHAT_HISTORY_LIMIT: 50, // max messages loaded from DB per conversation turn (M4)
} as const;

export const PAGINATION_CONFIG = {
  DEFAULT_LIMIT: 50,
  MAX_LIMIT: 200,
  MIN_LIMIT: 1,
  MIN_OFFSET: 0,
  MAX_OFFSET: 100_000,
} as const;

export const DB_CONFIG = {
  POOL_MAX: 20,
  IDLE_TIMEOUT_MS: 30_000,
  CONNECT_TIMEOUT_MS: 10_000,
} as const;

export const SESSION_PRUNE_INTERVAL_MS = 24 * 60 * 60 * 1000; // 24 hours

/** Canonical API error shape used by sendError(). */
export type ApiError = {
  success: false;
  error: { code: string; message: string; details?: unknown };
};

/** Send a uniform JSON error response. */
export function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
  details?: unknown
): void {
  const body: ApiError = { success: false, error: { code, message, ...(details !== undefined ? { details } : {}) } };
  res.status(status).json(body);
}
