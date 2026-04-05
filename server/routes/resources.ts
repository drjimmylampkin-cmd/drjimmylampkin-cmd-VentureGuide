import type { Express, Request, Response } from "express";
import { db } from "../db";
import { resources } from "@shared/schema";
import { eq } from "drizzle-orm";
import { runResourceAgent, seedResources } from "../resourceAgent";
import { getUserById } from "../auth";
import { hasPermission } from "../roleConfig";
import { agentRefreshLimiter } from "../routes";

export function registerResourceRoutes(app: Express): void {
  seedResources().catch(err => console.error("Error seeding resources:", err));

  app.get("/api/resources", async (_req: Request, res: Response) => {
    try {
      const allResources = await db.select().from(resources)
        .where(eq(resources.active, "true"))
        .orderBy(resources.type, resources.title);
      res.json({ data: allResources });
    } catch (error) {
      console.error("Error fetching resources:", error);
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

      const result = await runResourceAgent();

      res.json({
        success: true,
        message: `Resources refreshed. ${result.added} resources added.`,
        added: result.added,
        errors: result.errors,
      });
    } catch (error) {
      console.error("Error running resource agent:", error);
      res.status(500).json({ error: "Failed to refresh resources" });
    }
  });
}
