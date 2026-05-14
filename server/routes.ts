import type { Express, Request, Response, NextFunction } from "express";
import { type Server } from "http";
import rateLimit from "express-rate-limit";
import swaggerUi from "swagger-ui-express";
import { db } from "./db";
import { sql } from "drizzle-orm";
import { openApiSpec } from "./openapi";
import { registerAuthRoutes } from "./routes/auth";
import { registerConversationRoutes } from "./routes/conversations";
import { registerFundingRoutes } from "./routes/funding";
import { registerResourceRoutes } from "./routes/resources";
import { registerComplianceRoutes } from "./routes/compliance";
import { registerComplianceReminderRoutes } from "./routes/compliance-reminders";
import { registerDocumentRoutes } from "./routes/documents";
import { registerToolRoutes } from "./routes/tools";
import { registerPartnerRoutes } from "./routes/partners";
import { registerEmailLeadRoutes } from "./routes/email-leads";
import { registerWizardRoutes } from "./routes/wizard";
import { registerStripeRoutes } from "./routes/stripe";
import { registerChecklistRoutes } from "./routes/checklist";
import { getMetricsSnapshot } from "./observability";
import { getJob, listJobs, resumePendingJobs } from "./jobQueue";
import { captureClientError } from "./lib/observability";
import { requireAdminOrDeveloper } from "./middleware/auth";
import { registerMobileRoutes } from "./routes/mobile";
import { registerAdminRoutes } from "./routes/admin";
import { registerImageRoutes } from "./replit_integrations/image";
import { hasDatabaseConfig, hasOpenAIConfig } from "./startupTasks";
import { getMetricsSnapshot } from "./observability";
import { getJob, listJobs, resumePendingJobs } from "./jobQueue";
import { captureClientError } from "./lib/observability";
import { getUserById } from "./auth";
import { getSessionUserId } from "./routes/auth";
import { hasPermission } from "./roleConfig";

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests, please try again later." },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many auth attempts, please try again later." },
  skipSuccessfulRequests: true,
});

const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) =>
    typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : req.ip ?? "unknown",
  message: { message: "Too many password reset requests, please try again later." },
});

async function requireAdminOrDeveloper(req: Request, res: Response): Promise<boolean> {
  const userId = getSessionUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return false;
  }
  const user = await getUserById(userId);
  if (!user || !hasPermission(user.role as any, "canViewAnalytics")) {
    res.status(403).json({ error: "Insufficient permissions" });
    return false;
  }
  return true;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express,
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
  // Public-facing liveness only. Detailed dependency-configuration state is
  // available behind admin auth via /api/ready and the metrics endpoint.
  app.get("/api/health", (_req: Request, res: Response) => {
  app.get("/api/health", async (_req: Request, res: Response) => {
    const { checkHealth: checkRedisHealth } = await import("./lib/redis");
    const redisHealth = await checkRedisHealth();
    res.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      dependencies: {
        databaseConfigured: hasDatabaseConfig(),
        openaiConfigured: hasOpenAIConfig(),
        redis: redisHealth,
      },
    });
  });

  // ── Readiness (DB connectivity check) ─────────────────────────────────────
  app.get("/api/ready", async (_req: Request, res: Response) => {
    try {
      await db.execute(sql`SELECT 1`);
      res.json({
        status: "ready",
        db: "ok",
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({
        status: "degraded",
        db: "error",
        timestamp: new Date().toISOString(),
      });
    }
  });

  app.get(
    "/api/metrics",
    requireAdminOrDeveloper,
    (_req: Request, res: Response) => {
      res.json(getMetricsSnapshot());
    },
  );

  void resumePendingJobs();

  app.get(
    "/api/jobs",
    requireAdminOrDeveloper,
    async (_req: Request, res: Response) => {
      res.json({ data: await listJobs(100) });
    },
  );

  app.get(
    "/api/jobs/:jobId",
    requireAdminOrDeveloper,
    async (req: Request, res: Response) => {
      const job = await getJob(req.params.jobId);
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      return res.json({ data: job });
    },
  );
  app.get("/api/metrics", async (req: Request, res: Response) => {
    if (!(await requireAdminOrDeveloper(req, res))) return;
    res.json(getMetricsSnapshot());
  });

  void resumePendingJobs();

  app.get("/api/jobs", async (req: Request, res: Response) => {
    if (!(await requireAdminOrDeveloper(req, res))) return;
    res.json({ data: await listJobs(100) });
  });

  app.get("/api/jobs/:jobId", async (req: Request, res: Response) => {
    if (!(await requireAdminOrDeveloper(req, res))) return;
    const job = await getJob(req.params.jobId);
    if (!job) {
      return res.status(404).json({ error: "Job not found" });
    }
    return res.json({ data: job });
  });

  app.post(
    "/api/observability/client-error",
    async (req: Request, res: Response) => {
      await captureClientError({
        ...(req.body as Record<string, unknown>),
        requestId: (req as Request & { requestId?: string }).requestId,
      });
      res.status(202).json({ ok: true });
    },
  );

  app.post("/api/auth/login", authLimiter);
  app.post("/api/auth/register", authLimiter);
  app.post("/api/auth/forgot-password", passwordResetLimiter);
  registerAuthRoutes(app);
  registerConversationRoutes(app);
  registerFundingRoutes(app);
  registerResourceRoutes(app);
  registerComplianceRoutes(app);
  registerComplianceReminderRoutes(app);
  registerDocumentRoutes(app);
  registerToolRoutes(app);
  registerPartnerRoutes(app);
  registerEmailLeadRoutes(app);
  registerWizardRoutes(app);
  registerStripeRoutes(app);
  registerChecklistRoutes(app);
  registerMobileRoutes(app);
  registerAdminRoutes(app);
  registerImageRoutes(app);

  // ── API Docs (Swagger UI) ──────────────────────────────────────────────────
  app.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(openApiSpec as Record<string, unknown>, {
      customSiteTitle: "VentureGuide API Docs",
      swaggerOptions: { persistAuthorization: true },
    }),
  );

  return httpServer;
}
