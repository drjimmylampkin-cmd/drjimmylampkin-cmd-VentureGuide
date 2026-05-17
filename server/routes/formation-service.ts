/**
 * "File for Me" service intake API.
 *
 * The wizard surfaces a hand-off CTA at the address / state-selection
 * step. Submitting the form creates a `formation_service_requests` row
 * in status=intake and returns the id; the client then opens the
 * one-time Stripe checkout (POST /api/stripe/file-for-me-checkout) to
 * collect the $99 fee. The Stripe webhook flips the row to
 * status=assigned once the payment lands.
 *
 * Lists + admin updates are restricted via the existing role
 * middleware (the user can only see their own rows; admin/developer
 * can see all and change status / leave notes).
 */
import type { Express, Request, Response } from "express";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db";
import { formationServiceRequests } from "@shared/schema";
import { getSessionUserId } from "./auth";
import { getUserById } from "../auth";
import { hasPermission } from "../roleConfig";
import { captureException } from "../lib/observability";
import { eventBus } from "../lib/event-bus";

const intakeSchema = z.object({
  businessName: z.string().min(2).max(200),
  state: z.object({
    name: z.string().min(1),
    abbr: z.string().length(2),
  }),
  entityType: z.enum(["LLC", "C-Corp", "S-Corp"]),
  addressType: z.string().optional(),
  naicsCode: z.string().optional(),
  contactPhone: z.string().max(40).optional(),
  notes: z.string().max(2000).optional(),
  extra: z.record(z.string(), z.unknown()).optional(),
});

const updateSchema = z.object({
  status: z.enum([
    "intake",
    "assigned",
    "filing",
    "filed",
    "completed",
    "cancelled",
  ]),
  internalNotes: z.string().max(4000).optional(),
});

function requireUser(req: Request, res: Response): string | null {
  const userId = getSessionUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return null;
  }
  return userId;
}

async function isStaff(userId: string): Promise<boolean> {
  const user = await getUserById(userId);
  if (!user) return false;
  return hasPermission(user.role as "admin" | "developer" | "pro" | "user", "canViewAnalytics");
}

export function registerFormationServiceRoutes(app: Express): void {
  // ── Create an intake (does NOT charge — see /api/stripe/file-for-me-checkout) ──
  app.post("/api/formation-service", async (req: Request, res: Response) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    try {
      const parsed = intakeSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: "Invalid intake payload",
          issues: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        });
      }

      const [created] = await db
        .insert(formationServiceRequests)
        .values({
          userId,
          status: "intake",
          intakeData: parsed.data as unknown as Record<string, unknown>,
        })
        .returning();

      eventBus.emit("partner.clicked", {
        partnerId: -1,
        referrerPage: "file-for-me-intake",
      });

      return res.status(201).json({ data: created });
    } catch (err) {
      captureException(err, "formation-service.create");
      return res.status(500).json({ error: "Failed to submit intake" });
    }
  });

  // ── List own requests (or all, for staff) ──────────────────────────────
  app.get("/api/formation-service", async (req: Request, res: Response) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    try {
      const staff = await isStaff(userId);
      const rows = await db
        .select()
        .from(formationServiceRequests)
        .where(staff ? undefined : eq(formationServiceRequests.userId, userId))
        .orderBy(desc(formationServiceRequests.createdAt));
      return res.json({ data: rows });
    } catch (err) {
      captureException(err, "formation-service.list");
      return res.status(500).json({ error: "Failed to load requests" });
    }
  });

  // ── Get one by id ──────────────────────────────────────────────────────
  app.get("/api/formation-service/:id", async (req: Request, res: Response) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ error: "Invalid id" });
    }
    try {
      const staff = await isStaff(userId);
      const where = staff
        ? eq(formationServiceRequests.id, id)
        : and(
            eq(formationServiceRequests.id, id),
            eq(formationServiceRequests.userId, userId),
          );
      const [row] = await db
        .select()
        .from(formationServiceRequests)
        .where(where)
        .limit(1);
      if (!row) return res.status(404).json({ error: "Not found" });
      return res.json({ data: row });
    } catch (err) {
      captureException(err, "formation-service.get");
      return res.status(500).json({ error: "Failed to load request" });
    }
  });

  // ── Staff: update status / notes ───────────────────────────────────────
  app.patch("/api/formation-service/:id", async (req: Request, res: Response) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    if (!(await isStaff(userId))) {
      return res.status(403).json({ error: "Staff only" });
    }
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ error: "Invalid id" });
    }
    try {
      const parsed = updateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: "Invalid update",
          issues: parsed.error.issues,
        });
      }
      const now = new Date();
      const patch: Record<string, unknown> = {
        status: parsed.data.status,
        updatedAt: now,
      };
      if (parsed.data.internalNotes !== undefined) {
        patch.internalNotes = parsed.data.internalNotes;
      }
      if (parsed.data.status === "filed") patch.filedAt = now;
      if (parsed.data.status === "completed") patch.completedAt = now;
      const [row] = await db
        .update(formationServiceRequests)
        .set(patch)
        .where(eq(formationServiceRequests.id, id))
        .returning();
      if (!row) return res.status(404).json({ error: "Not found" });
      return res.json({ data: row });
    } catch (err) {
      captureException(err, "formation-service.update");
      return res.status(500).json({ error: "Failed to update request" });
    }
  });
}
