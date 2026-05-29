import rateLimit from "express-rate-limit";

/**
 * Lighter limiter applied to read-mostly AI surface (status, tutor reads).
 */
export const aiRouteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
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
export const aiHeavyRouteLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    error: {
      code: "RATE_LIMITED",
      message: "Too many heavy AI requests. Please try again later.",
    },
  },
});
