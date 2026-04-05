import type { Express, Request, Response, NextFunction } from "express";
import { type Server } from "http";
import rateLimit from "express-rate-limit";
import swaggerUi from "swagger-ui-express";
import { doubleCsrf } from "csrf-csrf";
import { db } from "./db";
import { sql } from "drizzle-orm";
import { openApiSpec } from "./openapi";
import { registerAuthRoutes } from "./routes/auth";
import { registerConversationRoutes } from "./routes/conversations";
import { registerFundingRoutes } from "./routes/funding";
import { registerResourceRoutes } from "./routes/resources";
import { registerComplianceRoutes } from "./routes/compliance";
import { registerDocumentRoutes } from "./routes/documents";
import { registerToolRoutes } from "./routes/tools";
import { registerPartnerRoutes } from "./routes/partners";
import { registerEmailLeadRoutes } from "./routes/email-leads";
import { registerWizardRoutes } from "./routes/wizard";
import { registerStripeRoutes } from "./routes/stripe";
import { registerChecklistRoutes } from "./routes/checklist";
import { registerMfaRoutes } from "./routes/mfa";
import { registerGrowthRoutes } from "./routes/growth";
import { RATE_LIMIT_CONFIG } from "./config/constants";

const apiLimiter = rateLimit({
  windowMs: RATE_LIMIT_CONFIG.GLOBAL.windowMs,
  max: RATE_LIMIT_CONFIG.GLOBAL.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests, please try again later." }
});

// CSRF double-submit cookie protection (H1).
// The Stripe webhook uses raw-body verification so it must stay outside the CSRF guard.
const { generateCsrfToken, doubleCsrfProtection } = doubleCsrf({
  getSecret: () => {
    const secret = process.env.SESSION_SECRET;
    if (!secret) {
      if (process.env.NODE_ENV === "production") {
        throw new Error("SESSION_SECRET environment variable is required in production");
      }
      return "csrf-fallback-dev-only";
    }
    return secret;
  },
  getSessionIdentifier: (req) => req.session?.id ?? "",
  cookieName: "__Host-psifi.x-csrf-token",
  cookieOptions: {
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    path: "/",
  },
  size: 64,
  ignoredMethods: ["GET", "HEAD", "OPTIONS"],
});

export const loginLimiter = rateLimit({
  windowMs: RATE_LIMIT_CONFIG.LOGIN.windowMs,
  max: RATE_LIMIT_CONFIG.LOGIN.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many login attempts, please try again later." },
});

export const registerLimiter = rateLimit({
  windowMs: RATE_LIMIT_CONFIG.REGISTER.windowMs,
  max: RATE_LIMIT_CONFIG.REGISTER.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many registration attempts, please try again later." },
});

export const forgotPasswordLimiter = rateLimit({
  windowMs: RATE_LIMIT_CONFIG.FORGOT_PASSWORD.windowMs,
  max: RATE_LIMIT_CONFIG.FORGOT_PASSWORD.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many password reset requests, please try again later." },
});

export const verifyEmailLimiter = rateLimit({
  windowMs: RATE_LIMIT_CONFIG.VERIFY_EMAIL.windowMs,
  max: RATE_LIMIT_CONFIG.VERIFY_EMAIL.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many verification attempts, please try again later." },
});

export const agentRefreshLimiter = rateLimit({
  windowMs: RATE_LIMIT_CONFIG.AGENT_REFRESH.windowMs,
  max: RATE_LIMIT_CONFIG.AGENT_REFRESH.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many agent refresh requests, please try again later." },
});

export const emailLeadLimiter = rateLimit({
  windowMs: RATE_LIMIT_CONFIG.EMAIL_LEAD_CAPTURE.windowMs,
  max: RATE_LIMIT_CONFIG.EMAIL_LEAD_CAPTURE.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many email capture requests, please try again later." },
});

// AI endpoint rate limiters — prevent runaway OpenAI costs (H5, M5)
export const conversationMessageLimiter = rateLimit({
  windowMs: RATE_LIMIT_CONFIG.CONVERSATION_MESSAGE.windowMs,
  max: RATE_LIMIT_CONFIG.CONVERSATION_MESSAGE.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many messages, please slow down and try again later." },
});

export const documentGenerateLimiter = rateLimit({
  windowMs: RATE_LIMIT_CONFIG.DOCUMENT_GENERATE.windowMs,
  max: RATE_LIMIT_CONFIG.DOCUMENT_GENERATE.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many document generation requests, please try again later." },
});

export const nameGeneratorLimiter = rateLimit({
  windowMs: RATE_LIMIT_CONFIG.NAME_GENERATOR.windowMs,
  max: RATE_LIMIT_CONFIG.NAME_GENERATOR.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many name generation requests, please try again later." },
});

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // ── API versioning: /api/v1/* is an alias for /api/* ──────────────────────
  app.use((req: Request, _res: Response, next: NextFunction) => {
    if (req.path.startsWith("/api/v1/")) {
      req.url = req.url.replace("/api/v1/", "/api/");
    }
    next();
  });

  app.use("/api", apiLimiter);

  // ── Health ─────────────────────────────────────────────────────────────────
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: process.env.npm_package_version ?? "unknown",
    });
  });

  // ── Readiness (DB connectivity check) ─────────────────────────────────────
  app.get("/api/ready", async (_req: Request, res: Response) => {
    try {
      await db.execute(sql`SELECT 1`);
      res.json({ status: "ready", db: "ok", timestamp: new Date().toISOString() });
    } catch {
      res.status(503).json({ status: "degraded", db: "error", timestamp: new Date().toISOString() });
    }
  });

  // ── CSRF token endpoint — clients fetch this before any mutating request ──
  app.get("/api/csrf-token", (req: Request, res: Response) => {
    res.json({ token: generateCsrfToken(req, res) });
  });

  // ── Stripe webhook must bypass CSRF (raw-body + signature verification) ───
  registerStripeRoutes(app);

  // ── Apply CSRF protection to all remaining POST/PUT/PATCH/DELETE routes ───
  app.use(doubleCsrfProtection);

  registerAuthRoutes(app);
  registerConversationRoutes(app);
  registerFundingRoutes(app);
  registerResourceRoutes(app);
  registerComplianceRoutes(app);
  registerDocumentRoutes(app);
  registerToolRoutes(app);
  registerPartnerRoutes(app);
  registerEmailLeadRoutes(app);
  registerWizardRoutes(app);
  registerChecklistRoutes(app);
  registerMfaRoutes(app);
  registerGrowthRoutes(app);

  // ── API Docs (Swagger UI) — dev/staging only ──────────────────────────────
  if (process.env.NODE_ENV !== "production") {
    app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiSpec as Record<string, unknown>, {
      customSiteTitle: "VentureGuide API Docs",
      swaggerOptions: { persistAuthorization: true },
    }));
  }

  return httpServer;
}

