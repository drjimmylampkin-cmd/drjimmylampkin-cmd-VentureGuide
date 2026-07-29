import type { Express, Request, RequestHandler, Response } from "express";
import { z, ZodError } from "zod";
import { and, desc, eq, sql } from "drizzle-orm";
import {
  financingCalculationSchema,
  financingPathIdSchema,
  financingProfileSchema,
} from "@shared/financing";
import { fundingOptions, savedFundingOptions } from "@shared/schema";
import { getUserById } from "../auth";
import { db } from "../db";
import {
  buildFinancingApplicationPackage,
  fingerprintFinancingProfile,
  generateFinancingRecommendations,
} from "../engines/funding/funding-recommendation-engine";
import { calculateFinancingCost } from "../engines/funding/financing-calculator";
import { runFundingAgent, seedFundingOptions } from "../fundingAgent";
import { enqueueJob } from "../jobQueue";
import { captureException } from "../lib/observability";
import { hasPermission, isProRole } from "../roleConfig";
import {
  createFinancingAlert,
  deleteFinancingAlert,
  deleteSavedFinancingRecommendation,
  FinancingWorkspaceError,
  getFinancingWorkspace,
  saveFinancingProfile,
  saveFinancingRecommendation,
  saveRecommendationRun,
  updateFinancingAlert,
  updateSavedFinancingRecommendation,
} from "../services/financing-workspace.service";
import { runStartupTask } from "../startupTasks";

const recommendationRequestSchema = z.object({
  profile: financingProfileSchema.optional(),
});

const saveRecommendationSchema = z.object({
  pathId: financingPathIdSchema,
  notes: z.string().trim().max(2_000).nullable().optional(),
  status: z.enum(["saved", "preparing", "applied", "closed"]).optional(),
});

const updateSavedRecommendationSchema = z
  .object({
    notes: z.string().trim().max(2_000).nullable().optional(),
    status: z.enum(["saved", "preparing", "applied", "closed"]).optional(),
  })
  .refine((value) => value.notes !== undefined || value.status !== undefined, {
    message: "At least one field must be updated",
  });

const isoDateSchema = z
  .string()
  .datetime({ offset: true })
  .refine((value) => !Number.isNaN(Date.parse(value)), "Invalid date");

const createAlertSchema = z.object({
  savedRecommendationId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1).max(160),
  dueAt: isoDateSchema,
});

const updateAlertSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    dueAt: isoDateSchema.optional(),
    status: z.enum(["active", "completed", "dismissed"]).optional(),
  })
  .refine(
    (value) =>
      value.title !== undefined ||
      value.dueAt !== undefined ||
      value.status !== undefined,
    { message: "At least one field must be updated" },
  );

const applicationPackageSchema = z.object({
  selectedPaths: z.array(financingPathIdSchema).max(5).default([]),
  profile: financingProfileSchema.optional(),
});

function authenticatedUserId(req: Request, res: Response): string | null {
  const userId = req.session?.userId;
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return null;
  }
  return String(userId);
}

function handleFundingError(
  res: Response,
  error: unknown,
  context: string,
): void {
  if (error instanceof ZodError) {
    res.status(400).json({
      error: "Invalid financing request",
      details: error.flatten(),
    });
    return;
  }
  if (error instanceof FinancingWorkspaceError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }
  captureException(error, context);
  res.status(500).json({ error: "Unable to process the financing request" });
}

async function profileForRequest(
  userId: string,
  suppliedProfile?: z.infer<typeof financingProfileSchema>,
) {
  if (suppliedProfile) {
    await saveFinancingProfile(userId, suppliedProfile);
    return suppliedProfile;
  }
  const workspace = await getFinancingWorkspace(userId);
  if (!workspace.profile) {
    throw new FinancingWorkspaceError(
      "Complete the funding profile before requesting recommendations",
      400,
    );
  }
  return workspace.profile;
}

