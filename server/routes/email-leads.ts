import { captureException, captureMessage } from "../lib/observability";
import { Express, Request, Response } from "express";
import { z } from "zod";
import { db } from "../db";
import { emailLeads, users } from "@shared/schema";
import { eq, desc, sql } from "drizzle-orm";
import { hasPermission } from "../roleConfig";
import { getSessionUserId } from "./auth";

const emailLeadSchema = z.object({
  email: z.string().email("Invalid email address"),
  source: z.string().min(1, "Source is required"),
  context: z.record(z.unknown()).optional(),
});

export function registerEmailLeadRoutes(app: Express): void {
  app.post("/api/email-leads", async (req: Request, res: Response) => {
    try {
      const parsed = emailLeadSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
      }

      const { email, source, context } = parsed.data;

      const [lead] = await db.insert(emailLeads).values({
        email,
        source,
        context: context || null,
      }).returning();

      res.status(201).json({ success: true, id: lead.id });
    } catch (error) {
      captureException(error, "route.Error capturing email lead");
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
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
      const offset = parseInt(req.query.offset as string) || 0;

      const whereClause = source ? eq(emailLeads.source, source) : undefined;

      const leads = await db.select().from(emailLeads)
        .where(whereClause)
        .orderBy(desc(emailLeads.createdAt))
        .limit(limit)
        .offset(offset);

      const [countResult] = await db.select({ count: sql<number>`count(*)` })
        .from(emailLeads)
        .where(whereClause);

      res.json({ data: leads, leads, total: Number(countResult.count) });
    } catch (error) {
      captureException(error, "route.Error fetching email leads");
      res.status(500).json({ error: "Failed to fetch email leads" });
    }
  });
}
