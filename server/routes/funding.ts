import type { Express, Request, Response } from "express";
import { db } from "../db";
import { fundingOptions } from "@shared/schema";
import { eq } from "drizzle-orm";
import { runFundingAgent, seedFundingOptions } from "../fundingAgent";
import { getUserById } from "../auth";
import { hasPermission } from "../roleConfig";
import { getSessionUserId } from "./auth";
import { agentRefreshLimiter } from "../routes";
import { structuredLog } from "../index";

export function registerFundingRoutes(app: Express): void {
  seedFundingOptions().catch(err =>
    structuredLog({ level: "error", source: "funding", message: "Error seeding funding options", error: String(err) })
  );

  app.get("/api/funding", async (_req: Request, res: Response) => {
    try {
      const options = await db.select().from(fundingOptions)
        .where(eq(fundingOptions.active, "true"))
        .orderBy(fundingOptions.category, fundingOptions.name);

      res.json({ data: options });
    } catch (error) {
      structuredLog({ level: "error", source: "funding", message: "Error fetching funding options", error: String(error) });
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

      // Return 202 immediately; run the agent out-of-band (H13)
      res.status(202).json({ success: true, message: "Funding agent refresh queued." });

      setImmediate(async () => {
        try {
          const result = await runFundingAgent();
          structuredLog({
            level: "info",
            source: "funding-agent",
            message: `Funding options refreshed. ${result.added} options added.`,
            added: result.added,
            errors: result.errors,
            triggeredBy: userId,
          });
        } catch (err) {
          structuredLog({ level: "error", source: "funding-agent", message: "Failed to refresh funding options", error: String(err) });
        }
      });
    } catch (error) {
      structuredLog({ level: "error", source: "funding", message: "Error running funding agent", error: String(error) });
      res.status(500).json({ error: "Failed to refresh funding options" });
    }
  });
}
