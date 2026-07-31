import type { Express, Request, Response } from "express";
import { authenticateUser, getUserById } from "../auth";
import { captureException } from "../lib/observability";
import { storage } from "../storage";
import {
  clearFailedLogins,
  getLoginProtectionState,
  recordFailedLogin,
} from "../services/auth-abuse.service";
import {
  getMfaStatus,
  mfaRequiredForRole,
} from "../services/mfa.service";
import {
  maskEmail,
  recordAuthEvent,
} from "../services/security-token.service";
import {
  requireProAccess,
  requireVerifiedEmail,
} from "../middleware/auth";

function publicUser(user: Awaited<ReturnType<typeof authenticateUser>>) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    subscriptionStatus: user.subscriptionStatus,
    emailVerified: user.emailVerified === "true",
  };
}

export function registerMobileRoutes(app: Express): void {
  app.post("/api/mobile/auth/login", async (req: Request, res: Response) => {
    try {
      const username =
        typeof req.body?.username === "string" ? req.body.username.trim() : "";
      const password =
        typeof req.body?.password === "string" ? req.body.password : "";
      if (!username || !password) {
        return res.status(400).json({ error: "Username and password are required" });
      }

      const protection = await getLoginProtectionState({
        identifier: username,
        ip: req.ip,
      });
      if (protection.locked) {
        res.setHeader("Retry-After", String(protection.retryAfterSeconds));
        return res.status(429).json({
          error: "Account temporarily locked due to too many failed login attempts.",
          retryAfterSeconds: protection.retryAfterSeconds,
        });
      }

      const user = await authenticateUser(username, password);
      if (!user) {
        const failed = await recordFailedLogin({
          identifier: username,
          ip: req.ip,
        });
        return res.status(failed.locked ? 429 : 401).json({
          error: failed.locked
            ? "Account temporarily locked due to too many failed login attempts."
            : "Invalid credentials",
          attemptsRemaining: failed.remaining,
          retryAfterSeconds: failed.retryAfterSeconds,
        });
      }

      await clearFailedLogins({ identifier: username, ip: req.ip });
      if (user.emailVerified !== "true") {
        return res.status(403).json({
          error: "Verify your email before signing in.",
          code: "EMAIL_VERIFICATION_REQUIRED",
          emailVerificationRequired: true,
          maskedEmail: maskEmail(user.email),
        });
      }

      const mfa = await getMfaStatus(user.id);
      if (mfa.enabled || mfaRequiredForRole(user.role)) {
        try {
          await recordAuthEvent({
            userId: user.id,
            eventType: "mobile_login_web_security_step_required",
            requestId: (req as Request & { requestId?: string }).requestId,
            ip: req.ip,
            userAgent: req.get("user-agent") ?? undefined,
            metadata: {
              mfaEnabled: mfa.enabled,
              enrollmentRequired:
                mfaRequiredForRole(user.role) && !mfa.enabled,
            },
          });
        } catch (auditError) {
          captureException(auditError, "mobile.auth.audit-event");
        }
        return res.status(403).json({
          error:
            "This mobile version cannot complete the required MFA step. Update the app or sign in on the VentureGuide website.",
          code: "WEB_SECURITY_STEP_REQUIRED",
          webLoginRequired: true,
          appUpdateRequired: mfa.enabled,
        });
      }

      // Re-read factor state immediately before the session is created so an
      // enrollment completed during this request cannot yield an
      // MFA-unverified session.
      const factorBeforeSession = await getMfaStatus(user.id);
      if (factorBeforeSession.enabled) {
        return res.status(409).json({
          error: "Multi-factor authentication was enabled; sign in again.",
          code: "WEB_SECURITY_STEP_REQUIRED",
          webLoginRequired: true,
        });
      }

      return req.session.regenerate((regenerateErr) => {
        if (regenerateErr) {
          captureException(regenerateErr, "mobile.auth.session-regeneration");
          return res.status(500).json({ error: "Authentication failed" });
        }

        req.session.userId = user.id;
        req.session.userRole = user.role;
        req.session.mfaVerified = true;
        req.session.mfaFactorVersion = factorBeforeSession.factorVersion;
        req.session.mfaEnrollmentRequired = false;
        req.session.save((saveErr) => {
          if (saveErr) {
            captureException(saveErr, "mobile.auth.session-save");
            return res.status(500).json({ error: "Authentication failed" });
          }
          return res.json({
            success: true,
            user: {
              ...publicUser(user),
              mfaVerified: true,
              mfaEnrollmentRequired: false,
            },
          });
        });
      });
    } catch (error) {
      captureException(error, "mobile.auth.login");
      const protectionUnavailable =
        error instanceof Error && error.message.includes("Redis is offline");
      res.status(protectionUnavailable ? 503 : 500).json({
        error: protectionUnavailable
          ? "Authentication protection is temporarily unavailable"
          : "Authentication failed",
      });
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
        req.session.destroy(() => {});
        return res.status(401).json({ error: "Invalid session" });
      }
      const mfa = await getMfaStatus(user.id);
      if (mfa.enabled && req.session.mfaVerified !== true) {
        req.session.destroy(() => {});
        return res.status(401).json({
          error: "Sign in again to verify multi-factor authentication",
          code: "MFA_REAUTH_REQUIRED",
        });
      }
      if (mfaRequiredForRole(user.role) && !mfa.enabled) {
        return res.status(403).json({
          error:
            "Complete MFA setup in the VentureGuide website before using this mobile version.",
          code: "WEB_SECURITY_STEP_REQUIRED",
          webLoginRequired: true,
        });
      }
      res.json({
        user: {
          ...publicUser(user),
          mfaVerified:
            mfa.enabled ? req.session.mfaVerified === true : true,
          mfaEnrollmentRequired: false,
        },
      });
    } catch (error) {
      captureException(error, "mobile.auth.me");
      res.status(500).json({ error: "Failed to load user" });
    }
  });

  // ── Mobile dashboard summary ───────────────────────────────────────
  app.get("/api/mobile/dashboard", requireVerifiedEmail, async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const userId = req.session.userId;

      const [conversationsResult, checklistProgressResult] = await Promise.all([
        storage.listConversations(userId),
        storage.getChecklistProgress(userId),
      ]);

      res.json({
        conversationCount: conversationsResult.total,
        checklistProgress: checklistProgressResult ?? null,
      });
    } catch (error) {
      captureException(error, "mobile.dashboard");
      res.status(500).json({ error: "Failed to load dashboard" });
    }
  });

  // ── Mobile formation / wizard progress ─────────────────────────────
  app.get("/api/mobile/formation/progress", requireProAccess, async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const progress = await storage.getChecklistProgress(req.session.userId);
      res.json({ progress: progress ?? null });
    } catch (error) {
      captureException(error, "mobile.formation.progress");
      res.status(500).json({ error: "Failed to load formation progress" });
    }
  });

  // ── Mobile documents list ──────────────────────────────────────────
  app.get("/api/mobile/documents", requireVerifiedEmail, async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const documentsResult = await storage.listSavedDocuments(req.session.userId);
      res.json({ documents: documentsResult.data });
    } catch (error) {
      captureException(error, "mobile.documents");
      res.status(500).json({ error: "Failed to load documents" });
    }
  });

  // ── Push notification token registration ───────────────────────────
  app.post("/api/mobile/push-token", requireVerifiedEmail, async (req: Request, res: Response) => {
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
  app.get("/api/mobile/compliance/reminders", requireProAccess, async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const remindersResult = await storage.listComplianceReminders(req.session.userId);
      res.json({ reminders: remindersResult.data });
    } catch (error) {
      captureException(error, "mobile.compliance.reminders");
      res.status(500).json({ error: "Failed to load compliance reminders" });
    }
  });
}
