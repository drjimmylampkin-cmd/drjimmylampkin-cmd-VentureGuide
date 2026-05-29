import type { Express, Request, Response } from "express";
import { and, desc, eq, gte, lte, type SQL } from "drizzle-orm";
import { db } from "../db";
import { actionRollups } from "@shared/schema";
import {
  rollupQuerySchema,
  type RollupQuery,
} from "@shared/action-contracts";
import { asyncHandler } from "../lib/async-handler";
import { sendOk } from "../lib/api-response";
import { validateQuery } from "../middleware/validate";
import { requireAdminOrDeveloper } from "../middleware/auth";
import {
  computeActionRollups,
  getBucketRange,
} from "../engines/actions/action-rollup-engine";

function safeDate(input: string | undefined): Date | undefined {
  if (!input) return undefined;
  const d = new Date(input);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export function registerAdminActionRollupRoutes(app: Express): void {
  app.get(
    "/api/admin/actions/rollups",
    requireAdminOrDeveloper,
    validateQuery(rollupQuerySchema),
    asyncHandler(async (req: Request, res: Response) => {
      const query = (req as Request & { validatedQuery?: RollupQuery })
        .validatedQuery!;

      const conditions: SQL[] = [
        eq(actionRollups.granularity, query.granularity),
      ];

      const from = safeDate(query.from);
      const to = safeDate(query.to);
      if (from) conditions.push(gte(actionRollups.bucketStart, from));
      if (to) conditions.push(lte(actionRollups.bucketEnd, to));
      if (query.actionType)
        conditions.push(eq(actionRollups.actionType, query.actionType));
      if (query.targetType)
        conditions.push(eq(actionRollups.targetType, query.targetType));
      if (query.targetId)
        conditions.push(eq(actionRollups.targetId, query.targetId));
      if (query.campaign)
        conditions.push(eq(actionRollups.campaign, query.campaign));
      if (query.placement)
        conditions.push(eq(actionRollups.placement, query.placement));

      const rows = await db
        .select()
        .from(actionRollups)
        .where(and(...conditions))
        .orderBy(desc(actionRollups.bucketStart))
        .limit(500);

      sendOk(res, { rows, count: rows.length });
    }),
  );

  app.post(
    "/api/admin/actions/rollups/recompute",
    requireAdminOrDeveloper,
    asyncHandler(async (_req: Request, res: Response) => {
      const hour = getBucketRange({ granularity: "hour" });
      const day = getBucketRange({ granularity: "day" });

      const result = {
        hour: await computeActionRollups({
          granularity: "hour",
          bucketStart: hour.bucketStart,
          bucketEnd: hour.bucketEnd,
        }),
        day: await computeActionRollups({
          granularity: "day",
          bucketStart: day.bucketStart,
          bucketEnd: day.bucketEnd,
        }),
      };

      sendOk(res, result);
    }),
  );
}
