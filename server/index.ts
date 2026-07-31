import express, { type Request, Response, NextFunction } from "express";
import type { IncomingMessage, ServerResponse } from "node:http";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import helmet from "helmet";
import cors from "cors";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import crypto from "crypto";
import { observabilityMiddleware } from "./observability";
import { correlationIdMiddleware } from "./middleware/correlation-id";
import { selfHealingAgent } from "./agents/self-healing";
import { runMigrations } from "stripe-replit-sync";
import { getStripeSync, getUncachableStripeClient } from "./stripeClient";
import { reconcileAllStripeSubscriptions } from "./services/stripe-subscriptions";
import {
  getAllowedOrigins,
  getEnvironmentWarnings,
  getLogFormat,
  getTrustProxyHops,
  runtimeEnv,
} from "./env";
import { createCsrfOriginGuard } from "./middleware/csrf";
import { applyPendingMigrations } from "./lib/migrations";
import { captureException, captureMessage } from "./lib/observability";
import { ensureDefaultUsers } from "./seed-users";
import { pool } from "./db";

const app = express();
const httpServer = createServer(app);

declare module "express-session" {
  interface SessionData {
    userId: string;
    userRole: string;
  }
}

const SESSION_SECRET =
  runtimeEnv.SESSION_SECRET ||
  (process.env.NODE_ENV === "production"
    ? (() => {
        throw new Error(
          "SESSION_SECRET environment variable is required in production",
        );
      })()
    : crypto.randomBytes(32).toString("hex"));

// The number of trusted proxy hops decides how req.ip, the secure cookie path,
// and rate-limit client identification read X-Forwarded-For. Production must
// declare it through TRUST_PROXY; development defaults to a single hop.
app.set("trust proxy", getTrustProxyHops());

for (const warning of getEnvironmentWarnings()) {
  captureMessage("warn", "env", warning);
}

// Correlation ID must be first so all subsequent middleware can use req.requestId
app.use(correlationIdMiddleware);

// Attach a per-request nonce for use in CSP and server-rendered script tags
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.locals.cspNonce = crypto.randomBytes(16).toString("base64");
  next();
});

const allowedOrigins = getAllowedOrigins().filter((o) => {
  try {
    new URL(o);
    return true;
  } catch {
    captureMessage("warn", "cors", `Ignoring invalid ALLOWED_ORIGINS entry: "${o}"`);
    return false;
  }
});

const isAllowedOrigin = (origin: string): boolean => {
  if (allowedOrigins.includes(origin)) return true;
  try {
    const url = new URL(origin);
    if (
      runtimeEnv.NODE_ENV !== "production" &&
      (url.hostname.endsWith(".replit.dev") ||
        url.hostname.endsWith(".replit.app") ||
        url.hostname === "localhost" ||
        url.hostname === "127.0.0.1")
    ) {
      return true;
    }
  } catch (error) {
    captureMessage("info", "cors", `Rejecting non-URL origin "${origin}": ${(error as Error).message}`);
  }
  return false;
};

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || isAllowedOrigin(origin)) return callback(null, true);
      callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Request-Id",
      "X-Organization-Id",
      "X-VentureGuide-Client",
    ],
    exposedHeaders: ["X-Request-Id"],
  }),
);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc:
          runtimeEnv.NODE_ENV === "production"
            ? [
                "'self'",
                "https://js.stripe.com",
                (_req: IncomingMessage, res: ServerResponse) => `'nonce-${(res as Response).locals.cspNonce}'`,
              ]
            : [
                // Vite dev injects inline preamble/HMR scripts without the
                // server nonce; a nonce in the directive disables
                // 'unsafe-inline', so dev must allow inline/eval instead.
                "'self'",
                "https://js.stripe.com",
                "'unsafe-inline'",
                "'unsafe-eval'",
              ],
        frameSrc: ["'self'", "https://js.stripe.com"],
        connectSrc: ["'self'", "https://api.stripe.com"],
        imgSrc: ["'self'", "data:", "https:"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        styleSrcElem: [
          "'self'",
          "'unsafe-inline'",
          "https://fonts.googleapis.com",
        ],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
      },
    },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    hsts:
      process.env.NODE_ENV === "production"
        ? { maxAge: 31_536_000, includeSubDomains: true }
        : { maxAge: 86_400 },
  }),
);

const PgStore = connectPgSimple(session);
app.use(
  session({
    store: new PgStore({
      conString: runtimeEnv.DATABASE_URL,
      // Migration 0016 owns the session table. Web replicas must not issue DDL
      // in production; development keeps the convenience of auto-creation.
      createTableIfMissing: runtimeEnv.NODE_ENV !== "production",
      pruneSessionInterval: 60 * 60, // prune expired sessions every hour
    }),
    secret: SESSION_SECRET,
    proxy: true,
    resave: false,
    saveUninitialized: false,
    name: "vg.sid",
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  }),
);

