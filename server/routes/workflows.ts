import type { Express, Request, Response } from "express";
import { asyncHandler } from "../lib/async-handler";
import { sendOk } from "../lib/api-response";
import { validateBody } from "../middleware/validate";
import { requireAuth, requireAdminOrDeveloper } from "../middleware/auth";
import { workflowRunRequestSchema } from "../orchestration/workflow-types";
import { runWorkflowSync } from "../orchestration/workflow-engine";
import { enqueueDurableJob } from "../services/durable-job.service";
import {
  listMicroTasks,
} from "../orchestration/microtask-registry";
import { registerDefaultMicroTasks } from "../orchestration/register-microtasks";

export function registerWorkflowRoutes(app: Express): void {
  app.post(
    "/api/workflows/run",
    requireAuth,
    validateBody(workflowRunRequestSchema),
    asyncHandler(async (req: Request, res: Response) => {
      const parsed = workflowRunRequestSchema.parse(req.body);

      if (parsed.mode === "sync") {
        const result = await runWorkflowSync({
          workflow: parsed.workflow,
          input: parsed.input,
          shadowMl: parsed.shadowMl,
        });

        return sendOk(res, result);
      }

      const job = await enqueueDurableJob({
        type: `workflow.${parsed.workflow}`,
        payload: parsed,
        maxAttempts: 3,
      });

      return sendOk(
        res,
        {
          accepted: true,
          jobId: job.id,
          workflow: parsed.workflow,
          status: "queued",
        },
        202,
      );
    }),
  );

  app.get(
    "/api/admin/workflows/microtasks",
    requireAdminOrDeveloper,
    asyncHandler(async (_req: Request, res: Response) => {
      registerDefaultMicroTasks();

      return sendOk(res, {
        microtasks: listMicroTasks(),
      });
    }),
  );
}
