/**
 * Growth Engine routes
 *
 *   POST   /api/agents/growth/run               — Admin: manually trigger the growth engine
 *   GET    /api/admin/growth/signals             — Admin: list all open growth signals
 *   PATCH  /api/admin/growth/signals/:id/action  — Admin: mark a signal as actioned
 *   GET    /api/admin/activation/metrics         — Admin: activation funnel metrics
 *   POST   /api/activation/event                 — Authenticated: track a client-side activation event
 */
import type { Express, Request, Response } from "express";
import { db } from "../db";
import { growthSignals, activationEvents, users } from "@shared/schema";
import { eq, and, desc, count, sql } from "drizzle-orm";
import { z } from "zod";
import { getUserById } from "../auth";
import { getSessionUserId } from "./auth";
import { hasPermission } from "../roleConfig";
import { runGrowthEngine } from "../agents/growth";
import { trackActivation } from "../services/activation.service";
import { agentRefreshLimiter } from "../routes";
import { structuredLog } from "../index";
import { PAGINATION_CONFIG } from "../config/constants";

const trackEventSchema = z.object({
  event: z.string().min(1).max(100),
  metadata: z.record(z.unknown()).optional(),
});

export function registerGrowthRoutes(app: Express): void {
  // ── Manually trigger growth engine (admin only) ──────────────────────────────
  app.post("/api/agents/growth/run", agentRefreshLimiter, async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) return res.status(401).json({ error: "Authentication required" });

    const user = await getUserById(userId);
    if (!user || !hasPermission(user.role as any, "canManageContent")) {
      return res.status(403).json({ error: "Admin or developer role required" });
    }

    res.status(202).json({ success: true, message: "Growth engine run queued." });

    setImmediate(async () => {
      try {
        const result = await runGrowthEngine();
        structuredLog({ level: "info", source: "growth-agent", message: "Manual growth engine run complete", ...result, triggeredBy: userId });
      } catch (err) {
        structuredLog({ level: "error", source: "growth-agent", message: "Manual growth engine run failed", error: String(err) });
      }
    });
  });

  // ── List open growth signals (admin) ─────────────────────────────────────────
  app.get("/api/admin/growth/signals", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) return res.status(401).json({ error: "Authentication required" });

    const user = await getUserById(userId);
    if (!user || !hasPermission(user.role as any, "canManageContent")) {
      return res.status(403).json({ error: "Admin or developer role required" });
    }

    try {
      const limit = Math.min(parseInt(req.query.limit as string) || PAGINATION_CONFIG.DEFAULT_LIMIT, PAGINATION_CONFIG.MAX_LIMIT);
      const offset = Math.max(0, parseInt(req.query.offset as string) || 0);
      const signal = (req.query.signal as string) || undefined;

      const conditions = signal
        ? and(eq(growthSignals.actioned, false), eq(growthSignals.signal, signal))
        : eq(growthSignals.actioned, false);

      const signals = await db
        .select()
        .from(growthSignals)
        .where(conditions)
        .orderBy(desc(growthSignals.createdAt))
        .limit(limit)
        .offset(offset);

      const [{ total }] = await db
        .select({ total: count() })
        .from(growthSignals)
        .where(conditions);

      res.json({ data: signals, total: Number(total) });
    } catch (error) {
      structuredLog({ level: "error", source: "growth", message: "Error fetching growth signals", error: String(error) });
      res.status(500).json({ error: "Failed to fetch growth signals" });
    }
  });

  // ── Mark a signal as actioned ────────────────────────────────────────────────
  app.patch("/api/admin/growth/signals/:id/action", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) return res.status(401).json({ error: "Authentication required" });

    const user = await getUserById(userId);
    if (!user || !hasPermission(user.role as any, "canManageContent")) {
      return res.status(403).json({ error: "Admin or developer role required" });
    }

    try {
      const signalId = parseInt(req.params.id);
      if (isNaN(signalId)) return res.status(400).json({ error: "Invalid signal ID" });

      const [updated] = await db
        .update(growthSignals)
        .set({ actioned: true, actionedAt: sql`CURRENT_TIMESTAMP` })
        .where(eq(growthSignals.id, signalId))
        .returning();

      if (!updated) return res.status(404).json({ error: "Signal not found" });

      res.json({ data: updated });
    } catch (error) {
      structuredLog({ level: "error", source: "growth", message: "Error actioning growth signal", error: String(error) });
      res.status(500).json({ error: "Failed to action signal" });
    }
  });

  // ── Activation funnel metrics (admin) ────────────────────────────────────────
  app.get("/api/admin/activation/metrics", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) return res.status(401).json({ error: "Authentication required" });

    const user = await getUserById(userId);
    if (!user || !hasPermission(user.role as any, "canManageContent")) {
      return res.status(403).json({ error: "Admin or developer role required" });
    }

    try {
      // Funnel counts per event type
      const funnelCounts = await db
        .select({ event: activationEvents.event, total: count() })
        .from(activationEvents)
        .groupBy(activationEvents.event)
        .orderBy(desc(count()));

      // Total registered users
      const [{ total: totalUsers }] = await db.select({ total: count() }).from(users);

      // Users with first_value_at set (reached activation)
      const [{ total: activatedUsers }] = await db
        .select({ total: count() })
        .from(users)
        .where(sql`first_value_at IS NOT NULL`);

      // Upgraded users
      const [{ total: upgradedUsers }] = await db
        .select({ total: count() })
        .from(users)
        .where(sql`role IN ('pro', 'admin', 'developer') AND subscription_status = 'active'`);

      res.json({
        data: {
          totalUsers: Number(totalUsers),
          activatedUsers: Number(activatedUsers),
          upgradedUsers: Number(upgradedUsers),
          activationRate: totalUsers ? (Number(activatedUsers) / Number(totalUsers)) : 0,
          conversionRate: totalUsers ? (Number(upgradedUsers) / Number(totalUsers)) : 0,
          funnelCounts,
        },
      });
    } catch (error) {
      structuredLog({ level: "error", source: "growth", message: "Error fetching activation metrics", error: String(error) });
      res.status(500).json({ error: "Failed to fetch activation metrics" });
    }
  });

  // ── Client-side activation event tracking ────────────────────────────────────
  app.post("/api/activation/event", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) return res.status(401).json({ error: "Authentication required" });

    const parsed = trackEventSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid request", details: parsed.error.issues });

    await trackActivation(userId, parsed.data.event, parsed.data.metadata);
    res.json({ success: true });
  });
}
