import express, { type Request, Response, NextFunction } from "express";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import helmet from "helmet";
import cors from "cors";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import crypto from "crypto";
<<<<<<< HEAD
import { observabilityMiddleware } from "./observability";
=======
import { correlationIdMiddleware } from "./middleware/correlation-id";
import { selfHealingAgent } from "./agents/self-healing";
import { runMigrations } from "stripe-replit-sync";
import { getStripeSync } from "./stripeClient";
import { getEnvironmentWarnings, runtimeEnv } from "./env";
import { captureException, captureMessage } from "./lib/observability";
>>>>>>> 32253deb (WIP: local changes before syncing with origin)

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

app.set("trust proxy", 1);

for (const warning of getEnvironmentWarnings()) {
  captureMessage("warn", "env", warning);
}

// Correlation ID must be first so all subsequent middleware can use req.requestId
app.use(correlationIdMiddleware);

const allowedOrigins = (process.env.ALLOWED_ORIGINS || "http://localhost:5000")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

const isAllowedOrigin = (origin: string): boolean => {
  if (allowedOrigins.includes(origin)) return true;
  if (origin.endsWith(".replit.dev") || origin.endsWith(".replit.app"))
    return true;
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
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
    exposedHeaders: ["X-Request-Id"],
  }),
);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "https://js.stripe.com"],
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
        ? { maxAge: 31536000, includeSubDomains: true }
        : false,
  }),
);

const PgStore = connectPgSimple(session);
app.use(
  session({
    store: new PgStore({
      conString: runtimeEnv.DATABASE_URL,
      createTableIfMissing: true,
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
  } catch {}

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
  if (process.env.LOG_FORMAT === "json") {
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
  await registerRoutes(httpServer, app);

  try {
<<<<<<< HEAD
    await ensureDefaultUsers();
    log("Default users ensured");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    log(`User seeding skipped or failed: ${message}`);
  }

  try {
    const databaseUrl = process.env.DATABASE_URL;
=======
    const databaseUrl = runtimeEnv.DATABASE_URL;
>>>>>>> 32253deb (WIP: local changes before syncing with origin)
    if (databaseUrl) {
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
      log("Stripe sync initialized successfully");
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    log(`Stripe init skipped or failed: ${message}`);
  }

  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

<<<<<<< HEAD
    console.error("Unhandled route error:", err);
=======
    captureException(err, "express.error-middleware", {
      status,
      path: req.path,
      method: req.method,
      requestId: (req as Request & { requestId?: string }).requestId,
    });

>>>>>>> 32253deb (WIP: local changes before syncing with origin)
    res.status(status).json({ message });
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

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`serving on port ${port}`);
      selfHealingAgent.start();
    },
  );
})();