// Additional headers not covered by helmet
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  next();
});

const URL_SUSPICIOUS_PATTERNS = [
  /\x00/,
  /\.\.\//,
  /\.\.%2[fF]/i,
  /\.\.\\x2[fF]/,
];

const validateUrl = (req: Request, res: Response, next: NextFunction) => {
  const rawUrl = req.url || "";

  try {
    const decodedUrl = decodeURIComponent(rawUrl);
    for (const pattern of URL_SUSPICIOUS_PATTERNS) {
      if (pattern.test(rawUrl) || pattern.test(decodedUrl)) {
        return res.status(400).json({ error: "Invalid request" });
      }
    }
  } catch (error) {
    captureMessage("info", "security", `URL decode failed for "${rawUrl}": ${(error as Error).message}`);
  }

  const contentLength = parseInt(req.headers["content-length"] || "0", 10);
  if (contentLength > 1024 * 1024) {
    return res.status(413).json({ error: "Payload too large" });
  }

  next();
};

app.use(validateUrl);

// Augment the Express Request type to carry rawBody for Stripe webhook signature verification
declare global {
  namespace Express {
    interface Request {
      rawBody?: Buffer;
    }
  }
}

app.use(
  express.json({
    limit: "1mb",
    verify: (req, _res, buf) => {
      (req as Request & { rawBody?: Buffer }).rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false, limit: "1mb" }));

const DANGEROUS_BODY_PATTERNS = [
  /<script\b[^>]*>[\s\S]*?<\/script\s*>/i,
  /<script\b[^>]*>/i,
  /<\/script\s*>/i,
  /<iframe\b[^>]*>/i,
  /<object\b[^>]*>/i,
  /<embed\b[^>]*>/i,
  /<[^>]+\s+on\w+\s*=/i,
  /<[^>]+\s+href\s*=\s*["']?\s*javascript:/i,
  /<[^>]+\s+src\s*=\s*["']?\s*javascript:/i,
];

function decodeAllLayers(str: string): string {
  let decoded = str;
  let prev = "";
  let iterations = 0;
  while (decoded !== prev && iterations < 5) {
    prev = decoded;
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      break;
    }
    iterations++;
  }
  return decoded
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(parseInt(num, 10)))
    .replace(/&#x([0-9a-fA-F]+);/gi, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16)),
    );
}

function containsDangerousContent(value: unknown): boolean {
  if (typeof value === "string") {
    const decoded = decodeAllLayers(value);
    for (const pattern of DANGEROUS_BODY_PATTERNS) {
      if (pattern.test(value) || pattern.test(decoded)) {
        return true;
      }
    }
  } else if (Array.isArray(value)) {
    return value.some((item) => containsDangerousContent(item));
  } else if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    for (const key of Object.keys(obj)) {
      if (containsDangerousContent(key)) return true;
    }
    return Object.values(obj).some((v) => containsDangerousContent(v));
  }
  return false;
}

const validateBody = (req: Request, res: Response, next: NextFunction) => {
  if (
    req.method !== "GET" &&
    req.method !== "HEAD" &&
    req.method !== "OPTIONS"
  ) {
    if (req.body && typeof req.body === "object") {
      if (containsDangerousContent(req.body)) {
        return res.status(400).json({ error: "Invalid content detected" });
      }
    }
  }
  next();
};

app.use(validateBody);

const validateContentType = (req: Request, res: Response, next: NextFunction) => {
  if (
    req.method !== "GET" &&
    req.method !== "HEAD" &&
    req.method !== "OPTIONS" &&
    req.method !== "DELETE" &&
    req.path.startsWith("/api") &&
    !req.path.startsWith("/api/stripe/webhook")
  ) {
    const contentType = req.headers["content-type"];
    if (contentType && !contentType.includes("application/json") && !contentType.includes("application/x-www-form-urlencoded")) {
      return res.status(415).json({ error: "Unsupported Media Type. Expected application/json." });
    }
  }
  next();
};

app.use(validateContentType);
app.use(createCsrfOriginGuard(allowedOrigins));
app.use(observabilityMiddleware);

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

/** Emit a structured JSON log line (used for machine-parseable audit trails). */
export function structuredLog(fields: Record<string, unknown>): void {
  if (getLogFormat() === "json") {
    console.log(
      JSON.stringify({ timestamp: new Date().toISOString(), ...fields }),
    );
  } else {
    const { level = "info", message, ...rest } = fields;
    const extra = Object.keys(rest).length ? ` ${JSON.stringify(rest)}` : "";
    log(`[${level}] ${message}${extra}`, String(fields.source ?? "app"));
  }
}

process.on("unhandledRejection", (reason) => {
  captureException(reason, "process.unhandledRejection");
});

