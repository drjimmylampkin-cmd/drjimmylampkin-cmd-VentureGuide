/**
 * Correlation ID middleware.
 * Attaches a unique X-Request-Id to every request/response for distributed
 * tracing. Uses the value from the incoming header if present (for
 * gateway/proxy propagation), otherwise generates a new one.
 */
import { type Request, type Response, type NextFunction } from "express";
import { randomUUID } from "crypto";

declare global {
  namespace Express {
    interface Request {
      requestId: string;
    }
  }
}

export function correlationIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const incoming = req.headers["x-request-id"];
  // Accept trusted upstream IDs only (simple alphanumeric + hyphens, ≤ 128 chars)
  const isValidId = typeof incoming === "string" && /^[a-zA-Z0-9\-_]{1,128}$/.test(incoming);
  const requestId = isValidId ? (incoming as string) : randomUUID();

  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
}
