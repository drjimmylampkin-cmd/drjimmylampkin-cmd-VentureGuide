import express, { type Request, Response, NextFunction } from "express";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import helmet from "helmet";
import cors from "cors";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import crypto from "crypto";
import { correlationIdMiddleware } from "./middleware/correlation-id";
import { selfHealingAgent } from "./agents/self-healing";
import { scheduleGrowthEngine } from "./agents/growth";
import { runMigrations } from "stripe-replit-sync";
import { getStripeSync } from "./stripeClient";
import { pool } from "./db";
import { AUTH_CONFIG, SESSION_PRUNE_INTERVAL_MS } from "./config/constants";

const app = express();
const httpServer = createServer(app);

declare module "express-session" {
  interface SessionData {
    userId: string;
    userRole: string;
  }
}

const SESSION_SECRET = process.env.SESSION_SECRET || (
  process.env.NODE_ENV === "production"
    ? (() => { throw new Error("SESSION_SECRET environment variable is required in production"); })()
    : crypto.randomBytes(32).toString("hex")
);

app.set("trust proxy", 1);

// Correlation ID must be first so all subsequent middleware can use req.requestId
app.use(correlationIdMiddleware);

const allowedOrigins = (process.env.ALLOWED_ORIGINS || "http://localhost:5000")
  .split(",")
  .map(o => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, curl, same-origin)
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id", "X-CSRF-Token"],
    exposedHeaders: ["X-Request-Id"],
  })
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
        styleSrcElem: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
      },
    },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    hsts: process.env.NODE_ENV === "production"
      ? { maxAge: 31536000, includeSubDomains: true }
      : false,
  })
);

const PgStore = connectPgSimple(session);
const pgSessionStore = new PgStore({
  pool,
  createTableIfMissing: false,
  ttl: AUTH_CONFIG.SESSION_MAX_AGE_MS / 1000, // TTL in seconds
});
app.use(
  session({
    store: pgSessionStore,
    secret: SESSION_SECRET,
    proxy: true,
    resave: false,
    saveUninitialized: false,
    name: "vg.sid",
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: AUTH_CONFIG.SESSION_MAX_AGE_MS,
    },
  })
);

// Additional headers not covered by helmet
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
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
  } catch {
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
  return decoded.replace(/&#(\d+);/g, (_, num) => String.fromCharCode(parseInt(num, 10)))
                .replace(/&#x([0-9a-fA-F]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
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
    return value.some(item => containsDangerousContent(item));
  } else if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    for (const key of Object.keys(obj)) {
      if (containsDangerousContent(key)) return true;
    }
    return Object.values(obj).some(v => containsDangerousContent(v));
  }
  return false;
}

const validateBody = (req: Request, res: Response, next: NextFunction) => {
  if (req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS") {
    if (req.body && typeof req.body === "object") {
      if (containsDangerousContent(req.body)) {
        return res.status(400).json({ error: "Invalid content detected" });
      }
    }
  }
  next();
};

app.use(validateBody);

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
    console.log(JSON.stringify({ timestamp: new Date().toISOString(), ...fields }));
  } else {
    const { level = "info", message, ...rest } = fields;
    const extra = Object.keys(rest).length ? ` ${JSON.stringify(rest)}` : "";
    log(`[${level}] ${message}${extra}`, String(fields.source ?? "app"));
  }
}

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
        level: res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info",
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
    const databaseUrl = process.env.DATABASE_URL;
    if (databaseUrl) {
      await runMigrations({ databaseUrl });
      const stripeSync = await getStripeSync();

      const webhookBaseUrl =
        process.env.APP_URL ??
        (process.env.REPLIT_DOMAINS
          ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}`
          : null);

      if (webhookBaseUrl) {
        await stripeSync.findOrCreateManagedWebhook(
          `${webhookBaseUrl}/api/stripe/webhook`
        );
        await stripeSync.syncBackfill();
        log("Stripe sync initialized successfully");
      } else {
        log("APP_URL not configured — skipping Stripe webhook auto-registration");
      }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    log(`Stripe init skipped or failed: ${message}`);
  }

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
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
      scheduleGrowthEngine();

      // Prune expired sessions daily (M6)
      const pruneInterval = setInterval(() => {
        pgSessionStore.pruneSessions((err?: Error) => {
          if (err) {
            structuredLog({ level: "error", source: "session", message: "Session prune failed", error: String(err) });
          }
        });
      }, SESSION_PRUNE_INTERVAL_MS);
      pruneInterval.unref(); // Don't prevent process exit
    },
  );
})();
