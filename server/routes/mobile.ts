import type { Express, Request, Response } from "express";
import { authenticateUser, getUserById } from "../auth";
import { captureException } from "../lib/observability";
import { storage } from "../storage";

function publicUser(user: Awaited<ReturnType<typeof authenticateUser>>) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    subscriptionStatus: user.subscriptionStatus,
    emailVerified: user.emailVerified,
  };
}

export function registerMobileRoutes(app: Express): void {
  app.post("/api/mobile/auth/login", async (req: Request, res: Response) => {
    try {
      const { username, password } = req.body;
      if (!username || !password) {
        return res.status(400).json({ error: "Username and password are required" });
      }

      const user = await authenticateUser(String(username), String(password));
      if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      return req.session.regenerate((regenerateErr) => {
        if (regenerateErr) {
          captureException(regenerateErr, "mobile.auth.session-regeneration");
          return res.status(500).json({ error: "Authentication failed" });
        }

        req.session.userId = user.id;
        req.session.userRole = user.role;
        req.session.save((saveErr) => {
          if (saveErr) {
            captureException(saveErr, "mobile.auth.session-save");
            return res.status(500).json({ error: "Authentication failed" });
          }
          return res.json({ success: true, user: publicUser(user) });
        });
      });
    } catch (error) {
      captureException(error, "mobile.auth.login");
      res.status(500).json({ error: "Authentication failed" });
    }
  });

  app.post("/api/mobile/auth/logout", (req: Request, res: Response) => {
    req.session.destroy((err) => {
      if (err) {
        captureException(err, "mobile.auth.logout");
        return res.status(500).json({ error: "Logout failed" });
      }
      res.clearCookie("vg.sid");
      res.json({ success: true });
    });
  });

  app.get("/api/mobile/me", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const user = await getUserById(req.session.userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      res.json({ user: publicUser(user) });
    } catch (error) {
      captureException(error, "mobile.auth.me");
      res.status(500).json({ error: "Failed to load user" });
    }
  });

  // ── Mobile dashboard summary ───────────────────────────────────────
  app.get("/api/mobile/dashboard", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const userId = req.session.userId;

      const [conversations, wizardProgress, checklistProgress] = await Promise.all([
        storage.getConversationsByUserId(userId),
        storage.getWizardProgress(userId),
        storage.getChecklistProgress(userId),
      ]);

      res.json({
        conversationCount: conversations.length,
        wizardProgress: wizardProgress ?? null,
        checklistProgress: checklistProgress ?? [],
      });
    } catch (error) {
      captureException(error, "mobile.dashboard");
      res.status(500).json({ error: "Failed to load dashboard" });
    }
  });

  // ── Mobile formation / wizard progress ─────────────────────────────
  app.get("/api/mobile/formation/progress", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const progress = await storage.getWizardProgress(req.session.userId);
      res.json({ progress: progress ?? null });
    } catch (error) {
      captureException(error, "mobile.formation.progress");
      res.status(500).json({ error: "Failed to load formation progress" });
    }
  });

  // ── Mobile documents list ──────────────────────────────────────────
  app.get("/api/mobile/documents", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const documents = await storage.getSavedDocumentsByUserId(req.session.userId);
      res.json({ documents });
    } catch (error) {
      captureException(error, "mobile.documents");
      res.status(500).json({ error: "Failed to load documents" });
    }
  });

  // ── Push notification token registration ───────────────────────────
  app.post("/api/mobile/push-token", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const { token, platform } = req.body;
      if (!token || typeof token !== "string") {
        return res.status(400).json({ error: "Push token is required" });
      }
      // Store token for later use with push notification service
      console.log(`[mobile] push token registered for user ${req.session.userId}: platform=${platform ?? "unknown"}`);
      res.json({ success: true });
    } catch (error) {
      captureException(error, "mobile.push-token");
      res.status(500).json({ error: "Failed to register push token" });
    }
  });

  // ── Mobile compliance reminders ────────────────────────────────────
  app.get("/api/mobile/compliance/reminders", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const reminders = await storage.getComplianceRemindersByUserId(req.session.userId);
      res.json({ reminders });
    } catch (error) {
      captureException(error, "mobile.compliance.reminders");
      res.status(500).json({ error: "Failed to load compliance reminders" });
    }
  });
}
