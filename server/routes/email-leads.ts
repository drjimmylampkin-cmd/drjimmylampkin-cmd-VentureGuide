import { Express, Request, Response } from "express";
import { z } from "zod";
import { db } from "../db";
import { emailLeads } from "@shared/schema";
import { eq, desc, sql } from "drizzle-orm";
import { hasPermission } from "../roleConfig";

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
      console.error("Error capturing email lead:", error);
      res.status(500).json({ error: "Failed to capture email" });
    }
  });

  app.get("/api/admin/email-leads", async (req: Request, res: Response) => {
    try {
      const userRole = req.headers['x-user-role'] as string;

      if (!userRole || !hasPermission(userRole as any, 'canManageUsers')) {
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

      res.json({ data: leads, total: Number(countResult.count) });
    } catch (error) {
      console.error("Error fetching email leads:", error);
      res.status(500).json({ error: "Failed to fetch email leads" });
    }
  });
}
