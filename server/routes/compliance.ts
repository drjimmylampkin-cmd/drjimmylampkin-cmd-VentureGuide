import { captureException, captureMessage } from "../lib/observability";
import type { Express, Request, Response } from "express";
import { db } from "../db";
import { stateCompliance } from "@shared/schema";
import { eq, and, sql } from "drizzle-orm";
import { runComplianceAgent, seedStateCompliance } from "../complianceAgent";
import { getUserById } from "../auth";
import { hasPermission } from "../roleConfig";
import { runStartupTask } from "../startupTasks";
import { enqueueJob } from "../jobQueue";
import { requireAuth } from "../middleware/auth";
import { sendError, sendOk } from "../lib/api-response";
import {
  ComplianceRuleInputSchema,
  evaluateComplianceRules,
} from "../engines/compliance/compliance-rule-engine";

export function registerComplianceRoutes(app: Express): void {
  app.post(
    "/api/compliance/evaluate",
    requireAuth,
    async (req: Request, res: Response) => {
      const parsed = ComplianceRuleInputSchema.safeParse(req.body);
      if (!parsed.success) {
        sendError(
          res,
          400,
          "VALIDATION_ERROR",
          "Invalid compliance input.",
          parsed.error.flatten(),
        );
        return;
      }

      const result = evaluateComplianceRules(parsed.data);
      sendOk(res, result, 200, { warnings: result.warnings });
    },
  );

  void runStartupTask("seed state compliance", async () => {
    await seedStateCompliance();
  });

  app.get("/api/compliance/states", async (req: Request, res: Response) => {
    try {
      const limit = Math.min(parseInt(String(req.query.limit ?? "60"), 10) || 60, 200);
      const offset = Math.max(parseInt(String(req.query.offset ?? "0"), 10) || 0, 0);

      const [states, [{ count }]] = await Promise.all([
        db.select().from(stateCompliance)
          .where(eq(stateCompliance.active, "true"))
          .orderBy(stateCompliance.stateName)
          .limit(limit)
          .offset(offset),
        db.select({ count: sql<number>`count(*)::int` }).from(stateCompliance)
          .where(eq(stateCompliance.active, "true")),
      ]);

      res.json({ data: states, total: count, limit, offset });
    } catch (error) {
      captureException(error, "route.Error fetching state compliance data");
      res.status(500).json({ error: "Failed to fetch state compliance data" });
    }
  });

  app.get("/api/compliance/states/:abbr", async (req: Request, res: Response) => {
    try {
      const abbr = req.params.abbr.toUpperCase();
      const [state] = await db.select().from(stateCompliance)
        .where(and(eq(stateCompliance.stateAbbr, abbr), eq(stateCompliance.active, "true")))
        .limit(1);
      
      if (!state) {
        return res.status(404).json({ error: "State not found" });
      }
      
      res.json({ data: state });
    } catch (error) {
      captureException(error, "route.Error fetching state data");
      res.status(500).json({ error: "Failed to fetch state data" });
    }
  });

  app.post("/api/agents/compliance/refresh", async (req: Request, res: Response) => {
    try {
      const userId = req.session?.userId || null;

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const user = await getUserById(userId);
      if (!user) {
        return res.status(401).json({ error: "Invalid user" });
      }

      const role = user.role as "admin" | "developer" | "user";
      if (!hasPermission(role, 'canManageContent')) {
        return res.status(403).json({ error: "Insufficient permissions. Admin or developer role required." });
      }

      const runAsync = req.query.async === "true";
      if (runAsync) {
        const job = await enqueueJob("analytics_processing", { source: "compliance_refresh", userId }, async () => {
          return runComplianceAgent();
        });
        return res.status(202).json({
          success: true,
          queued: true,
          jobId: job.id,
          message: "Compliance refresh queued",
        });
      }

      const result = await runComplianceAgent();

      res.json({
        success: true,
        message: `State compliance data refreshed. ${result.added} states updated.`,
        added: result.added,
        errors: result.errors,
      });
    } catch (error) {
      captureException(error, "route.Error running compliance agent");
      res.status(500).json({ error: "Failed to refresh state compliance data" });
    }
  });
}
