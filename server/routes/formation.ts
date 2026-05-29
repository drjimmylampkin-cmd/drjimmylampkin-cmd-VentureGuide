import type { Express, Request, Response } from "express";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../db";
import { formationLaunchPackages } from "@shared/schema";
import { asyncHandler } from "../lib/async-handler";
import { sendError, sendOk } from "../lib/api-response";
import { validateBody } from "../middleware/validate";
import { requireAuth } from "../middleware/auth";
import { getSessionUserId } from "./auth";
import {
  buildFormationPlan,
  formationInputSchema,
} from "../engines/formation/formation-engine";
import { captureException } from "../lib/observability";

export function registerFormationRoutes(app: Express): void {
  app.post(
    "/api/formation/plan",
    requireAuth,
    validateBody(formationInputSchema),
    asyncHandler(async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
        return;
      }

      const plan = buildFormationPlan(req.body);

      try {
        const [saved] = await db
          .insert(formationLaunchPackages)
          .values({
            userId,
            title: plan.title,
            stateAbbr: plan.stateAbbr,
            entityType: plan.entityType,
            businessName: plan.businessName,
            packageData: plan as unknown as Record<string, unknown>,
            content: JSON.stringify(plan, null, 2),
          })
          .returning();

        sendOk(res, { plan, savedPackage: saved }, 201);
      } catch (error) {
        captureException(error, "route.formation.plan.persist");
        sendError(
          res,
          500,
          "INTERNAL_ERROR",
          "Failed to persist formation plan.",
        );
      }
    }),
  );

  app.get(
    "/api/formation/packages",
    requireAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
        return;
      }

      const rows = await db
        .select()
        .from(formationLaunchPackages)
        .where(eq(formationLaunchPackages.userId, userId))
        .orderBy(desc(formationLaunchPackages.createdAt))
        .limit(50);

      sendOk(res, { items: rows });
    }),
  );

  app.get(
    "/api/formation/packages/:id",
    requireAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
        return;
      }

      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        sendError(res, 400, "BAD_REQUEST", "Invalid package id.");
        return;
      }

      const [row] = await db
        .select()
        .from(formationLaunchPackages)
        .where(
          and(
            eq(formationLaunchPackages.id, id),
            eq(formationLaunchPackages.userId, userId),
          ),
        )
        .limit(1);

      if (!row) {
        sendError(res, 404, "NOT_FOUND", "Formation package not found.");
        return;
      }

      sendOk(res, { package: row });
    }),
  );

  app.delete(
    "/api/formation/packages/:id",
    requireAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const userId = getSessionUserId(req);
      if (!userId) {
        sendError(res, 401, "UNAUTHORIZED", "Authentication required.");
        return;
      }

      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        sendError(res, 400, "BAD_REQUEST", "Invalid package id.");
        return;
      }

      const deleted = await db
        .delete(formationLaunchPackages)
        .where(
          and(
            eq(formationLaunchPackages.id, id),
            eq(formationLaunchPackages.userId, userId),
          ),
        )
        .returning({ id: formationLaunchPackages.id });

      if (deleted.length === 0) {
        sendError(res, 404, "NOT_FOUND", "Formation package not found.");
        return;
      }

      sendOk(res, { deletedId: deleted[0].id });
    }),
  );
}
