import { captureException, captureMessage } from "../lib/observability";
import type { Express, Request, Response } from "express";
import { db } from "../db";
import { fundingOptions, fundingProfiles, savedFundingOptions } from "@shared/schema";
import { and, eq, sql } from "drizzle-orm";
import { runFundingAgent, seedFundingOptions } from "../fundingAgent";
import { getUserById } from "../auth";
import { hasPermission, isProRole } from "../roleConfig";
import { runStartupTask } from "../startupTasks";
import { enqueueJob } from "../jobQueue";
import { scoreFundingEligibility } from "../engines/funding/funding-eligibility-engine";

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

  app.get("/api/user/funding-profile", async (req: Request, res: Response) => {
    const userId = req.session?.userId;
    if (!userId) return res.status(401).json({ error: "Authentication required" });
    const [profile] = await db.select().from(fundingProfiles)
      .where(eq(fundingProfiles.userId, String(userId)))
      .limit(1);
    res.json({ data: profile ?? null });
  });

  app.put("/api/user/funding-profile", async (req: Request, res: Response) => {
    const userId = req.session?.userId;
    if (!userId) return res.status(401).json({ error: "Authentication required" });
    const values = {
      userId: String(userId),
      businessStage: typeof req.body?.businessStage === "string" ? req.body.businessStage : null,
      monthlyRevenue: Number.isFinite(Number(req.body?.monthlyRevenue)) ? Number(req.body.monthlyRevenue) : null,
      creditScoreRange: typeof req.body?.creditScoreRange === "string" ? req.body.creditScoreRange : null,
      fundingNeed: Number.isFinite(Number(req.body?.fundingNeed)) ? Number(req.body.fundingNeed) : null,
      preferredCategories: Array.isArray(req.body?.preferredCategories) ? req.body.preferredCategories.map(String) : [],
      profileData: typeof req.body?.profileData === "object" && req.body.profileData ? req.body.profileData : {},
      updatedAt: new Date(),
    };
    const [existing] = await db.select().from(fundingProfiles)
      .where(eq(fundingProfiles.userId, String(userId)))
      .limit(1);
    const [profile] = existing
      ? await db.update(fundingProfiles).set(values).where(eq(fundingProfiles.userId, String(userId))).returning()
      : await db.insert(fundingProfiles).values(values).returning();
    res.json({ data: profile });
  });

  app.get("/api/funding/recommendations", async (req: Request, res: Response) => {
    const userId = req.session?.userId;
    if (!userId) return res.status(401).json({ error: "Authentication required" });
    const [profile] = await db.select().from(fundingProfiles)
      .where(eq(fundingProfiles.userId, String(userId)))
      .limit(1);
    const options = await db.select().from(fundingOptions)
      .where(eq(fundingOptions.active, "true"))
      .limit(50);
    const preferred = new Set(profile?.preferredCategories ?? []);
    const data = options
      .map((option) => {
        const score =
          (preferred.has(option.category) ? 40 : 0) +
          (profile?.fundingNeed && option.category.toLowerCase().includes("loan") ? 20 : 0) +
          (option.category.toLowerCase().includes("bank") ? 10 : 0);
        return {
          ...option,
          matchScore: Math.min(100, 50 + score),
          matchReasons: [
            preferred.has(option.category) ? "Matches your preferred funding category" : "Relevant to new businesses",
            option.category.toLowerCase().includes("bank") ? "Useful immediately after formation" : "Review eligibility before applying",
          ],
        };
      })
      .sort((a, b) => b.matchScore - a.matchScore);
    res.json({ data });
  });

  app.get("/api/funding/eligibility", async (req: Request, res: Response) => {
    const userId = req.session?.userId;
    if (!userId) return res.status(401).json({ error: "Authentication required" });

    const [profile] = await db
      .select()
      .from(fundingProfiles)
      .where(eq(fundingProfiles.userId, String(userId)))
      .limit(1);

    const options = await db
      .select()
      .from(fundingOptions)
      .where(eq(fundingOptions.active, "true"))
      .limit(100);

    const eligibilityProfile = {
      businessStage: profile?.businessStage ?? null,
      monthlyRevenue: profile?.monthlyRevenue ?? null,
      creditScoreRange: profile?.creditScoreRange ?? null,
      fundingNeed: profile?.fundingNeed ?? null,
      preferredCategories: profile?.preferredCategories ?? [],
    };

    const data = options
      .map((option) => {
        const scored = scoreFundingEligibility(eligibilityProfile, {
          id: option.id,
          name: option.name,
          category: option.category,
          description: option.description,
          features: option.features ?? [],
        });
        return { ...option, eligibility: scored };
      })
      .sort((a, b) => b.eligibility.score - a.eligibility.score);

    res.json({ data });
  });

  app.post("/api/user/saved-funding-options", async (req: Request, res: Response) => {
    const userId = req.session?.userId;
    if (!userId) return res.status(401).json({ error: "Authentication required" });
    const fundingOptionId = Number(req.body?.fundingOptionId);
    if (!Number.isInteger(fundingOptionId)) return res.status(400).json({ error: "fundingOptionId is required" });
    const [saved] = await db.insert(savedFundingOptions)
      .values({
        userId: String(userId),
        fundingOptionId,
        notes: typeof req.body?.notes === "string" ? req.body.notes : null,
      })
      .onConflictDoUpdate({
        target: [savedFundingOptions.userId, savedFundingOptions.fundingOptionId],
        set: {
          notes: typeof req.body?.notes === "string" ? req.body.notes : null,
          status: "saved",
        },
      })
      .returning();
    res.status(201).json({ data: saved });
  });

  app.delete("/api/user/saved-funding-options/:id", async (req: Request, res: Response) => {
    const userId = req.session?.userId;
    if (!userId) return res.status(401).json({ error: "Authentication required" });
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid saved option ID" });
    const [deleted] = await db.delete(savedFundingOptions)
      .where(and(eq(savedFundingOptions.id, id), eq(savedFundingOptions.userId, String(userId))))
      .returning();
    if (!deleted) return res.status(404).json({ error: "Saved option not found" });
    res.json({ success: true });
  });
}
