import { captureException, captureMessage } from "../lib/observability";
import type { Express, Request, Response } from "express";
import { db } from "../db";
import { resources } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import { runResourceAgent, seedResources } from "../resourceAgent";
import { getUserById } from "../auth";
import { hasPermission } from "../roleConfig";
import { runStartupTask } from "../startupTasks";
import { enqueueJob } from "../jobQueue";

export function registerResourceRoutes(app: Express): void {
  void runStartupTask("seed resources", async () => {
    await seedResources();
  });

  app.get("/api/resources", async (req: Request, res: Response) => {
    try {
      const limit = Math.min(parseInt(String(req.query.limit ?? "50"), 10) || 50, 200);
      const offset = Math.max(parseInt(String(req.query.offset ?? "0"), 10) || 0, 0);

      const [allResources, [{ count }]] = await Promise.all([
        db.select().from(resources)
          .where(eq(resources.active, "true"))
          .orderBy(resources.type, resources.title)
          .limit(limit)
          .offset(offset),
        db.select({ count: sql<number>`count(*)::int` }).from(resources)
          .where(eq(resources.active, "true")),
      ]);

      res.json({ data: allResources, total: count, limit, offset });
    } catch (error) {
      captureException(error, "route.Error fetching resources");
      res.status(500).json({ error: "Failed to fetch resources" });
    }
  });

  app.post("/api/agents/resources/refresh", async (req: Request, res: Response) => {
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
        const job = await enqueueJob("content_generation", { source: "resources_refresh", userId }, async () => {
          return runResourceAgent();
        });
        return res.status(202).json({
          success: true,
          queued: true,
          jobId: job.id,
          message: "Resource refresh queued",
        });
      }

      const result = await runResourceAgent();

      res.json({
        success: true,
        message: `Resources refreshed. ${result.added} resources added.`,
        added: result.added,
        errors: result.errors,
      });
    } catch (error) {
      captureException(error, "route.Error running resource agent");
      res.status(500).json({ error: "Failed to refresh resources" });
    }
  });
}
