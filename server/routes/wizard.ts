import type { Express, Request, Response } from "express";
import { z } from "zod";
import { db } from "../db";
import { wizardProgress, savedDocuments } from "@shared/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import { getSessionUserId } from "./auth";
import { structuredLog } from "../index";
import { trackActivation } from "../services/activation.service";

// Zod schema for the wizard JSONB data field (M3)
const wizardDataSchema = z.record(z.unknown()).optional();

const wizardProgressSchema = z.object({
  currentStep: z.number().int().min(1).max(10),
  data: wizardDataSchema,
  completed: z.boolean().optional(),
});

export function registerWizardRoutes(app: Express): void {
  app.get("/api/wizard/progress", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const [progress] = await db.select().from(wizardProgress)
        .where(eq(wizardProgress.userId, userId))
        .limit(1);

      res.json({ data: progress || null });
    } catch (error) {
      structuredLog({ level: "error", source: "wizard", message: "Error fetching wizard progress", error: String(error) });
      res.status(500).json({ error: "Failed to fetch wizard progress" });
    }
  });

  app.put("/api/wizard/progress", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const parsed = wizardProgressSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
      }

      const { currentStep, data: wizardData, completed } = parsed.data;

      const [existing] = await db.select().from(wizardProgress)
        .where(eq(wizardProgress.userId, userId))
        .limit(1);

      if (existing) {
        const [updated] = await db.update(wizardProgress)
          .set({
            currentStep,
            data: wizardData ?? existing.data,
            completed: completed ?? existing.completed,
            updatedAt: sql`CURRENT_TIMESTAMP`,
          })
          .where(eq(wizardProgress.userId, userId))
          .returning();
        res.json({ data: updated });
        // Track wizard completion when newly completed
        if (completed === true && !existing.completed) {
          trackActivation(userId, "wizard_completed", { step: currentStep }).catch(() => {});
        }
      } else {
        const [created] = await db.insert(wizardProgress)
          .values({
            userId,
            currentStep,
            data: wizardData ?? {},
            completed: completed ?? false,
          })
          .returning();
        res.json({ data: created });
        if (completed === true) {
          trackActivation(userId, "wizard_completed", { step: currentStep }).catch(() => {});
        }
      }
    } catch (error) {
      structuredLog({ level: "error", source: "wizard", message: "Error saving wizard progress", error: String(error) });
      res.status(500).json({ error: "Failed to save wizard progress" });
    }
  });

  app.get("/api/user/documents", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const docs = await db.select().from(savedDocuments)
        .where(eq(savedDocuments.userId, userId))
        .orderBy(desc(savedDocuments.createdAt));

      res.json({ data: docs });
    } catch (error) {
      structuredLog({ level: "error", source: "wizard", message: "Error fetching user documents", error: String(error) });
      res.status(500).json({ error: "Failed to fetch documents" });
    }
  });

  app.delete("/api/user/documents/:id", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const docId = parseInt(req.params.id);
      if (isNaN(docId)) {
        return res.status(400).json({ error: "Invalid document ID" });
      }

      const [doc] = await db.select().from(savedDocuments)
        .where(and(eq(savedDocuments.id, docId), eq(savedDocuments.userId, userId)))
        .limit(1);

      if (!doc) {
        return res.status(404).json({ error: "Document not found" });
      }

      await db.delete(savedDocuments)
        .where(and(eq(savedDocuments.id, docId), eq(savedDocuments.userId, userId)));

      res.json({ success: true });
    } catch (error) {
      structuredLog({ level: "error", source: "wizard", message: "Error deleting document", error: String(error) });
      res.status(500).json({ error: "Failed to delete document" });
    }
  });
}
