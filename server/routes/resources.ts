import type { Express, Request, Response } from "express";
import { db } from "../db";
import { resources } from "@shared/schema";
import { eq } from "drizzle-orm";
import { runResourceAgent, seedResources } from "../resourceAgent";
import { getUserById } from "../auth";
import { hasPermission } from "../roleConfig";
import { agentRefreshLimiter } from "../routes";
import { structuredLog } from "../index";

export function registerResourceRoutes(app: Express): void {
  seedResources().catch(err =>
    structuredLog({ level: "error", source: "resources", message: "Error seeding resources", error: String(err) })
  );

  app.get("/api/resources", async (_req: Request, res: Response) => {
    try {
      const allResources = await db.select().from(resources)
        .where(eq(resources.active, "true"))
        .orderBy(resources.type, resources.title);
      res.json({ data: allResources });
    } catch (error) {
      structuredLog({ level: "error", source: "resources", message: "Error fetching resources", error: String(error) });
      res.status(500).json({ error: "Failed to fetch resources" });
    }
  });

  app.post("/api/agents/resources/refresh", agentRefreshLimiter, async (req: Request, res: Response) => {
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

      // Return 202 immediately; run the agent out-of-band (H13)
      res.status(202).json({ success: true, message: "Resource agent refresh queued." });

      setImmediate(async () => {
        try {
          const result = await runResourceAgent();
          structuredLog({
            level: "info",
            source: "resource-agent",
            message: `Resources refreshed. ${result.added} resources added.`,
            added: result.added,
            errors: result.errors,
            triggeredBy: userId,
          });
        } catch (err) {
          structuredLog({ level: "error", source: "resource-agent", message: "Failed to refresh resources", error: String(err) });
        }
      });
    } catch (error) {
      structuredLog({ level: "error", source: "resources", message: "Error running resource agent", error: String(error) });
      res.status(500).json({ error: "Failed to refresh resources" });
    }
  });
}
