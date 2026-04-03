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
import { registerDocumentRoutes } from "./routes/documents";
import { registerToolRoutes } from "./routes/tools";
import { registerPartnerRoutes } from "./routes/partners";
import { registerEmailLeadRoutes } from "./routes/email-leads";
import { registerWizardRoutes } from "./routes/wizard";
import { registerStripeRoutes } from "./routes/stripe";
import { registerChecklistRoutes } from "./routes/checklist";

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests, please try again later." }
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
  registerStripeRoutes(app);
  registerChecklistRoutes(app);

  // ── API Docs (Swagger UI) ──────────────────────────────────────────────────
  app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiSpec as Record<string, unknown>, {
    customSiteTitle: "VentureGuide API Docs",
    swaggerOptions: { persistAuthorization: true },
  }));

  return httpServer;
}

