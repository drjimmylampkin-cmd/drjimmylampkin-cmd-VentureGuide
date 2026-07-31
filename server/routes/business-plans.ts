import type { Express, Request, Response } from "express";
import { and, desc, eq, isNull, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db";
import { businessPlans } from "@shared/schema";
import { asyncHandler } from "../lib/async-handler";
import { sendError, sendOk } from "../lib/api-response";
import { requireAuth } from "../middleware/auth";
import {
  requireTenantContext,
  type TenantContext,
} from "../middleware/tenant-context";
import { captureException } from "../lib/observability";
import {
  countOrganizationBusinessPlans,
  evaluateLimit,
  getOrganizationEntitlements,
  organizationLimitViolationKind,
} from "../services/organization-entitlements.service";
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

function tenant(req: Request): TenantContext {
  if (!req.tenantContext) throw new Error("Tenant context was not resolved");
  return req.tenantContext;
}

function planScope(context: TenantContext, id?: number): SQL {
  const base: SQL =
    context.scope === "organization" && context.organizationId
      ? eq(businessPlans.organizationId, context.organizationId)
      : and(
          eq(businessPlans.userId, context.userId),
          isNull(businessPlans.organizationId),
        )!;
  return id === undefined ? base : and(eq(businessPlans.id, id), base)!;
}

export function registerBusinessPlanRoutes(app: Express): void {
  app.get(
    "/api/business-plans",
    requireAuth,
    requireTenantContext(),
    asyncHandler(async (req: Request, res: Response) => {
      const context = tenant(req);
      const rows = await db
        .select()
        .from(businessPlans)
        .where(planScope(context))
        .orderBy(desc(businessPlans.updatedAt))
        .limit(100);

      sendOk(res, {
        items: rows,
        workspace: {
          scope: context.scope,
          organizationId: context.organizationId,
          role: context.membershipRole,
        },
      });
    }),
  );

  app.get(
    "/api/business-plans/:id",
    requireAuth,
    requireTenantContext(),
    asyncHandler(async (req: Request, res: Response) => {
      const id = parseId(req.params.id);
      if (id === null) {
        sendError(res, 400, "BAD_REQUEST", "Invalid plan id.");
        return;
      }

      const [row] = await db
        .select()
        .from(businessPlans)
        .where(planScope(tenant(req), id))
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
    requireTenantContext({ write: true }),
    asyncHandler(async (req: Request, res: Response) => {
      const context = tenant(req);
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

      if (context.scope === "organization" && context.organizationId) {
        const entitlements = await getOrganizationEntitlements(
          context.organizationId,
        );
        const used = await countOrganizationBusinessPlans(
          context.organizationId,
        );
        const decision = evaluateLimit(used, entitlements.limits.businessPlans);
        if (!decision.allowed) {
          sendError(
            res,
            409,
            "CONFLICT",
            `The ${entitlements.plan} plan allows ${decision.limit} organization business plans.`,
            { limit: decision.limit, used: decision.used },
          );
          return;
        }
      }

      try {
        const [plan] = await db
          .insert(businessPlans)
          .values({
            userId: context.userId,
            organizationId: context.organizationId,
            title: parsed.data.title,
            industry: parsed.data.industry ?? null,
            stage: parsed.data.stage ?? "idea",
            planData: parsed.data.planData ?? {},
          })
          .returning();

        sendOk(res, { plan }, 201);
      } catch (error) {
        const violation = organizationLimitViolationKind(error);
        if (
          violation === "businessPlans" &&
          context.organizationId
        ) {
          const entitlements = await getOrganizationEntitlements(
            context.organizationId,
          );
          const used = await countOrganizationBusinessPlans(
            context.organizationId,
          );
          sendError(
            res,
            409,
            "CONFLICT",
            `The ${entitlements.plan} plan allows ${entitlements.limits.businessPlans} organization business plans.`,
            { limit: entitlements.limits.businessPlans, used },
          );
          return;
        }
        captureException(error, "route.business-plans.create", {
          organizationId: context.organizationId,
        });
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
    requireTenantContext({ write: true }),
    asyncHandler(async (req: Request, res: Response) => {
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
        .where(planScope(tenant(req), id))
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
    requireTenantContext({ write: true }),
    asyncHandler(async (req: Request, res: Response) => {
      const id = parseId(req.params.id);
      if (id === null) {
        sendError(res, 400, "BAD_REQUEST", "Invalid plan id.");
        return;
      }

      const deleted = await db
        .delete(businessPlans)
        .where(planScope(tenant(req), id))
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
    requireTenantContext({ write: true }),
    asyncHandler(async (req: Request, res: Response) => {
      const id = parseId(req.params.id);
      if (id === null) {
        sendError(res, 400, "BAD_REQUEST", "Invalid plan id.");
        return;
      }

      const [plan] = await db
        .select()
        .from(businessPlans)
        .where(planScope(tenant(req), id))
        .limit(1);

      if (!plan) {
        sendError(res, 404, "NOT_FOUND", "Business plan not found.");
        return;
      }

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
        .where(planScope(tenant(req), id))
        .returning();

      sendOk(res, { plan: updated, scoring: scored });
    }),
  );
}
