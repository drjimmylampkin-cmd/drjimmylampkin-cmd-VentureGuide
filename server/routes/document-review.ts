/**
 * Attorney review queue for AI-generated documents.
 *
 * Liability mitigation for the "AI documents without attorney review"
 * gap. Every generated document gets a CTA to request review; clicking
 * it creates a row in `document_review_requests` and (optionally) opens
 * a Stripe checkout for expedited review.
 *
 * Status lifecycle: pending → in_review → approved | changes_requested.
 * Staff (admin/developer) can list all rows; users see their own.
 */
import type { Express, Request, Response } from "express";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db";
import { documentReviewRequests } from "@shared/schema";
import { getSessionUserId } from "./auth";
import { getUserById } from "../auth";
import { hasPermission } from "../roleConfig";
import { captureException } from "../lib/observability";

const requestSchema = z.object({
  templateSlug: z.string().min(1).max(120),
  documentTitle: z.string().min(1).max(300),
  documentContent: z.string().min(1).max(200_000),
  expedited: z.boolean().optional(),
});

const updateSchema = z.object({
  status: z.enum(["pending", "in_review", "approved", "changes_requested", "cancelled"]),
  reviewerNotes: z.string().max(8000).optional(),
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
  return hasPermission(
    user.role as "admin" | "developer" | "pro" | "user",
    "canViewAnalytics",
  );
}

export function registerDocumentReviewRoutes(app: Express): void {
  app.post("/api/document-reviews", async (req: Request, res: Response) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    try {
      const parsed = requestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: "Invalid review request",
          issues: parsed.error.issues,
        });
      }
      const [row] = await db
        .insert(documentReviewRequests)
        .values({
          userId,
          templateSlug: parsed.data.templateSlug,
          documentTitle: parsed.data.documentTitle,
          documentContent: parsed.data.documentContent,
          expedited: parsed.data.expedited ?? false,
        })
        .returning();
      return res.status(201).json({ data: row });
    } catch (err) {
      captureException(err, "document-review.create");
      return res.status(500).json({ error: "Failed to submit review request" });
    }
  });

  app.get("/api/document-reviews", async (req: Request, res: Response) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    try {
      const staff = await isStaff(userId);
      const rows = await db
        .select()
        .from(documentReviewRequests)
        .where(staff ? undefined : eq(documentReviewRequests.userId, userId))
        .orderBy(desc(documentReviewRequests.requestedAt));
      return res.json({ data: rows });
    } catch (err) {
      captureException(err, "document-review.list");
      return res.status(500).json({ error: "Failed to load reviews" });
    }
  });

  app.patch("/api/document-reviews/:id", async (req: Request, res: Response) => {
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
        reviewerId: userId,
      };
      if (parsed.data.reviewerNotes !== undefined) {
        patch.reviewerNotes = parsed.data.reviewerNotes;
      }
      if (
        parsed.data.status === "approved" ||
        parsed.data.status === "changes_requested" ||
        parsed.data.status === "cancelled"
      ) {
        patch.completedAt = now;
      }
      const [row] = await db
        .update(documentReviewRequests)
        .set(patch)
        .where(and(eq(documentReviewRequests.id, id)))
        .returning();
      if (!row) return res.status(404).json({ error: "Not found" });
      return res.json({ data: row });
    } catch (err) {
      captureException(err, "document-review.update");
      return res.status(500).json({ error: "Failed to update review" });
    }
  });
}
