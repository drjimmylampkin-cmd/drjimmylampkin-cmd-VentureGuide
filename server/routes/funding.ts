import { captureException, captureMessage } from "../lib/observability";
import type { Express, Request, Response } from "express";
import { db } from "../db";
import { fundingOptions } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import { runFundingAgent, seedFundingOptions } from "../fundingAgent";
import { getUserById } from "../auth";
import { hasPermission, isProRole } from "../roleConfig";
import { runStartupTask } from "../startupTasks";
import { enqueueJob } from "../jobQueue";

export function registerFundingRoutes(app: Express): void {
  void runStartupTask("seed funding options", async () => {
    await seedFundingOptions();
  });

  app.get("/api/funding", async (req: Request, res: Response) => {
    try {
      const userId = req.session?.userId || null;
      if (!userId) {
        return res.status(401).json({ error: "Authentication required. Funding directory is a Pro feature." });
      }
      const user = await getUserById(userId.toString());
      if (!user) {
        return res.status(401).json({ error: "Invalid user" });
      }
      const role = user.role as string;
      if (!isProRole(role)) {
        return res.status(403).json({ error: "Pro subscription required to access the funding directory." });
      }

      const limit = Math.min(parseInt(String(req.query.limit ?? "50"), 10) || 50, 200);
      const offset = Math.max(parseInt(String(req.query.offset ?? "0"), 10) || 0, 0);

      const [options, [{ count }]] = await Promise.all([
        db.select().from(fundingOptions)
          .where(eq(fundingOptions.active, "true"))
          .orderBy(fundingOptions.category, fundingOptions.name)
          .limit(limit)
          .offset(offset),
        db.select({ count: sql<number>`count(*)::int` }).from(fundingOptions)
          .where(eq(fundingOptions.active, "true")),
      ]);

      res.json({ data: options, total: count, limit, offset });
    } catch (error) {
      captureException(error, "route.Error fetching funding options");
      res.status(500).json({ error: "Failed to fetch funding options" });
    }
  });

  app.post(
    "/api/agents/funding/refresh",
    async (req: Request, res: Response) => {
      try {
        const userId = req.session?.userId || null;

        if (!userId) {
          return res.status(401).json({ error: "Authentication required" });
        }

        const user = await getUserById(userId.toString());
        if (!user) {
          return res.status(401).json({ error: "Invalid user" });
        }

        const role = user.role as "admin" | "developer" | "user";
        if (!hasPermission(role, "canManageContent")) {
          return res
            .status(403)
            .json({
              error:
                "Insufficient permissions. Admin or developer role required.",
            });
        }

        const runAsync = req.query.async === "true";
        if (runAsync) {
          const job = await enqueueJob(
            "content_generation",
            { source: "funding_refresh", userId },
            async () => {
              return runFundingAgent();
            },
          );
          return res.status(202).json({
            success: true,
            queued: true,
            jobId: job.id,
            message: "Funding refresh queued",
          });
        }

        const result = await runFundingAgent();

        res.json({
          success: true,
          message: `Funding options refreshed. ${result.added} options added.`,
          added: result.added,
          errors: result.errors,
        });
      } catch (error) {
        captureException(error, "route.Error running funding agent");
        res.status(500).json({ error: "Failed to refresh funding options" });
      }
    },
  );
}
