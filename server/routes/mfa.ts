/**
 * MFA routes — TOTP multi-factor authentication setup, verification, and disable.
 *
 * Endpoints:
 *   POST   /api/auth/mfa/setup    — Generate a new TOTP secret + QR code for the current user
 *   POST   /api/auth/mfa/verify   — Confirm the TOTP token and enable MFA on the account
 *   POST   /api/auth/mfa/confirm  — Complete login when MFA is enabled (clears mfaPending flag)
 *   DELETE /api/auth/mfa          — Disable MFA (requires a valid current TOTP token)
 */
import type { Express, Request, Response } from "express";
import { z } from "zod";
import { db } from "../db";
import { users, auditLogs } from "@shared/schema";
import { eq } from "drizzle-orm";
import { getSessionUserId } from "./auth";
import { generateMfaSetup, verifyMfaToken } from "../services/mfa.service";
import { structuredLog } from "../index";

declare module "express-session" {
  interface SessionData {
    mfaPending?: boolean;
    mfaPendingUserId?: string;
  }
}

const tokenSchema = z.object({
  token: z.string().length(6, "TOTP token must be 6 digits").regex(/^\d+$/, "Token must be numeric"),
});

export function registerMfaRoutes(app: Express): void {
  // ── Step 1: Generate TOTP secret + QR code for display ──────────────────────
  app.post("/api/auth/mfa/setup", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) return res.status(401).json({ error: "Authentication required" });

    try {
      const [user] = await db.select({ email: users.email, mfaEnabled: users.mfaEnabled })
        .from(users).where(eq(users.id, userId)).limit(1);
      if (!user) return res.status(404).json({ error: "User not found" });
      if (user.mfaEnabled) return res.status(409).json({ error: "MFA is already enabled on this account" });

      const { secret, qrCodeDataUri, otpAuthUrl } = await generateMfaSetup(user.email);

      // Store the pending secret — only activated when the user confirms with a valid token
      await db.update(users).set({ mfaSecret: secret }).where(eq(users.id, userId));

      res.json({ qrCodeDataUri, otpAuthUrl });
    } catch (error) {
      structuredLog({ level: "error", source: "mfa", message: "MFA setup failed", error: String(error) });
      res.status(500).json({ error: "Failed to generate MFA setup" });
    }
  });

  // ── Step 2: Confirm token to activate MFA ───────────────────────────────────
  app.post("/api/auth/mfa/verify", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) return res.status(401).json({ error: "Authentication required" });

    const parsed = tokenSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid request", details: parsed.error.issues });

    try {
      const [user] = await db.select({ mfaSecret: users.mfaSecret, mfaEnabled: users.mfaEnabled })
        .from(users).where(eq(users.id, userId)).limit(1);
      if (!user?.mfaSecret) return res.status(400).json({ error: "MFA setup not initiated. Call /setup first." });
      if (user.mfaEnabled) return res.status(409).json({ error: "MFA already enabled" });

      if (!verifyMfaToken(parsed.data.token, user.mfaSecret)) {
        return res.status(401).json({ error: "Invalid or expired token" });
      }

      await db.update(users).set({ mfaEnabled: true }).where(eq(users.id, userId));

      await db.insert(auditLogs).values({
        userId,
        action: "mfa_enabled",
        resourceType: "user",
        resourceId: userId,
        ipAddress: req.ip ?? null,
        userAgent: req.headers["user-agent"] ?? null,
      }).catch(() => {});

      structuredLog({ level: "info", source: "mfa", message: "MFA enabled", userId });
      res.json({ success: true, message: "MFA has been enabled on your account." });
    } catch (error) {
      structuredLog({ level: "error", source: "mfa", message: "MFA verify failed", error: String(error) });
      res.status(500).json({ error: "Failed to enable MFA" });
    }
  });

  // ── Step 3: Complete login for MFA-pending sessions ──────────────────────────
  app.post("/api/auth/mfa/confirm", async (req: Request, res: Response) => {
    const pendingUserId = req.session.mfaPendingUserId;
    if (!pendingUserId || !req.session.mfaPending) {
      return res.status(401).json({ error: "No pending MFA session" });
    }

    const parsed = tokenSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid request", details: parsed.error.issues });

    try {
      const [user] = await db.select({ mfaSecret: users.mfaSecret, role: users.role })
        .from(users).where(eq(users.id, pendingUserId)).limit(1);

      if (!user?.mfaSecret || !verifyMfaToken(parsed.data.token, user.mfaSecret)) {
        return res.status(401).json({ error: "Invalid or expired token" });
      }

      // Elevate the session to fully authenticated
      req.session.mfaPending = false;
      req.session.userId = pendingUserId;
      req.session.userRole = user.role;
      delete req.session.mfaPendingUserId;

      structuredLog({ level: "info", source: "mfa", message: "MFA login confirmed", userId: pendingUserId });
      res.json({ success: true, userId: pendingUserId, role: user.role });
    } catch (error) {
      structuredLog({ level: "error", source: "mfa", message: "MFA confirm failed", error: String(error) });
      res.status(500).json({ error: "Failed to confirm MFA" });
    }
  });

  // ── Disable MFA (requires a valid current TOTP token) ───────────────────────
  app.delete("/api/auth/mfa", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) return res.status(401).json({ error: "Authentication required" });

    const parsed = tokenSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid request", details: parsed.error.issues });

    try {
      const [user] = await db.select({ mfaSecret: users.mfaSecret, mfaEnabled: users.mfaEnabled })
        .from(users).where(eq(users.id, userId)).limit(1);

      if (!user?.mfaEnabled) return res.status(400).json({ error: "MFA is not enabled on this account" });

      if (!user.mfaSecret || !verifyMfaToken(parsed.data.token, user.mfaSecret)) {
        return res.status(401).json({ error: "Invalid or expired token" });
      }

      await db.update(users).set({ mfaEnabled: false, mfaSecret: null }).where(eq(users.id, userId));

      await db.insert(auditLogs).values({
        userId,
        action: "mfa_disabled",
        resourceType: "user",
        resourceId: userId,
        ipAddress: req.ip ?? null,
        userAgent: req.headers["user-agent"] ?? null,
      }).catch(() => {});

      structuredLog({ level: "warn", source: "mfa", message: "MFA disabled", userId });
      res.json({ success: true, message: "MFA has been disabled on your account." });
    } catch (error) {
      structuredLog({ level: "error", source: "mfa", message: "MFA disable failed", error: String(error) });
      res.status(500).json({ error: "Failed to disable MFA" });
    }
  });
}
