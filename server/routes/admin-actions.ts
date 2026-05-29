import type { Express, Request, Response } from "express";
import { desc, sql } from "drizzle-orm";
import { db } from "../db";
import { actionEvents, outboundLinkEvents } from "@shared/schema";
import { asyncHandler } from "../lib/async-handler";
import { sendOk } from "../lib/api-response";
import { requireAdminOrDeveloper } from "../middleware/auth";

function clampLimit(raw: unknown, fallback: number, max: number): number {
  const n = Number(raw ?? fallback);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(Math.max(Math.floor(n), 1), max);
}

export function registerAdminActionRoutes(app: Express): void {
  app.get(
    "/api/admin/actions/recent",
    requireAdminOrDeveloper,
    asyncHandler(async (req: Request, res: Response) => {
      const limit = clampLimit(req.query.limit, 100, 500);
      const events = await db
        .select()
        .from(actionEvents)
        .orderBy(desc(actionEvents.createdAt))
        .limit(limit);
      sendOk(res, { events, count: events.length });
    }),
  );

  app.get(
    "/api/admin/actions/summary",
    requireAdminOrDeveloper,
    asyncHandler(async (_req: Request, res: Response) => {
      const byActionType = await db
        .select({
          actionType: actionEvents.actionType,
          count: sql<number>`count(*)::int`,
        })
        .from(actionEvents)
        .groupBy(actionEvents.actionType)
        .orderBy(sql`count(*) desc`);

      const byTargetType = await db
        .select({
          targetType: actionEvents.targetType,
          count: sql<number>`count(*)::int`,
        })
        .from(actionEvents)
        .groupBy(actionEvents.targetType)
        .orderBy(sql`count(*) desc`);

      sendOk(res, { byActionType, byTargetType });
    }),
  );

  app.get(
    "/api/admin/actions/outbound",
    requireAdminOrDeveloper,
    asyncHandler(async (req: Request, res: Response) => {
      const limit = clampLimit(req.query.limit, 100, 500);
      const events = await db
        .select()
        .from(outboundLinkEvents)
        .orderBy(desc(outboundLinkEvents.createdAt))
        .limit(limit);
      sendOk(res, { events, count: events.length });
    }),
  );

  app.get(
    "/api/admin/actions/outbound/summary",
    requireAdminOrDeveloper,
    asyncHandler(async (_req: Request, res: Response) => {
      const byHost = await db
        .select({
          host: outboundLinkEvents.destinationHost,
          count: sql<number>`count(*)::int`,
          blocked: sql<number>`sum(case when ${outboundLinkEvents.blocked} then 1 else 0 end)::int`,
        })
        .from(outboundLinkEvents)
        .groupBy(outboundLinkEvents.destinationHost)
        .orderBy(sql`count(*) desc`);
      sendOk(res, { byHost });
    }),
  );
}
