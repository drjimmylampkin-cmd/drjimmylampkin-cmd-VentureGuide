import { captureException, captureMessage } from "../lib/observability";
import type { Express, Request, Response } from "express";
import { db } from "../db";
import { wizardProgress, savedDocuments } from "@shared/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import { getSessionUserId } from "./auth";
import { getUserById } from "../auth";
import { isProRole } from "../roleConfig";

export function registerWizardRoutes(app: Express): void {
  app.get("/api/wizard/progress", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const user = await getUserById(userId.toString());
      if (!user || !isProRole(user.role)) {
        return res.status(403).json({ error: "Pro subscription required to access the formation wizard." });
      }

      const [progress] = await db.select().from(wizardProgress)
        .where(eq(wizardProgress.userId, userId))
        .limit(1);

      res.json({ data: progress || null });
    } catch (error) {
      captureException(error, "route.Error fetching wizard progress");
      res.status(500).json({ error: "Failed to fetch wizard progress" });
    }
  });

  app.put("/api/wizard/progress", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const user = await getUserById(userId.toString());
      if (!user || !isProRole(user.role)) {
        return res.status(403).json({ error: "Pro subscription required to access the formation wizard." });
      }

      const { currentStep, data: wizardData, completed } = req.body;

      if (typeof currentStep !== "number" || currentStep < 1 || currentStep > 10) {
        return res.status(400).json({ error: "Invalid step number" });
      }

      const [existing] = await db.select().from(wizardProgress)
        .where(eq(wizardProgress.userId, userId))
        .limit(1);

      if (existing) {
        const [updated] = await db.update(wizardProgress)
          .set({
            currentStep,
            data: wizardData || existing.data,
            completed: completed ?? existing.completed,
            updatedAt: sql`CURRENT_TIMESTAMP`,
          })
          .where(eq(wizardProgress.userId, userId))
          .returning();
        res.json({ data: updated });
      } else {
        const [created] = await db.insert(wizardProgress)
          .values({
            userId,
            currentStep,
            data: wizardData || {},
            completed: completed ?? false,
          })
          .returning();
        res.json({ data: created });
      }
    } catch (error) {
      captureException(error, "route.Error saving wizard progress");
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
      captureException(error, "route.Error fetching user documents");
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
      captureException(error, "route.Error deleting document");
      res.status(500).json({ error: "Failed to delete document" });
    }
  });
}
