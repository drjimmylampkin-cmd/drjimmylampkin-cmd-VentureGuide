import { createDistributedRateLimiter } from "./rate-limit";

/**
 * Lighter limiter applied to read-mostly AI surface (status, tutor reads).
 */
export const aiRouteLimiter = createDistributedRateLimiter({
  name: "ai",
  windowMs: 15 * 60 * 1000,
  max: 50,
  message: {
    ok: false,
    error: {
      code: "RATE_LIMITED",
      message: "Too many AI requests. Please try again later.",
    },
  },
});

/**
 * Strict limiter for expensive operations: document generation, agent
 * runs, refresh pipelines. These can fan out to multiple LLM calls and
 * URL verifications per request.
 */
export const aiHeavyRouteLimiter = createDistributedRateLimiter({
  name: "ai-heavy",
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: {
    ok: false,
    error: {
      code: "RATE_LIMITED",
      message: "Too many heavy AI requests. Please try again later.",
    },
  },
});