const fundingDirectoryHandler: RequestHandler = async (req, res) => {
  try {
    const userId = authenticatedUserId(req, res);
    if (!userId) return;

    // This route also has the global requireProAccess middleware. Keeping the
    // local check makes the directory safe if route registration is moved.
    const user = await getUserById(userId);
    if (!user) {
      res.status(401).json({ error: "Invalid user" });
      return;
    }
    if (!isProRole(String(user.role))) {
      res.status(403).json({
        error: "Pro subscription required to access the funding directory.",
      });
      return;
    }

    const limit = Math.max(
      1,
      Math.min(
        Number.parseInt(String(req.query.limit ?? "50"), 10) || 50,
        200,
      ),
    );
    const offset = Math.max(
      Number.parseInt(String(req.query.offset ?? "0"), 10) || 0,
      0,
    );
    const [options, countRows] = await Promise.all([
      db
        .select()
        .from(fundingOptions)
        .where(eq(fundingOptions.active, "true"))
        .orderBy(fundingOptions.category, fundingOptions.name)
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(fundingOptions)
        .where(eq(fundingOptions.active, "true")),
    ]);
    res.json({
      data: options,
      total: countRows[0]?.count ?? 0,
      limit,
      offset,
      disclosure:
        "Provider listings are separate from educational recommendations. Review affiliate or sponsored labels before following a listing.",
    });
  } catch (error) {
    handleFundingError(res, error, "route.fetchFundingDirectory");
  }
};

