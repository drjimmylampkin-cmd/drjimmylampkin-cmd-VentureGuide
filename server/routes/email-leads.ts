import { Express, Request, Response } from "express";
import { z } from "zod";
import { db } from "../db";
import { emailLeads, users } from "@shared/schema";
import { eq, desc, sql, and } from "drizzle-orm";
import { hasPermission } from "../roleConfig";
import { getSessionUserId } from "./auth";
import { emailLeadLimiter } from "../routes";
import { PAGINATION_CONFIG } from "../config/constants";
import { structuredLog } from "../index";

const emailLeadSchema = z.object({
  email: z.string().email("Invalid email address").toLowerCase(),
  source: z.string().min(1, "Source is required").max(100),
  context: z.record(z.string().max(500)).optional(),
});

export function registerEmailLeadRoutes(app: Express): void {
  app.post("/api/email-leads", emailLeadLimiter, async (req: Request, res: Response) => {
    try {
      const parsed = emailLeadSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
      }

      const { email, source, context } = parsed.data;

      // Deduplication: one capture per (email, source) per day (H2)
      const [existing] = await db.select({ id: emailLeads.id })
        .from(emailLeads)
        .where(and(
          eq(emailLeads.email, email),
          eq(emailLeads.source, source),
          sql`DATE(${emailLeads.createdAt}) = CURRENT_DATE`
        ))
        .limit(1);

      if (existing) {
        return res.status(200).json({ success: true, deduplicated: true });
      }

      const [lead] = await db.insert(emailLeads).values({
        email,
        source,
        context: context || null,
      }).returning();

      res.status(201).json({ success: true, id: lead.id });
    } catch (error) {
      structuredLog({ level: "error", source: "email-leads", message: "Error capturing email lead", error: String(error) });
      res.status(500).json({ error: "Failed to capture email" });
    }
  });

  app.get("/api/admin/email-leads", async (req: Request, res: Response) => {
    try {
      // Enforce session-based RBAC — reject insecure header-based auth
      const userId = getSessionUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const [sessionUser] = await db
        .select({ role: users.role })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      if (!sessionUser || !hasPermission(sessionUser.role as any, "canManageUsers")) {
        return res.status(403).json({ error: "Insufficient permissions" });
      }

      const source = req.query.source as string | undefined;
      // Validated pagination (H9)
      const limit = Math.max(PAGINATION_CONFIG.MIN_LIMIT, Math.min(parseInt(req.query.limit as string) || PAGINATION_CONFIG.DEFAULT_LIMIT, PAGINATION_CONFIG.MAX_LIMIT));
      const offset = Math.max(PAGINATION_CONFIG.MIN_OFFSET, Math.min(parseInt(req.query.offset as string) || 0, PAGINATION_CONFIG.MAX_OFFSET));

      const whereClause = source ? eq(emailLeads.source, source) : undefined;

      const leads = await db.select().from(emailLeads)
        .where(whereClause)
        .orderBy(desc(emailLeads.createdAt))
        .limit(limit)
        .offset(offset);

      const [countResult] = await db.select({ count: sql<number>`count(*)` })
        .from(emailLeads)
        .where(whereClause);

      res.json({ data: leads, total: Number(countResult.count) });
    } catch (error) {
      structuredLog({ level: "error", source: "email-leads", message: "Error fetching email leads", error: String(error) });
      res.status(500).json({ error: "Failed to fetch email leads" });
    }
  });
}
