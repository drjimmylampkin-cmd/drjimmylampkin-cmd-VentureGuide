import type { Express, Request, Response, NextFunction } from "express";
import { type Server } from "http";
import { ipKeyGenerator } from "express-rate-limit";
import swaggerUi from "swagger-ui-express";
import { db } from "./db";
import { sql } from "drizzle-orm";
import { openApiSpec } from "./openapi";
import { registerAuthRoutes } from "./routes/auth";
import { registerHardenedAuthRoutes } from "./routes/auth-hardening";
import { registerSecureRegistration } from "./routes/secure-registration";
import { registerAdminInvitationRoutes } from "./routes/admin-invitation";
import { registerOrganizationRoutes } from "./routes/organizations";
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
import { getJob, listJobs } from "./jobQueue";
import { captureClientError } from "./lib/observability";
import {
  requireAdminOrDeveloper,
  requireOperationsAccess,
  requireProAccess,
  requireVerifiedEmail,
} from "./middleware/auth";
import { featureStatus, requireFeature } from "./middleware/feature-flags";
import { registerMobileRoutes } from "./routes/mobile";
import { registerAdminRoutes } from "./routes/admin";
import { registerAdminOperationsRoutes } from "./routes/admin-operations";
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
import { createDistributedRateLimiter } from "./middleware/rate-limit";
import { routeContracts } from "./route-contracts";
import { getCapabilityStatuses, summarizeCapabilities } from "./capabilities";
import { hasDatabaseConfig, hasOpenAIConfig } from "./startupTasks";

const apiLimiter = createDistributedRateLimiter({
  name: "api",
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { message: "Too many requests, please try again later." },
});

const authLimiter = createDistributedRateLimiter({
  name: "auth",
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { message: "Too many auth attempts, please try again later." },
  skipSuccessfulRequests: true,
});

const passwordResetLimiter = createDistributedRateLimiter({
  name: "password-reset",
  windowMs: 60 * 60 * 1000,
  max: 5,
  keyGenerator: (req) => {
    if (typeof req.body?.email === "string") {
      const email = req.body.email.trim().toLowerCase();
      if (email) return `email:${email}`;
    }

    const requestIp = req.ip || req.socket.remoteAddress || "unknown";
    return `ip:${ipKeyGenerator(requestIp)}`;
  },
  message: { message: "Too many password reset requests, please try again later." },
});

