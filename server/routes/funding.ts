import type { Express, Request, Response } from "express";
import { db } from "../db";
import { fundingOptions } from "@shared/schema";
import { eq, notInArray } from "drizzle-orm";
import { runFundingAgent, seedFundingOptions } from "../fundingAgent";
import { getUserById } from "../auth";
import { hasPermission } from "../roleConfig";
import { getSessionUserId } from "./auth";
import { stripeService } from "../stripeService";
import { runStartupTask } from "../startupTasks";
import { enqueueJob } from "../jobQueue";

const PRO_ONLY_CATEGORIES = ["minority", "international", "intl-alternative"];

async function checkProStatus(req: Request): Promise<boolean> {
  try {
    const userId = getSessionUserId(req);
    if (!userId) return false;
    const user = await getUserById(userId);
    if (!user) return false;
    const customer = await stripeService.getCustomerByEmail(user.email);
    if (!customer) return false;
    const subscription = await stripeService.getActiveSubscriptionByCustomer(customer.id as string);
    return !!subscription;
  } catch {
    return false;
  }
}

export function registerFundingRoutes(app: Express): void {
  void runStartupTask("seed funding options", async () => {
    await seedFundingOptions();
  });

  app.get("/api/funding", async (req: Request, res: Response) => {
    try {
      const isPro = await checkProStatus(req);
      let query = db.select().from(fundingOptions)
        .where(eq(fundingOptions.active, "true"))
        .orderBy(fundingOptions.category, fundingOptions.name);

      const options = await query;
      const filtered = isPro
        ? options
        : options.filter(o => !PRO_ONLY_CATEGORIES.includes(o.category));
      res.json({ data: filtered });
    } catch (error) {
      console.error("Error fetching funding options:", error);
      res.status(500).json({ error: "Failed to fetch funding options" });
    }
  });

  app.post("/api/agents/funding/refresh", async (req: Request, res: Response) => {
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
      if (!hasPermission(role, 'canManageContent')) {
        return res.status(403).json({ error: "Insufficient permissions. Admin or developer role required." });
      }

      const runAsync = req.query.async === "true";
      if (runAsync) {
        const job = enqueueJob("content_generation", { source: "funding_refresh", userId }, async () => {
          return runFundingAgent();
        });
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
      console.error("Error running funding agent:", error);
      res.status(500).json({ error: "Failed to refresh funding options" });
    }
  });
}
