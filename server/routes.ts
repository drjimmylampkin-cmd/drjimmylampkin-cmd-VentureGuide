import type { Express, Request, Response } from "express";
import { type Server } from "http";
import rateLimit from "express-rate-limit";
import { registerAuthRoutes } from "./routes/auth";
import { registerConversationRoutes } from "./routes/conversations";
import { registerStripeRoutes } from "./routes/stripe";
import { registerFundingRoutes } from "./routes/funding";
import { registerResourceRoutes } from "./routes/resources";
import { registerComplianceRoutes } from "./routes/compliance";
import { registerDocumentRoutes } from "./routes/documents";
import { registerToolRoutes } from "./routes/tools";
import { registerPartnerRoutes } from "./routes/partners";
import { registerEmailLeadRoutes } from "./routes/email-leads";
import { registerWizardRoutes } from "./routes/wizard";
import { hasDatabaseConfig, hasOpenAIConfig } from "./startupTasks";
import { getMetricsSnapshot } from "./observability";
import { getJob, listJobs } from "./jobQueue";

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
  app.use("/api", apiLimiter);

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      dependencies: {
        databaseConfigured: hasDatabaseConfig(),
        openaiConfigured: hasOpenAIConfig(),
      },
    });
  });

  app.get("/api/metrics", (_req: Request, res: Response) => {
    res.json(getMetricsSnapshot());
  });

  app.get("/api/jobs", (_req: Request, res: Response) => {
    res.json({ data: listJobs(100) });
  });

  app.get("/api/jobs/:jobId", (req: Request, res: Response) => {
    const job = getJob(req.params.jobId);
    if (!job) {
      return res.status(404).json({ error: "Job not found" });
    }
    return res.json({ data: job });
  });

  registerAuthRoutes(app);
  registerConversationRoutes(app);
  registerStripeRoutes(app);
  registerFundingRoutes(app);
  registerResourceRoutes(app);
  registerComplianceRoutes(app);
  registerDocumentRoutes(app);
  registerToolRoutes(app);
  registerPartnerRoutes(app);
  registerEmailLeadRoutes(app);
  registerWizardRoutes(app);

  return httpServer;
}
