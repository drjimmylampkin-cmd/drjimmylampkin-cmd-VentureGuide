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
import { structuredLog } from "../index";

export function registerComplianceRoutes(app: Express): void {
  seedStateCompliance().catch(err =>
    structuredLog({ level: "error", source: "compliance", message: "Error seeding state compliance", error: String(err) })
  );

  app.get("/api/compliance/states", async (req: Request, res: Response) => {
    try {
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
      structuredLog({ level: "error", source: "compliance", message: "Error fetching state compliance data", error: String(error) });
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
      structuredLog({ level: "error", source: "compliance", message: "Error fetching state data", error: String(error) });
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

      // Return 202 immediately; run the agent out-of-band (H13)
      res.status(202).json({ success: true, message: "Compliance agent refresh queued." });

      setImmediate(async () => {
        try {
          const result = await runComplianceAgent();
          structuredLog({
            level: "info",
            source: "compliance-agent",
            message: `State compliance data refreshed. ${result.added} states updated.`,
            added: result.added,
            errors: result.errors,
            triggeredBy: userId,
          });
        } catch (err) {
          structuredLog({ level: "error", source: "compliance-agent", message: "Failed to refresh state compliance data", error: String(err) });
        }
      });
    } catch (error) {
      structuredLog({ level: "error", source: "compliance", message: "Error running compliance agent", error: String(error) });
      res.status(500).json({ error: "Failed to refresh state compliance data" });
    }
  });
}
