import type { Express, Request, Response, NextFunction } from "express";
import { type Server } from "http";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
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
import { renderPrometheusMetrics } from "./lib/metrics";
import { getJob, listJobs, resumePendingJobs } from "./jobQueue";
import { captureClientError } from "./lib/observability";
import { requireAdminOrDeveloper } from "./middleware/auth";
import { registerMobileRoutes } from "./routes/mobile";
import { registerAdminRoutes } from "./routes/admin";
import { registerImageRoutes } from "./replit_integrations/image";
import { registerFormationRoutes } from "./routes/formation";
import { registerFormationFilingRoutes } from "./routes/formation-filings";
import { registerComplianceRequirementRoutes } from "./routes/compliance-requirements";
import { registerLicenseRoutes } from "./routes/licenses";
import { registerBusinessPlanRoutes } from "./routes/business-plans";
import { registerAiRoutes } from "./routes/ai";
import { registerAiTutorRoutes } from "./routes/ai-tutor";
import { registerAiAgentRoutes } from "./routes/ai-agents";
import { registerAdminAiRoutes } from "./routes/admin-ai";
import { registerAgentCompatRoutes } from "./routes/agents";
import { registerActionRoutes } from "./routes/actions";
import { registerAdminActionRoutes } from "./routes/admin-actions";
import { registerAdminActionRollupRoutes } from "./routes/admin-action-rollups";
import { registerWorkflowRoutes } from "./routes/workflows";
import { registerMlRoutes } from "./routes/ml";
import { aiHeavyRouteLimiter, aiRouteLimiter } from "./middleware/ai-rate-limit";
import { routeContracts } from "./route-contracts";
import { getCapabilityStatuses, summarizeCapabilities } from "./capabilities";
import { hasDatabaseConfig, hasOpenAIConfig } from "./startupTasks";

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
      : ipKeyGenerator(req),
  message: { message: "Too many password reset requests, please try again later." },
});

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

  // Prometheus / OpenMetrics text-format scrape endpoint. Kept separate
  // from /api/metrics so existing tools that read the JSON snapshot
  // don't break, and so a scrape misconfiguration can't reveal the
  // JSON internals.
  app.get(
    "/api/metrics.prom",
    requireAdminOrDeveloper,
    (_req: Request, res: Response) => {
      res.type("text/plain; version=0.0.4; charset=utf-8");
      res.send(renderPrometheusMetrics());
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
  registerFormationRoutes(app);
  registerFormationFilingRoutes(app);
  registerComplianceRequirementRoutes(app);
  registerLicenseRoutes(app);
  registerBusinessPlanRoutes(app);

  // ── AI surface ────────────────────────────────────────────────────────────
  // Lighter limiter on read/status routes; heavier limiter on agent runs
  // and pipeline executions that fan out to multiple LLM calls.
  app.use("/api/ai", aiRouteLimiter);
  app.use("/api/ai/agents", aiHeavyRouteLimiter);
  registerAiRoutes(app);
  registerAiTutorRoutes(app);
  registerAiAgentRoutes(app);
  registerAdminAiRoutes(app);
  registerMlRoutes(app);

  // ── Legacy /api/agents/* compatibility for the existing web client ────────
  registerAgentCompatRoutes(app);

  // ── Unified click/action tracking surface ─────────────────────────────────
  registerActionRoutes(app);
  registerAdminActionRoutes(app);
  registerAdminActionRollupRoutes(app);

  // ── Macroprocessing workflow engine ───────────────────────────────────────
  registerWorkflowRoutes(app);

  // ── Route contract manifest (admin/developer) ─────────────────────────────
  app.get(
    "/api/admin/route-contracts",
    requireAdminOrDeveloper,
    (_req: Request, res: Response) => {
      res.json({
        data: routeContracts,
        count: routeContracts.length,
        timestamp: new Date().toISOString(),
      });
    },
  );

  // ── Capability health (admin/developer) ───────────────────────────────────
  app.get(
    "/api/admin/capabilities",
    requireAdminOrDeveloper,
    (_req: Request, res: Response) => {
      const reports = getCapabilityStatuses();
      res.json({
        data: {
          capabilities: reports,
          summary: summarizeCapabilities(reports),
        },
        timestamp: new Date().toISOString(),
      });
    },
  );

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