export function registerFundingRoutes(app: Express): void {
  void runStartupTask("seed funding options", async () => {
    await seedFundingOptions();
  });

  app.get("/api/funding", fundingDirectoryHandler);
  app.get("/api/funding/directory", fundingDirectoryHandler);

  app.post(
    "/api/agents/funding/refresh",
    async (req: Request, res: Response) => {
      try {
        const userId = authenticatedUserId(req, res);
        if (!userId) return;
        const user = await getUserById(userId);
        if (!user) {
          res.status(401).json({ error: "Invalid user" });
          return;
        }
        const role = user.role as "admin" | "developer" | "user";
        if (!hasPermission(role, "canManageContent")) {
          res.status(403).json({
            error:
              "Insufficient permissions. Admin or developer role required.",
          });
          return;
        }
        if (req.query.async === "true") {
          const job = await enqueueJob(
            "content_generation",
            { source: "funding_refresh", userId },
            () => runFundingAgent(),
          );
          res.status(202).json({
            success: true,
            queued: true,
            jobId: job.id,
            message: "Funding refresh queued",
          });
          return;
        }
        const result = await runFundingAgent();
        res.json({
          success: true,
          message: `Funding directory refreshed. ${result.added} curated options passed URL verification.`,
          added: result.added,
          errors: result.errors,
        });
      } catch (error) {
        handleFundingError(res, error, "route.refreshFundingDirectory");
      }
    },
  );

  app.get("/api/user/funding-profile", async (req, res) => {
    const userId = authenticatedUserId(req, res);
    if (!userId) return;
    try {
      const workspace = await getFinancingWorkspace(userId);
      res.json({ data: workspace.profile });
    } catch (error) {
      handleFundingError(res, error, "route.getFinancingProfile");
    }
  });

  app.put("/api/user/funding-profile", async (req, res) => {
    const userId = authenticatedUserId(req, res);
    if (!userId) return;
    try {
      const profile = financingProfileSchema.parse(req.body?.profile ?? req.body);
      const workspace = await saveFinancingProfile(userId, profile);
      res.json({ data: workspace.profile });
    } catch (error) {
      handleFundingError(res, error, "route.saveFinancingProfile");
    }
  });

  app.get("/api/funding/recommendations", async (req, res) => {
    const userId = authenticatedUserId(req, res);
    if (!userId) return;
    try {
      const workspace = await getFinancingWorkspace(userId);
      const latestRun = workspace.runs[0] ?? null;
      const profileChangedSinceRun =
        workspace.profile !== null && latestRun !== null
          ? fingerprintFinancingProfile(workspace.profile) !==
            latestRun.profileFingerprint
          : false;
      res.json({
        data: latestRun,
        historyCount: workspace.runs.length,
        profileChangedSinceRun,
      });
    } catch (error) {
      handleFundingError(res, error, "route.getFinancingRecommendations");
    }
  });

  app.post("/api/funding/recommendations", async (req, res) => {
    const userId = authenticatedUserId(req, res);
    if (!userId) return;
    try {
      const input = recommendationRequestSchema.parse(req.body ?? {});
      const profile = await profileForRequest(userId, input.profile);
      const bundle = generateFinancingRecommendations(profile);
      const run = await saveRecommendationRun(userId, bundle);
      res.status(201).json({ data: run });
    } catch (error) {
      handleFundingError(res, error, "route.generateFinancingRecommendations");
    }
  });

  app.post("/api/funding/re-evaluate", async (req, res) => {
    const userId = authenticatedUserId(req, res);
    if (!userId) return;
    try {
      const input = recommendationRequestSchema.parse(req.body ?? {});
      const profile = await profileForRequest(userId, input.profile);
      const bundle = generateFinancingRecommendations(profile);
      const run = await saveRecommendationRun(userId, bundle);
      res.status(201).json({
        data: run,
        message:
          "Recommendations were recalculated from the current funding profile.",
      });
    } catch (error) {
      handleFundingError(res, error, "route.reEvaluateFinancing");
    }
  });

  app.get("/api/funding/eligibility", async (req, res) => {
    const userId = authenticatedUserId(req, res);
    if (!userId) return;
    try {
      const profile = await profileForRequest(userId);
      const result = generateFinancingRecommendations(profile);
      res.json({
        data: {
          readiness: result.readiness,
          paths: result.recommendations.map((recommendation) => ({
            pathId: recommendation.pathId,
            name: recommendation.name,
            fitScore: recommendation.fitScore,
            eligibilityMet: recommendation.eligibilityMet,
            readinessGaps: recommendation.readinessGaps,
          })),
          excludedPaths: result.excludedPaths,
          scoreMeaning: "relative_match_not_approval_probability",
        },
      });
    } catch (error) {
      handleFundingError(res, error, "route.getFinancingEligibility");
    }
  });

  app.post("/api/funding/calculator", async (req, res) => {
    const userId = authenticatedUserId(req, res);
    if (!userId) return;
    try {
      const input = financingCalculationSchema.parse(req.body);
      res.json({ data: calculateFinancingCost(input) });
    } catch (error) {
      handleFundingError(res, error, "route.calculateFinancingCost");
    }
  });

  app.post("/api/funding/application-package", async (req, res) => {
    const userId = authenticatedUserId(req, res);
    if (!userId) return;
    try {
      const input = applicationPackageSchema.parse(req.body ?? {});
      const profile = await profileForRequest(userId, input.profile);
      res.status(201).json({
        data: buildFinancingApplicationPackage(
          profile,
          input.selectedPaths,
        ),
      });
    } catch (error) {
      handleFundingError(res, error, "route.buildFinancingApplicationPackage");
    }
  });

  app.get("/api/user/financing-recommendations", async (req, res) => {
    const userId = authenticatedUserId(req, res);
    if (!userId) return;
    try {
      const workspace = await getFinancingWorkspace(userId);
      res.json({ data: workspace.savedRecommendations });
    } catch (error) {
      handleFundingError(res, error, "route.listSavedFinancingRecommendations");
    }
  });

  app.post("/api/user/financing-recommendations", async (req, res) => {
    const userId = authenticatedUserId(req, res);
    if (!userId) return;
    try {
      const input = saveRecommendationSchema.parse(req.body);
      const workspace = await getFinancingWorkspace(userId);
      const recommendation = workspace.runs
        .flatMap((run) => run.bundle.recommendations)
        .find((item) => item.pathId === input.pathId);
      if (!recommendation) {
        throw new FinancingWorkspaceError(
          "Generate a current recommendation before saving this path",
          400,
        );
      }
      const saved = await saveFinancingRecommendation(
        userId,
        recommendation,
        { notes: input.notes, status: input.status },
      );
      res.status(201).json({ data: saved });
    } catch (error) {
      handleFundingError(res, error, "route.saveFinancingRecommendation");
    }
  });

  app.patch(
    "/api/user/financing-recommendations/:id",
    async (req, res) => {
      const userId = authenticatedUserId(req, res);
      if (!userId) return;
      try {
        const id = z.string().uuid().parse(req.params.id);
        const updates = updateSavedRecommendationSchema.parse(req.body);
        const saved = await updateSavedFinancingRecommendation(
          userId,
          id,
          updates,
        );
        res.json({ data: saved });
      } catch (error) {
        handleFundingError(res, error, "route.updateFinancingRecommendation");
      }
    },
  );

  app.delete(
    "/api/user/financing-recommendations/:id",
    async (req, res) => {
      const userId = authenticatedUserId(req, res);
      if (!userId) return;
      try {
        const id = z.string().uuid().parse(req.params.id);
        await deleteSavedFinancingRecommendation(userId, id);
        res.status(204).end();
      } catch (error) {
        handleFundingError(res, error, "route.deleteFinancingRecommendation");
      }
    },
  );

  app.get("/api/user/financing-alerts", async (req, res) => {
    const userId = authenticatedUserId(req, res);
    if (!userId) return;
    try {
      const workspace = await getFinancingWorkspace(userId);
      res.json({ data: workspace.alerts });
    } catch (error) {
      handleFundingError(res, error, "route.listFinancingAlerts");
    }
  });

  app.post("/api/user/financing-alerts", async (req, res) => {
    const userId = authenticatedUserId(req, res);
    if (!userId) return;
    try {
      const input = createAlertSchema.parse(req.body);
      const alert = await createFinancingAlert(userId, input);
      res.status(201).json({ data: alert });
    } catch (error) {
      handleFundingError(res, error, "route.createFinancingAlert");
    }
  });

  app.patch("/api/user/financing-alerts/:id", async (req, res) => {
    const userId = authenticatedUserId(req, res);
    if (!userId) return;
    try {
      const id = z.string().uuid().parse(req.params.id);
      const updates = updateAlertSchema.parse(req.body);
      const alert = await updateFinancingAlert(userId, id, updates);
      res.json({ data: alert });
    } catch (error) {
      handleFundingError(res, error, "route.updateFinancingAlert");
    }
  });

  app.delete("/api/user/financing-alerts/:id", async (req, res) => {
    const userId = authenticatedUserId(req, res);
    if (!userId) return;
    try {
      const id = z.string().uuid().parse(req.params.id);
      await deleteFinancingAlert(userId, id);
      res.status(204).end();
    } catch (error) {
      handleFundingError(res, error, "route.deleteFinancingAlert");
    }
  });

  // Legacy provider-bookmark surface. It remains separate from deterministic
  // path recommendations and never contributes to their fit scores.
  app.get("/api/user/saved-funding-options", async (req, res) => {
    const userId = authenticatedUserId(req, res);
    if (!userId) return;
    try {
      const data = await db
        .select()
        .from(savedFundingOptions)
        .where(eq(savedFundingOptions.userId, userId))
        .orderBy(desc(savedFundingOptions.createdAt));
      res.json({ data });
    } catch (error) {
      handleFundingError(res, error, "route.listSavedFundingOptions");
    }
  });

  app.post("/api/user/saved-funding-options", async (req, res) => {
    const userId = authenticatedUserId(req, res);
    if (!userId) return;
    try {
      const input = z
        .object({
          fundingOptionId: z.number().int().positive(),
          notes: z.string().trim().max(2_000).nullable().optional(),
        })
        .parse(req.body);
      const savedRows = await db
        .insert(savedFundingOptions)
        .values({
          userId,
          fundingOptionId: input.fundingOptionId,
          notes: input.notes ?? null,
        })
        .onConflictDoUpdate({
          target: [
            savedFundingOptions.userId,
            savedFundingOptions.fundingOptionId,
          ],
          set: { notes: input.notes ?? null, status: "saved" },
        })
        .returning();
      res.status(201).json({ data: savedRows[0] });
    } catch (error) {
      handleFundingError(res, error, "route.saveFundingOption");
    }
  });

  app.delete("/api/user/saved-funding-options/:id", async (req, res) => {
    const userId = authenticatedUserId(req, res);
    if (!userId) return;
    try {
      const id = z.coerce.number().int().positive().parse(req.params.id);
      const deletedRows = await db
        .delete(savedFundingOptions)
        .where(
          and(
            eq(savedFundingOptions.id, id),
            eq(savedFundingOptions.userId, userId),
          ),
        )
        .returning();
      if (!deletedRows[0]) {
        res.status(404).json({ error: "Saved option not found" });
        return;
      }
      res.status(204).end();
    } catch (error) {
      handleFundingError(res, error, "route.deleteFundingOption");
    }
  });
}
