import type { Express, Request, Response } from "express";
import { count, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "../db";
import {
  conversations,
  emailLeads,
  formationLaunchPackages,
  handoffRequests,
  notificationEvents,
  partnerClicks,
  partnerImpressions,
  partners,
  savedDocuments,
  toolUsage,
  users,
  wizardProgress,
} from "@shared/schema";
import { getSessionUserId } from "./auth";
import { getUserById } from "../auth";
import { hasPermission } from "../roleConfig";
import { captureException } from "../lib/observability";
import { getMetricsSnapshot } from "../observability";
import { getJob, listJobs } from "../jobQueue";
import {
  getMfaStatus,
  mfaRequiredForRole,
} from "../services/mfa.service";
import {
  cancelJob,
  getQueueMetrics,
  listDeadLetterJobs,
  replayJob,
} from "../services/job-operations.service";

const JOB_METRICS_PATH = "/api/admin/jobs/metrics";
const JOB_DEAD_LETTER_PATH = "/api/admin/jobs/dead-letter";
const JOB_REPLAY_PATH = "/api/admin/jobs/:jobId/replay";
const JOB_CANCEL_PATH = "/api/admin/jobs/:jobId/cancel";

async function requireAdmin(req: Request, res: Response): Promise<boolean> {
  const userId = getSessionUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return false;
  }
  const user = await getUserById(userId);
  if (!user || !hasPermission(user.role as any, "canViewAnalytics")) {
    res.status(403).json({ error: "Insufficient permissions" });
    return false;
  }
  if (user.emailVerified !== "true") {
    res.status(403).json({
      error: "Email verification is required for privileged access",
      code: "EMAIL_VERIFICATION_REQUIRED",
    });
    return false;
  }
  const roleRequiresMfa = mfaRequiredForRole(user.role);
  const mfa = await getMfaStatus(user.id);
  if (
    (roleRequiresMfa && !mfa.enabled) ||
    (mfa.enabled && req.session.mfaVerified !== true)
  ) {
    res.status(403).json({
      error: "Multi-factor authentication is required for privileged access",
      code: "MFA_REQUIRED",
      enrollmentRequired: roleRequiresMfa && !mfa.enabled,
    });
    return false;
  }
  return true;
}

async function tableCount(table: any): Promise<number> {
  const [row] = await db.select({ value: count() }).from(table);
  return Number(row.value);
}

