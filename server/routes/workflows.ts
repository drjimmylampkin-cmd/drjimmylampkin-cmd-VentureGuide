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
import { resolveTenantContext } from "../middleware/tenant-context";
import { checkAiQuota } from "../services/ai/ai-quota.service";
import {
  countOrganizationMonthlyAiRuns,
  evaluateLimit,
  getOrganizationEntitlements,
} from "../services/organization-entitlements.service";
import { sendError } from "../lib/api-response";

export function registerWorkflowRoutes(app: Express): void {
  app.post(
    "/api/workflows/run",
    requireAuth,
    validateBody(workflowRunRequestSchema),
    asyncHandler(async (req: Request, res: Response) => {
      const parsed = workflowRunRequestSchema.parse(req.body);

      // Workflows drive model calls, so authentication alone is not a
      // sufficient gate: the per-user daily quota and the organization plan
      // limit both have to admit the run before any work is scheduled.
      const tenant = await resolveTenantContext(req);

      const userQuota = await checkAiQuota(tenant.userId);
      if (!userQuota.allowed) {
        return sendError(
          res,
          429,
          "RATE_LIMITED",
          userQuota.reason ?? "AI quota exceeded.",
        );
      }

      if (tenant.organizationId) {
        const entitlements = await getOrganizationEntitlements(
          tenant.organizationId,
        );
        const used = await countOrganizationMonthlyAiRuns(
          tenant.organizationId,
        );
        const decision = evaluateLimit(used, entitlements.limits.monthlyAiRuns);
        if (!decision.allowed) {
          return sendError(
            res,
            409,
            "CONFLICT",
            "Organization monthly AI run limit reached for the current plan.",
            { used: decision.used, limit: decision.limit, plan: entitlements.plan },
          );
        }
      }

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
