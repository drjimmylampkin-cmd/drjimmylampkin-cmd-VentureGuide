import type { Request, Response, NextFunction } from "express";

/**
 * Wraps an async route handler so that any rejected promise is forwarded to
 * the Express error-handling middleware instead of crashing the process with
 * an UnhandledPromiseRejection.
 *
 * Usage:
 *   app.get("/api/foo", asyncHandler(async (req, res) => { ... }));
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
