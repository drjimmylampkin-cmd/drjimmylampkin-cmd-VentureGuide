import type { Express, Request, Response } from "express";
import { db } from "../db";
import { checklistProgress } from "@shared/schema";
import { eq } from "drizzle-orm";
import { getSessionUserId } from "./auth";
import { structuredLog } from "../index";

export function registerChecklistRoutes(app: Express): void {
  app.get("/api/user/checklist", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    try {
      const [progress] = await db.select().from(checklistProgress)
        .where(eq(checklistProgress.userId, userId))
        .limit(1);
      res.json({ completedItems: progress?.completedItems ?? [] });
    } catch (error) {
      structuredLog({ level: "error", source: "checklist", message: "Error fetching checklist progress", error: String(error) });
      res.status(500).json({ error: "Failed to fetch checklist progress" });
    }
  });

  app.put("/api/user/checklist", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    const { completedItems } = req.body;
    if (!Array.isArray(completedItems)) {
      return res.status(400).json({ error: "completedItems must be an array" });
    }
    try {
      const [existing] = await db.select().from(checklistProgress)
        .where(eq(checklistProgress.userId, userId))
        .limit(1);

      if (existing) {
        const [updated] = await db.update(checklistProgress)
          .set({ completedItems, updatedAt: new Date() })
          .where(eq(checklistProgress.userId, userId))
          .returning();
        return res.json({ completedItems: updated.completedItems });
      }

      const [created] = await db.insert(checklistProgress)
        .values({ userId, completedItems })
        .returning();
      res.status(201).json({ completedItems: created.completedItems });
    } catch (error) {
      structuredLog({ level: "error", source: "checklist", message: "Error updating checklist progress", error: String(error) });
      res.status(500).json({ error: "Failed to update checklist progress" });
    }
  });
}
