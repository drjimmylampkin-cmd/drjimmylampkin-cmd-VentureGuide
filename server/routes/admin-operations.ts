import type { Express, Request, Response } from "express";
import { pool } from "../db";
import {
  requireAdminOrDeveloper,
  requireOperationsAccess,
} from "../middleware/auth";
import {
  getQueueMetrics,
  listDeadLetterJobs,
  listWorkerHeartbeats,
  pruneTerminalJobs,
  replayJob,
  cancelJob,
} from "../services/job-operations.service";
import { listWorkflowCheckpoints } from "../services/workflow-checkpoint.service";
import {
  getOutboxMetrics,
  listOutboxEvents,
  replayOutboxEvent,
} from "../services/outbox.service";

function boundedInt(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? Math.max(min, Math.min(parsed, max)) : fallback;
}

export function registerAdminOperationsRoutes(app: Express): void {
  app.get(
    "/api/admin/operations/summary",
    requireOperationsAccess,
    async (_req: Request, res: Response) => {
      const [queue, outbox, workers] = await Promise.all([
        getQueueMetrics(),
        getOutboxMetrics(),
        listWorkerHeartbeats(),
      ]);
      const staleWorkers = workers.filter((worker) => {
        const row = worker as { fresh?: unknown };
        return row.fresh !== true;
      }).length;
      const healthy =
        queue.activeWorkers > 0 &&
        staleWorkers === 0 &&
        Number(outbox.failed ?? 0) === 0;
      res.status(healthy ? 200 : 503).json({
        ok: healthy,
        data: {
          queue,
          outbox,
          workers,
          staleWorkers,
        },
        meta: { timestamp: new Date().toISOString() },
      });
    },
  );

  app.get(
    "/api/admin/operations/workers",
    requireOperationsAccess,
    async (req: Request, res: Response) => {
      const maxAgeSeconds = boundedInt(req.query.maxAgeSeconds, 300, 30, 3600);
      res.json({
        ok: true,
        data: { items: await listWorkerHeartbeats(maxAgeSeconds) },
        meta: { maxAgeSeconds, timestamp: new Date().toISOString() },
      });
    },
  );

  app.get(
    "/api/admin/workflows/:workflowRunId/checkpoints",
    requireOperationsAccess,
    async (req: Request, res: Response) => {
      res.json({
        ok: true,
        data: {
          workflowRunId: req.params.workflowRunId,
          items: await listWorkflowCheckpoints(req.params.workflowRunId),
        },
      });
    },
  );

  app.get(
    "/api/admin/outbox",
    requireOperationsAccess,
    async (req: Request, res: Response) => {
      const status = typeof req.query.status === "string" ? req.query.status : undefined;
      const limit = boundedInt(req.query.limit, 100, 1, 500);
      res.json({
        ok: true,
        data: {
          items: await listOutboxEvents({ status, limit }),
          metrics: await getOutboxMetrics(),
        },
      });
    },
  );

  app.post(
    "/api/admin/outbox/:eventId/replay",
    requireAdminOrDeveloper,
    async (req: Request, res: Response) => {
      const replayed = await replayOutboxEvent(req.params.eventId);
      if (!replayed) {
        return res.status(409).json({
          ok: false,
          error: { code: "CONFLICT", message: "Only failed or cancelled outbox events can be replayed" },
        });
      }
      return res.json({ ok: true, data: { eventId: req.params.eventId, status: "pending" } });
    },
  );

  app.post(
    "/api/admin/jobs/:jobId/replay",
    requireAdminOrDeveloper,
    async (req: Request, res: Response) => {
      const job = await replayJob(req.params.jobId);
      if (!job) return res.status(409).json({ error: "Job cannot be replayed" });
      return res.json({ ok: true, data: { job } });
    },
  );

  app.post(
    "/api/admin/jobs/:jobId/cancel-request",
    requireAdminOrDeveloper,
    async (req: Request, res: Response) => {
      const job = await cancelJob(req.params.jobId);
      if (!job) return res.status(409).json({ error: "Job cannot be cancelled" });
      return res.status(job.status === "running" ? 202 : 200).json({ ok: true, data: { job } });
    },
  );

  app.post(
    "/api/admin/operations/retention/prune",
    requireAdminOrDeveloper,
    async (req: Request, res: Response) => {
      const retentionDays = boundedInt(req.body?.retentionDays, 90, 7, 3650);
      const prunedJobs = await pruneTerminalJobs(retentionDays);
      const outboxPruned = await pool.query(
        `
          DELETE FROM outbox_events
          WHERE status IN ('delivered', 'cancelled')
            AND updated_at < now() - ($1::int * interval '1 day')
        `,
        [retentionDays],
      );
      const authEventsPruned = await pool.query(
        `DELETE FROM auth_events WHERE created_at < now() - ($1::int * interval '1 day')`,
        [Math.max(retentionDays, 365)],
      );
      res.json({
        ok: true,
        data: {
          retentionDays,
          prunedJobs,
          prunedOutboxEvents: outboxPruned.rowCount ?? 0,
          prunedAuthEvents: authEventsPruned.rowCount ?? 0,
        },
      });
    },
  );

  app.get(
    "/api/admin/jobs/dead-letter/v2",
    requireOperationsAccess,
    async (req: Request, res: Response) => {
      const limit = boundedInt(req.query.limit, 100, 1, 500);
      res.json({ ok: true, data: { items: await listDeadLetterJobs(limit) } });
    },
  );
}