export async function registerRoutes(
  httpServer: Server,
  app: Express,
): Promise<Server> {
  const releaseSha = process.env.RELEASE_SHA ?? process.env.GITHUB_SHA ?? "development";

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader("X-VentureGuide-Release", releaseSha);
    if (req.path.startsWith("/api/v1/")) {
      req.url = req.url.replace("/api/v1/", "/api/");
    }
    next();
  });

  // Probes are registered before the limiter so throttling can never hide the
  // health of a replica during an incident.
  app.get("/api/health", async (_req: Request, res: Response) => {
    const { checkHealth: checkRedisHealth } = await import("./lib/redis");
    const redisHealth = await checkRedisHealth();
    res.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      releaseSha,
      features: featureStatus(),
      dependencies: {
        databaseConfigured: hasDatabaseConfig(),
        openaiConfigured: hasOpenAIConfig(),
        redis: redisHealth,
      },
    });
  });

  app.get("/api/ready", async (_req: Request, res: Response) => {
    try {
      await db.execute(sql`SELECT 1`);
    } catch {
      res.status(503).json({
        status: "degraded",
        db: "error",
        redis: { status: "unchecked" },
        releaseSha,
        features: featureStatus(),
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const { checkHealth: checkRedisHealth } = await import("./lib/redis");
    const redisHealth = await checkRedisHealth();
    const redisRequired = process.env.NODE_ENV === "production";
    const redisReady = redisHealth.status === "healthy";

    res.status(redisRequired && !redisReady ? 503 : 200).json({
      status: redisRequired && !redisReady ? "degraded" : "ready",
      db: "ok",
      redis: redisHealth,
      releaseSha,
      features: featureStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use("/api", apiLimiter);

  app.get(
    "/api/metrics",
    requireOperationsAccess,
    (_req: Request, res: Response) => {
      res.json(getMetricsSnapshot());
    },
  );

  app.get(
    "/api/metrics.prom",
    requireOperationsAccess,
    (_req: Request, res: Response) => {
      res.type("text/plain; version=0.0.4; charset=utf-8");
      res.send(renderPrometheusMetrics());
    },
  );

  app.get(
    "/api/jobs",
    requireOperationsAccess,
    async (_req: Request, res: Response) => {
      res.json({ data: await listJobs(100) });
    },
  );

  app.get(
    "/api/jobs/:jobId",
    requireOperationsAccess,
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

  // Secure handlers are registered before compatibility routes. Express stops
  // after these handlers send a response, so legacy login, registration,
  // reset, and verification implementations cannot bypass the hardened paths.
  registerSecureRegistration(app);
  registerHardenedAuthRoutes(app);
  registerAdminInvitationRoutes(app);
  registerAuthRoutes(app);

  // Register the hardened compatibility handlers before older feature modules
  // that still declare the same /api/agents/* paths. Express is first-match;
  // reversing this order silently reactivated role-only handlers that skipped
  // verified-email/MFA enforcement and the candidate-verification engines.
  registerAgentCompatRoutes(app);

  // Server-side gates mirror the browser routes. Every prefix is explicit so
  // an auth refactor cannot accidentally protect the root-mounted public site.
  for (const prefix of [
    "/api/conversations",
    "/api/user",
    "/api/organizations",
    "/api/business-plans",
    "/api/licenses",
    "/api/compliance/evaluate",
    "/api/ai/tutor",
    "/api/workflows",
    "/api/ml/predict",
    "/api/stripe/create-checkout-session",
    "/api/stripe/create-portal-session",
    "/api/stripe/reconcile",
  ]) {
    app.use(prefix, requireVerifiedEmail);
  }

  for (const prefix of [
    "/api/funding",
    "/api/wizard",
    "/api/formation",
    "/api/user/funding-profile",
    "/api/user/saved-funding-options",
    "/api/user/financing-recommendations",
    "/api/user/financing-alerts",
    "/api/user/compliance-reminders",
  ]) {
    app.use(prefix, requireProAccess);
  }

  registerOrganizationRoutes(app);
  registerConversationRoutes(app);
  registerFundingRoutes(app);
  registerResourceRoutes(app);
  registerComplianceRoutes(app);
  registerComplianceReminderRoutes(app);
  registerDocumentRoutes(app);
  registerToolRoutes(app);
  registerPartnerRoutes(app);
  // The legacy email-lead reader had a role-only check. Apply the canonical
  // staff guard first so verified email and MFA cannot be bypassed.
  app.use("/api/admin/email-leads", requireAdminOrDeveloper);
  registerEmailLeadRoutes(app);
  registerWizardRoutes(app);
  registerStripeRoutes(app);
  registerChecklistRoutes(app);
  registerMobileRoutes(app);
  registerAdminRoutes(app);
  registerAdminOperationsRoutes(app);
  registerImageRoutes(app);
  registerFormationRoutes(app);

  // Live government filing submission remains fail-closed until an operator
  // enables it after provider, legal, idempotency, and rollback verification.
  app.use("/api/formation/filings", requireFeature("liveFilings"));
  registerFormationFilingRoutes(app);
  registerComplianceRequirementRoutes(app);
  registerLicenseRoutes(app);
  registerBusinessPlanRoutes(app);

  app.use("/api/ai", aiRouteLimiter);
  app.use("/api/ai/agents", aiHeavyRouteLimiter, requireFeature("autonomousAgents"));
  registerAiRoutes(app);
  registerAiTutorRoutes(app);
  registerAiAgentRoutes(app);
  registerAdminAiRoutes(app);
  registerMlRoutes(app);

  registerActionRoutes(app);
  registerAdminActionRoutes(app);
  registerAdminActionRollupRoutes(app);
  registerWorkflowRoutes(app);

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