export function registerAdminRoutes(app: Express): void {
  app.get("/api/admin/metrics", async (req: Request, res: Response) => {
    if (!(await requireAdmin(req, res))) return;
    res.json(getMetricsSnapshot());
  });

  app.get("/api/admin/jobs", async (req: Request, res: Response) => {
    if (!(await requireAdmin(req, res))) return;
    res.json({ data: await listJobs(100), metrics: await getQueueMetrics() });
  });

  app.get(JOB_METRICS_PATH, async (req: Request, res: Response) => {
    if (!(await requireAdmin(req, res))) return;
    res.json({ data: await getQueueMetrics(), timestamp: new Date().toISOString() });
  });

  app.get(JOB_DEAD_LETTER_PATH, async (req: Request, res: Response) => {
    if (!(await requireAdmin(req, res))) return;
    const limit = Math.max(1, Math.min(Number(req.query.limit ?? 100), 500));
    res.json({ data: await listDeadLetterJobs(limit) });
  });

  app.get("/api/admin/jobs/:jobId", async (req: Request, res: Response) => {
    if (!(await requireAdmin(req, res))) return;
    const job = await getJob(req.params.jobId);
    if (!job) return res.status(404).json({ error: "Job not found" });
    res.json({ data: job });
  });

  const replayHandler = async (req: Request, res: Response) => {
    if (!(await requireAdmin(req, res))) return;
    const job = await replayJob(req.params.jobId);
    if (!job) {
      return res.status(409).json({
        error: "Only failed or cancelled jobs can be replayed",
      });
    }
    res.json({ data: job });
  };

  app.post("/api/admin/jobs/:jobId/retry", replayHandler);
  app.post(JOB_REPLAY_PATH, replayHandler);

  app.post(JOB_CANCEL_PATH, async (req: Request, res: Response) => {
    if (!(await requireAdmin(req, res))) return;
    const job = await cancelJob(req.params.jobId);
    if (!job) {
      return res.status(409).json({
        error: "Only queued or running jobs can be cancelled",
      });
    }
    res.json({ data: job });
  });

  app.get("/api/admin/analytics/overview", async (req: Request, res: Response) => {
    if (!(await requireAdmin(req, res))) return;
    try {
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const [
        userCount,
        leadCount,
        conversationCount,
        documentCount,
        launchPackageCount,
        handoffCount,
        partnerClickCount,
        activeWizardCount,
        proUsers,
        recentLeads,
      ] = await Promise.all([
        tableCount(users),
        tableCount(emailLeads),
        tableCount(conversations),
        tableCount(savedDocuments),
        tableCount(formationLaunchPackages),
        tableCount(handoffRequests),
        tableCount(partnerClicks),
        tableCount(wizardProgress),
        db.select({ value: count() }).from(users).where(sql`${users.role} in ('pro', 'admin', 'developer')`),
        db.select({ value: count() }).from(emailLeads).where(gte(emailLeads.createdAt, since)),
      ]);

      res.json({
        data: {
          users: userCount,
          leads: leadCount,
          conversations: conversationCount,
          documents: documentCount,
          launchPackages: launchPackageCount,
          handoffs: handoffCount,
          partnerClicks: partnerClickCount,
          activeWizards: activeWizardCount,
          proUsers: Number(proUsers[0]?.value ?? 0),
          leadsLast30Days: Number(recentLeads[0]?.value ?? 0),
        },
      });
    } catch (error) {
      captureException(error, "admin.analytics.overview");
      res.status(500).json({ error: "Failed to load analytics" });
    }
  });

  app.get("/api/admin/analytics/partners", async (req: Request, res: Response) => {
    if (!(await requireAdmin(req, res))) return;
    const rows = await db
      .select({
        id: partners.id,
        name: partners.name,
        category: partners.category,
        clicks: sql<number>`count(distinct ${partnerClicks.id})::int`,
        impressions: sql<number>`count(distinct ${partnerImpressions.id})::int`,
      })
      .from(partners)
      .leftJoin(partnerClicks, eq(partnerClicks.partnerId, partners.id))
      .leftJoin(partnerImpressions, eq(partnerImpressions.partnerId, partners.id))
      .groupBy(partners.id, partners.name, partners.category)
      .orderBy(desc(sql`count(distinct ${partnerClicks.id})`));
    res.json({ data: rows });
  });

  app.get("/api/admin/email-events", async (req: Request, res: Response) => {
    if (!(await requireAdmin(req, res))) return;
    const rows = await db
      .select()
      .from(notificationEvents)
      .orderBy(desc(notificationEvents.createdAt))
      .limit(100);
    res.json({ data: rows });
  });

  app.get("/api/admin/handoffs", async (req: Request, res: Response) => {
    if (!(await requireAdmin(req, res))) return;
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const whereClause = status ? eq(handoffRequests.status, status) : undefined;
    const rows = await db
      .select()
      .from(handoffRequests)
      .where(whereClause)
      .orderBy(desc(handoffRequests.createdAt))
      .limit(100);
    res.json({ data: rows });
  });

  app.put("/api/admin/handoffs/:id", async (req: Request, res: Response) => {
    if (!(await requireAdmin(req, res))) return;
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid handoff ID" });
    const status = typeof req.body?.status === "string" ? req.body.status : undefined;
    const internalNotes = typeof req.body?.internalNotes === "string" ? req.body.internalNotes : undefined;
    const [updated] = await db
      .update(handoffRequests)
      .set({
        ...(status ? { status } : {}),
        ...(internalNotes !== undefined ? { internalNotes } : {}),
        updatedAt: new Date(),
        ...(status === "resolved" ? { resolvedAt: new Date() } : {}),
      })
      .where(eq(handoffRequests.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: "Handoff not found" });
    res.json({ data: updated });
  });

  app.get("/api/admin/tool-usage", async (req: Request, res: Response) => {
    if (!(await requireAdmin(req, res))) return;
    const rows = await db.select().from(toolUsage).orderBy(desc(toolUsage.updatedAt)).limit(100);
    res.json({ data: rows });
  });
}
