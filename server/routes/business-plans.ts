import type { Express, Request, Response } from "express";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db";
import { businessPlans } from "@shared/schema";
import { asyncHandler } from "../lib/async-handler";
import { sendError, sendOk } from "../lib/api-response";
import { requireAuth } from "../middleware/auth";
import { getSessionUserId } from "./auth";
import { captureException } from "../lib/observability";
import {
  BusinessPlanScoreInputSchema,
  scoreBusinessPlan,
} from "../engines/business-plan/business-plan-score-engine";

const createPlanSchema = z.object({
  title: z.string().min(2),
  industry: z.string().optional(),
  stage: z.string().optional(),
  planData: z.record(z.unknown()).optional(),
});

const updatePlanSchema = z.object({
  title: z.string().min(2).optional(),
  industry: z.string().optional(),
  stage: z.string().optional(),
  planData: z.record(z.unknown()).optional(),
});

function parseId(value: string): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function registerBusinessPlanRoutes(app: Express): void {
  app.get(
    "/api/business-plans",
    requireAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
        return;
      }

      const rows = await db
        .select()
        .from(businessPlans)
        .where(eq(businessPlans.userId, userId))
        .orderBy(desc(businessPlans.updatedAt))
        .limit(100);

      sendOk(res, { items: rows });
    }),
  );

  app.get(
    "/api/business-plans/:id",
    requireAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
        return;
      }

      const id = parseId(req.params.id);
      if (id === null) {
        sendError(res, 400, "BAD_REQUEST", "Invalid plan id.");
        return;
      }

      const [row] = await db
        .select()
        .from(businessPlans)
        .where(and(eq(businessPlans.id, id), eq(businessPlans.userId, userId)))
        .limit(1);

      if (!row) {
        sendError(res, 404, "NOT_FOUND", "Business plan not found.");
        return;
      }

      sendOk(res, { plan: row });
    }),
  );

  app.post(
    "/api/business-plans",
    requireAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
        return;
      }

      const parsed = createPlanSchema.safeParse(req.body);
      if (!parsed.success) {
        sendError(
          res,
          400,
          "VALIDATION_ERROR",
          "Invalid business plan.",
          parsed.error.flatten(),
        );
        return;
      }

      try {
        const [plan] = await db
          .insert(businessPlans)
          .values({
            userId,
            title: parsed.data.title,
            industry: parsed.data.industry ?? null,
            stage: parsed.data.stage ?? "idea",
            planData: parsed.data.planData ?? {},
          })
          .returning();

        sendOk(res, { plan }, 201);
      } catch (error) {
        captureException(error, "route.business-plans.create");
        sendError(
          res,
          500,
          "INTERNAL_ERROR",
          "Failed to create business plan.",
        );
      }
    }),
  );

  app.put(
    "/api/business-plans/:id",
    requireAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
        return;
      }

      const id = parseId(req.params.id);
      if (id === null) {
        sendError(res, 400, "BAD_REQUEST", "Invalid plan id.");
        return;
      }

      const parsed = updatePlanSchema.safeParse(req.body);
      if (!parsed.success) {
        sendError(
          res,
          400,
          "VALIDATION_ERROR",
          "Invalid business plan update.",
          parsed.error.flatten(),
        );
        return;
      }

      const [updated] = await db
        .update(businessPlans)
        .set({
          ...(parsed.data.title !== undefined
            ? { title: parsed.data.title }
            : {}),
          ...(parsed.data.industry !== undefined
            ? { industry: parsed.data.industry }
            : {}),
          ...(parsed.data.stage !== undefined
            ? { stage: parsed.data.stage }
            : {}),
          ...(parsed.data.planData !== undefined
            ? { planData: parsed.data.planData }
            : {}),
          updatedAt: new Date(),
        })
        .where(and(eq(businessPlans.id, id), eq(businessPlans.userId, userId)))
        .returning();

      if (!updated) {
        sendError(res, 404, "NOT_FOUND", "Business plan not found.");
        return;
      }

      sendOk(res, { plan: updated });
    }),
  );

  app.delete(
    "/api/business-plans/:id",
    requireAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
        return;
      }

      const id = parseId(req.params.id);
      if (id === null) {
        sendError(res, 400, "BAD_REQUEST", "Invalid plan id.");
        return;
      }

      const deleted = await db
        .delete(businessPlans)
        .where(and(eq(businessPlans.id, id), eq(businessPlans.userId, userId)))
        .returning({ id: businessPlans.id });

      if (deleted.length === 0) {
        sendError(res, 404, "NOT_FOUND", "Business plan not found.");
        return;
      }

      sendOk(res, { deletedId: deleted[0].id });
    }),
  );

  app.post(
    "/api/business-plans/:id/score",
    requireAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
        return;
      }

      const id = parseId(req.params.id);
      if (id === null) {
        sendError(res, 400, "BAD_REQUEST", "Invalid plan id.");
        return;
      }

      const [plan] = await db
        .select()
        .from(businessPlans)
        .where(and(eq(businessPlans.id, id), eq(businessPlans.userId, userId)))
        .limit(1);

      if (!plan) {
        sendError(res, 404, "NOT_FOUND", "Business plan not found.");
        return;
      }

      // Score from the stored plan data, allowing request-body fields to
      // override on a per-call basis without first persisting them.
      const candidate = { ...(plan.planData ?? {}), ...(req.body ?? {}) };
      const parsed = BusinessPlanScoreInputSchema.safeParse(candidate);
      if (!parsed.success) {
        sendError(
          res,
          400,
          "VALIDATION_ERROR",
          "Plan is missing fields required to score it.",
          parsed.error.flatten(),
        );
        return;
      }

      const scored = scoreBusinessPlan(parsed.data);

      const [updated] = await db
        .update(businessPlans)
        .set({
          score: scored.score,
          scoreBreakdown: scored.breakdown,
          updatedAt: new Date(),
        })
        .where(and(eq(businessPlans.id, id), eq(businessPlans.userId, userId)))
        .returning();

      sendOk(res, { plan: updated, scoring: scored });
    }),
  );
}
