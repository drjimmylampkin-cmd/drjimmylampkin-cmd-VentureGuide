import type { Express, Request, Response } from "express";
import { desc } from "drizzle-orm";
import { db } from "../db";
import { aiRuns } from "@shared/schema";
import { getLLMStatus } from "../llm/llm-gateway";
import { listAgents } from "../agents/agent-registry";
import { sendOk } from "../lib/api-response";
import { asyncHandler } from "../lib/async-handler";
import { requireAdminOrDeveloper } from "../middleware/auth";

export function registerAdminAiRoutes(app: Express): void {
  app.get(
    "/api/admin/ai/status",
    requireAdminOrDeveloper,
    (_req: Request, res: Response) => {
      sendOk(res, {
        llm: getLLMStatus(),
        agents: listAgents(),
      });
    },
  );

  app.get(
    "/api/admin/ai/runs",
    requireAdminOrDeveloper,
    asyncHandler(async (req: Request, res: Response) => {
      const rawLimit = Number(req.query.limit ?? 100);
      const limit = Math.min(
        Math.max(Number.isFinite(rawLimit) ? rawLimit : 100, 1),
        500,
      );
      const runs = await db
        .select()
        .from(aiRuns)
        .orderBy(desc(aiRuns.createdAt))
        .limit(limit);
      sendOk(res, { runs, count: runs.length });
    }),
  );
}
