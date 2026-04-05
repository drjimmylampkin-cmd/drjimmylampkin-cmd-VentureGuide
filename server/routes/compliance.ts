import type { Express, Request, Response } from "express";
import { db } from "../db";
import { stateCompliance } from "@shared/schema";
import { eq, and } from "drizzle-orm";
import { runComplianceAgent, seedStateCompliance } from "../complianceAgent";
import { getUserById } from "../auth";
import { hasPermission } from "../roleConfig";
import { agentRefreshLimiter } from "../routes";
import { PAGINATION_CONFIG } from "../config/constants";
import { sql } from "drizzle-orm";

export function registerComplianceRoutes(app: Express): void {
  seedStateCompliance().catch(err => console.error("Error seeding state compliance:", err));

  app.get("/api/compliance/states", async (req: Request, res: Response) => {
    try {
      // Pagination (M13)
      const limit = Math.max(PAGINATION_CONFIG.MIN_LIMIT, Math.min(parseInt(req.query.limit as string) || 60, PAGINATION_CONFIG.MAX_LIMIT));
      const offset = Math.max(PAGINATION_CONFIG.MIN_OFFSET, parseInt(req.query.offset as string) || 0);

      const states = await db.select().from(stateCompliance)
        .where(eq(stateCompliance.active, "true"))
        .orderBy(stateCompliance.stateName)
        .limit(limit)
        .offset(offset);

      const [countResult] = await db.select({ count: sql<number>`count(*)` })
        .from(stateCompliance)
        .where(eq(stateCompliance.active, "true"));

      res.json({ data: states, total: Number(countResult.count) });
    } catch (error) {
      console.error("Error fetching state compliance data:", error);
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
      console.error("Error fetching state data:", error);
      res.status(500).json({ error: "Failed to fetch state data" });
    }
  });

  app.post("/api/agents/compliance/refresh", agentRefreshLimiter, async (req: Request, res: Response) => {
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

      const result = await runComplianceAgent();

      res.json({
        success: true,
        message: `State compliance data refreshed. ${result.added} states updated.`,
        added: result.added,
        errors: result.errors,
      });
    } catch (error) {
      console.error("Error running compliance agent:", error);
      res.status(500).json({ error: "Failed to refresh state compliance data" });
    }
  });
}
