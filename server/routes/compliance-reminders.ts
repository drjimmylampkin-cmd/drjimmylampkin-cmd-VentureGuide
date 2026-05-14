import type { Express, Request, Response } from "express";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db";
import { complianceReminders, users } from "@shared/schema";
import { getSessionUserId } from "./auth";
import { captureException } from "../lib/observability";
import { deliverEmail } from "../services/email-delivery";

const reminderSchema = z.object({
  title: z.string().min(1).max(200),
  stateAbbr: z.string().max(2).optional(),
  requirementType: z.string().min(1).max(100),
  dueDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  reminderDaysBefore: z.number().int().min(0).max(365).optional(),
  channel: z.enum(["email", "push", "dashboard"]).optional(),
  notes: z.string().max(2000).optional(),
});

function requireUser(req: Request, res: Response): string | null {
  const userId = getSessionUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return null;
  }
  return userId;
}

export function registerComplianceReminderRoutes(app: Express): void {
  app.get("/api/user/compliance-reminders", async (req: Request, res: Response) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const rows = await db
      .select()
      .from(complianceReminders)
      .where(eq(complianceReminders.userId, userId))
      .orderBy(complianceReminders.dueDate);
    res.json({ data: rows });
  });

  app.post("/api/user/compliance-reminders", async (req: Request, res: Response) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    try {
      const parsed = reminderSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
      }
      const [created] = await db
        .insert(complianceReminders)
        .values({
          userId,
          title: parsed.data.title,
          stateAbbr: parsed.data.stateAbbr?.toUpperCase() ?? null,
          requirementType: parsed.data.requirementType,
          dueDate: new Date(parsed.data.dueDate),
          reminderDaysBefore: parsed.data.reminderDaysBefore ?? 30,
          channel: parsed.data.channel ?? "email",
          notes: parsed.data.notes ?? null,
        })
        .returning();
      res.status(201).json({ data: created });
    } catch (error) {
      captureException(error, "compliance-reminders.create");
      res.status(500).json({ error: "Failed to create reminder" });
    }
  });

  app.put("/api/user/compliance-reminders/:id", async (req: Request, res: Response) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid reminder ID" });
    const parsed = reminderSchema.partial().extend({ status: z.string().optional() }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
    }
    const [updated] = await db
      .update(complianceReminders)
      .set({
        ...(parsed.data.title ? { title: parsed.data.title } : {}),
        ...(parsed.data.stateAbbr ? { stateAbbr: parsed.data.stateAbbr.toUpperCase() } : {}),
        ...(parsed.data.requirementType ? { requirementType: parsed.data.requirementType } : {}),
        ...(parsed.data.dueDate ? { dueDate: new Date(parsed.data.dueDate) } : {}),
        ...(parsed.data.reminderDaysBefore !== undefined ? { reminderDaysBefore: parsed.data.reminderDaysBefore } : {}),
        ...(parsed.data.channel ? { channel: parsed.data.channel } : {}),
        ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(complianceReminders.id, id), eq(complianceReminders.userId, userId)))
      .returning();
    if (!updated) return res.status(404).json({ error: "Reminder not found" });
    res.json({ data: updated });
  });

  app.delete("/api/user/compliance-reminders/:id", async (req: Request, res: Response) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid reminder ID" });
    const [deleted] = await db
      .delete(complianceReminders)
      .where(and(eq(complianceReminders.id, id), eq(complianceReminders.userId, userId)))
      .returning();
    if (!deleted) return res.status(404).json({ error: "Reminder not found" });
    res.json({ success: true });
  });

  app.get("/api/user/compliance-reminders.ics", async (req: Request, res: Response) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const rows = await db
      .select()
      .from(complianceReminders)
      .where(eq(complianceReminders.userId, userId));
    const body = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//VentureGuide//Compliance//EN",
      ...rows.flatMap((row) => [
        "BEGIN:VEVENT",
        `UID:ventureguide-compliance-${row.id}`,
        `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
        `DTSTART;VALUE=DATE:${row.dueDate.toISOString().slice(0, 10).replace(/-/g, "")}`,
        `SUMMARY:${row.title.replace(/\n/g, " ")}`,
        `DESCRIPTION:${(row.notes ?? row.requirementType).replace(/\n/g, " ")}`,
        "END:VEVENT",
      ]),
      "END:VCALENDAR",
    ].join("\r\n");
    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=ventureguide-compliance.ics");
    res.send(body);
  });

  app.post("/api/user/compliance-reminders/send-due", async (req: Request, res: Response) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return res.status(404).json({ error: "User not found" });
    const dueRows = await db
      .select()
      .from(complianceReminders)
      .where(
        and(
          eq(complianceReminders.userId, userId),
          eq(complianceReminders.status, "active"),
          sql`${complianceReminders.dueDate} <= now() + (${complianceReminders.reminderDaysBefore} || ' days')::interval`,
        ),
      );
    for (const reminder of dueRows) {
      await deliverEmail({
        userId,
        email: user.email,
        type: "compliance_reminder",
        subject: `Compliance reminder: ${reminder.title}`,
        text: `${reminder.title} is due on ${reminder.dueDate.toDateString()}.`,
        metadata: { reminderId: reminder.id },
      });
    }
    res.json({ success: true, sent: dueRows.length });
  });
}
