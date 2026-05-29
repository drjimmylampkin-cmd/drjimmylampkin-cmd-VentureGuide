import express, { type NextFunction, type Request, type Response } from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";

vi.mock("../server/lib/observability", () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));

/**
 * Re-build the production error middleware in isolation (without
 * spinning up the full server bootstrap) so we can pin the response
 * shape every request that flows through it must produce.
 *
 * This mirrors server/index.ts's app.use((err, req, res, next) => ...)
 * exactly — keep this in sync with that handler.
 */
function applyProductionErrorHandler(app: express.Express): void {
  app.use(
    (err: any, req: Request, res: Response, _next: NextFunction) => {
      if (res.headersSent) return;

      const status = err.status || err.statusCode || 500;
      const message =
        status >= 500
          ? "Internal Server Error"
          : err.message || "Request failed";
      const code =
        status === 401
          ? "UNAUTHORIZED"
          : status === 403
            ? "FORBIDDEN"
            : status === 404
              ? "NOT_FOUND"
              : status === 409
                ? "CONFLICT"
                : status === 429
                  ? "RATE_LIMITED"
                  : status >= 500
                    ? "INTERNAL_ERROR"
                    : "BAD_REQUEST";

      res.status(status).json({
        ok: false,
        error: { code, message },
        meta: {
          requestId: (req as Request & { requestId?: string }).requestId,
          timestamp: new Date().toISOString(),
        },
      });
    },
  );
}

function buildApp(handler: (req: Request, res: Response, next: NextFunction) => void) {
  const app = express();
  app.use((req, _res, next) => {
    (req as Request & { requestId?: string }).requestId = "req_test";
    next();
  });
  app.get("/boom", handler);
  applyProductionErrorHandler(app);
  return app;
}

describe("global error middleware envelope", () => {
  it("wraps a 500 in the standard ok/error/meta envelope and hides the underlying message", async () => {
    const app = buildApp((_req, _res, next) => {
      next(new Error("internal database explosion"));
    });
    const response = await request(app).get("/boom");
    expect(response.status).toBe(500);
    expect(response.body.ok).toBe(false);
    expect(response.body.error.code).toBe("INTERNAL_ERROR");
    expect(response.body.error.message).toBe("Internal Server Error");
    expect(response.body.error.message).not.toContain("database explosion");
    expect(response.body.meta.requestId).toBe("req_test");
    expect(typeof response.body.meta.timestamp).toBe("string");
  });

  it("preserves a 4xx message so clients can render it", async () => {
    const app = buildApp((_req, _res, next) => {
      const err = Object.assign(new Error("Email already in use"), {
        status: 409,
      });
      next(err);
    });
    const response = await request(app).get("/boom");
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("CONFLICT");
    expect(response.body.error.message).toBe("Email already in use");
  });

  it("maps 401 and 403 statuses to UNAUTHORIZED and FORBIDDEN codes", async () => {
    const a401 = buildApp((_req, _res, next) =>
      next(Object.assign(new Error("nope"), { status: 401 })),
    );
    const r401 = await request(a401).get("/boom");
    expect(r401.body.error.code).toBe("UNAUTHORIZED");

    const a403 = buildApp((_req, _res, next) =>
      next(Object.assign(new Error("nope"), { status: 403 })),
    );
    const r403 = await request(a403).get("/boom");
    expect(r403.body.error.code).toBe("FORBIDDEN");
  });

  it("never emits the legacy { message } shape", async () => {
    const app = buildApp((_req, _res, next) => next(new Error("x")));
    const response = await request(app).get("/boom");
    expect(Object.keys(response.body).sort()).toEqual(["error", "meta", "ok"]);
    expect(response.body).not.toHaveProperty("message");
  });
});
