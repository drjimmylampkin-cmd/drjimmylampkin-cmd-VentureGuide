import type { Express, Request, Response } from "express";
import { db } from "../db";
import { fundingOptions } from "@shared/schema";
import { eq } from "drizzle-orm";
import { runFundingAgent, seedFundingOptions } from "../fundingAgent";
import { getUserById } from "../auth";
import { hasPermission } from "../roleConfig";
import { getSessionUserId } from "./auth";
import { agentRefreshLimiter } from "../routes";
import { AI_CONFIG } from "../config/constants";

export function registerFundingRoutes(app: Express): void {
  seedFundingOptions().catch(err => console.error("Error seeding funding options:", err));

  app.get("/api/funding", async (_req: Request, res: Response) => {
    try {
      const options = await db.select().from(fundingOptions)
        .where(eq(fundingOptions.active, "true"))
        .orderBy(fundingOptions.category, fundingOptions.name);

      res.json({ data: options });
    } catch (error) {
      console.error("Error fetching funding options:", error);
      res.status(500).json({ error: "Failed to fetch funding options" });
    }
  });

  app.post("/api/agents/funding/refresh", agentRefreshLimiter, async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);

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

      // Run agent with a timeout (H13)
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), AI_CONFIG.TIMEOUT_MS * 10); // 5 min max for full refresh
      let result: { added: number; errors: string[] };
      try {
        result = await runFundingAgent();
      } finally {
        clearTimeout(timer);
      }

      res.json({
        success: true,
        message: `Funding options refreshed. ${result.added} options added.`,
        added: result.added,
        errors: result.errors,
      });
    } catch (error) {
      console.error("Error running funding agent:", error);
      res.status(500).json({ error: "Failed to refresh funding options" });
    }
  });
}
