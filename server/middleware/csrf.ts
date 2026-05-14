import type { Request, Response, NextFunction } from "express";
import { captureMessage } from "../lib/observability";

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Paths that legitimately receive cross-origin POSTs and must NOT have
 * origin/referer pinning applied:
 *
 *   - /api/stripe/webhook            — Stripe's servers send these
 *   - /api/observability/client-error — embedded reporters from any page
 */
const EXEMPT_PATHS = new Set<string>([
  "/api/stripe/webhook",
  "/api/observability/client-error",
]);

function originHostnameMatches(
  candidate: string,
  allowed: ReadonlyArray<string>,
): boolean {
  let candidateUrl: URL;
  try {
    candidateUrl = new URL(candidate);
  } catch {
    return false;
  }
  for (const entry of allowed) {
    try {
      const allowedUrl = new URL(entry);
      if (
        candidateUrl.protocol === allowedUrl.protocol &&
        candidateUrl.hostname === allowedUrl.hostname &&
        candidateUrl.port === allowedUrl.port
      ) {
        return true;
      }
    } catch {
      continue;
    }
  }
  return false;
}

/**
 * CSRF mitigation via Origin/Referer pinning (OWASP CSRF Prevention Cheat
 * Sheet §6.2). For any unsafe HTTP method on /api/*, require that the
 * request carry an Origin or Referer header whose origin matches one of
 * the configured allowedOrigins.
 *
 * Why not csurf? csurf is deprecated, and the SPA already speaks to
 * /api/* with `credentials: "include"` — adding token plumbing on every
 * mutation is heavier than what same-origin enforcement buys us. SameSite
 * cookies cover most attacks; origin pinning closes the gap for cases
 * SameSite=Lax does not (top-level form POSTs and middleware-mode
 * extensions).
 *
 * Webhook and observability endpoints are exempt — they intentionally
 * accept cross-origin POSTs and have their own validation (Stripe
 * signature, rate-limit + body validation respectively).
 */
export function createCsrfOriginGuard(allowedOrigins: ReadonlyArray<string>) {
  return function csrfOriginGuard(
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    if (!UNSAFE_METHODS.has(req.method)) {
      next();
      return;
    }

    if (!req.path.startsWith("/api/")) {
      next();
      return;
    }

    if (EXEMPT_PATHS.has(req.path)) {
      next();
      return;
    }

    const origin = req.headers.origin;
    const referer = req.headers.referer;

    const candidate =
      (typeof origin === "string" && origin) ||
      (typeof referer === "string" && referer) ||
      null;

    if (!candidate) {
      captureMessage(
        "warn",
        "csrf",
        `Missing Origin/Referer for ${req.method} ${req.path}`,
      );
      res.status(403).json({ error: "Missing Origin header" });
      return;
    }

    if (!originHostnameMatches(candidate, allowedOrigins)) {
      captureMessage(
        "warn",
        "csrf",
        `Origin "${candidate}" not in allowed list for ${req.method} ${req.path}`,
      );
      res.status(403).json({ error: "Cross-site request blocked" });
      return;
    }

    next();
  };
}