process.on("uncaughtException", (error) => {
  captureException(error, "process.uncaughtException");
  // An uncaught exception leaves the process in an undefined state. Terminate
  // so the orchestrator replaces the replica instead of serving from it.
  setTimeout(() => process.exit(1), 250).unref();
});

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, unknown> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      structuredLog({
        level:
          res.statusCode >= 500
            ? "error"
            : res.statusCode >= 400
              ? "warn"
              : "info",
        source: "http",
        message: `${req.method} ${path} ${res.statusCode}`,
        method: req.method,
        path,
        status: res.statusCode,
        durationMs: duration,
        requestId: (req as Request & { requestId?: string }).requestId,
        ...(capturedJsonResponse && process.env.NODE_ENV !== "production"
          ? { responseBody: capturedJsonResponse }
          : {}),
      });
    }
  });

  next();
});

(async () => {
  // Apply pending Drizzle migrations BEFORE the app starts taking traffic.
  // A failure here should crash the process so k8s holds the readiness
  // probe red and traffic stays on the previous revision.
  try {
    await applyPendingMigrations();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    log(`FATAL: migrations failed to apply: ${message}`);
    process.exit(1);
  }

  await registerRoutes(httpServer, app);

  try {
    await ensureDefaultUsers();
    log("Default users ensured");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    log(`User seeding skipped or failed: ${message}`);
  }

  // Vendor DDL, webhook registration, backfill, and reconciliation are
  // singleton startup work. Running them on every web replica duplicates DDL
  // and Stripe API load, so they only run where explicitly enabled.
  const runsSingletonStartupTasks =
    runtimeEnv.NODE_ENV !== "production" ||
    process.env.RUN_STRIPE_SINGLETON_STARTUP === "true";

  try {
    const databaseUrl = runtimeEnv.DATABASE_URL;
    if (databaseUrl && runsSingletonStartupTasks) {
      // stripe-replit-sync owns its internal Stripe event tables; keep this
      // vendor migration separate from the app's Drizzle migration journal.
      await runMigrations({ databaseUrl });
      const stripeSync = await getStripeSync();
      if (runtimeEnv.REPLIT_DOMAINS) {
        const webhookBaseUrl = `https://${runtimeEnv.REPLIT_DOMAINS.split(",")[0]}`;
        await stripeSync.findOrCreateManagedWebhook(
          `${webhookBaseUrl}/api/stripe/webhook`,
        );
      } else {
        captureMessage(
          "warn",
          "stripe.init",
          "REPLIT_DOMAINS is not set; skipping managed webhook registration.",
        );
      }
      await stripeSync.syncBackfill();

      const reconciliation = await reconcileAllStripeSubscriptions(
        await getUncachableStripeClient(),
      );
      if (reconciliation.failed.length > 0) {
        captureMessage(
          "warn",
          "stripe.reconciliation",
          `Stripe startup reconciliation checked ${reconciliation.checked} account(s); ${reconciliation.failed.length} failed and will retry on the next startup or authenticated reconciliation.`,
        );
      } else {
        log(
          `Stripe startup reconciliation checked ${reconciliation.checked} account(s)`,
        );
      }

      log("Stripe sync initialized successfully");
    } else if (databaseUrl) {
      captureMessage(
        "info",
        "stripe.init",
        "Skipping singleton Stripe startup tasks; the scheduled reconciliation worker owns them.",
      );
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    log(`Stripe init skipped or failed: ${message}`);
  }

  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    if (res.headersSent) return;

    const status = err.status || err.statusCode || 500;
    // For 5xx we hide the underlying error message to avoid leaking
    // internals; for 4xx we surface the supplied message so clients
    // can render a useful prompt.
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

    captureException(err, "express.error-middleware", {
      status,
      path: req.path,
      method: req.method,
      requestId: (req as Request & { requestId?: string }).requestId,
    });

    res.status(status).json({
      ok: false,
      error: {
        code,
        message,
      },
      meta: {
        requestId: (req as Request & { requestId?: string }).requestId,
        timestamp: new Date().toISOString(),
      },
    });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  const port = runtimeEnv.PORT;
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      // SO_REUSEPORT is not supported on Windows and makes listen() throw ENOTSUP.
      reusePort: process.platform !== "win32",
    },
    () => {
      log(`serving on port ${port}`);
      selfHealingAgent.start();
    },
  );

  const shutdown = (signal: string) => {
    log(`${signal} received — shutting down gracefully`);
    httpServer.close(async () => {
      try {
        await pool.end();
        log("Database pool drained");
      } catch (err) {
        captureException(err, "shutdown.pool");
      }
      try {
        const { disconnect: disconnectRedis } = await import("./lib/redis");
        await disconnectRedis();
        log("Redis disconnected");
      } catch (err) {
        captureException(err, "shutdown.redis");
      }
      process.exit(0);
    });

    // Force exit if in-flight requests take too long
    setTimeout(() => {
      captureMessage("warn", "shutdown", "Graceful shutdown timed out — forcing exit");
      process.exit(1);
    }, 10_000).unref();
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
})();
