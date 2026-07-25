import { createHash } from "node:crypto";
import type { Express, Request, Response } from "express";
import { eq } from "drizzle-orm";
import { authenticateUser, getUserByEmail, getUserById } from "../auth";
import { db, pool } from "../db";
import { users as usersTable } from "@shared/schema";
import { hashPassword } from "../lib/passwords";
import { captureException, captureMessage } from "../lib/observability";
import {
  clearFailedLogins,
  consumeAuthActionLimit,
  getLoginProtectionState,
  recordFailedLogin,
} from "../services/auth-abuse.service";
import {
  beginTotpEnrollment,
  disableMfa,
  getMfaStatus,
  mfaRequiredForRole,
  verifyMfaCode,
  verifyTotpEnrollment,
} from "../services/mfa.service";
import {
  consumeSecurityToken,
  getActiveSecurityTokenMetadata,
  issueSecurityToken,
  maskEmail,
  recordAuthEvent,
  revokeSecurityTokens,
  revokeUserSessions,
} from "../services/security-token.service";
import {
  inspectActiveSecurityToken,
  markSecurityTokenUsed,
} from "../services/security-token-inspection.service";
import {
  buildPasswordResetUrl,
  deliverPasswordResetEmail,
} from "../services/password-reset";
import { getSessionUserId } from "./auth";

declare module "express-session" {
  interface SessionData {
    mfaVerified?: boolean;
    mfaEnrollmentRequired?: boolean;
  }
}

const PASSWORD_RULES_MESSAGE =
  "Password must be at least 12 characters and contain uppercase, lowercase, a number, and a symbol";
const PASSWORD_RESET_SUCCESS_MESSAGE =
  "If that email exists, a reset link has been sent.";

function isStrongPassword(password: string): boolean {
  return (
    password.length >= 12 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  );
}

function requestContext(req: Request) {
  return {
    requestId: (req as Request & { requestId?: string }).requestId,
    ip: req.ip,
    userAgent: req.get("user-agent") ?? undefined,
  };
}

function getRequestOrigin(req: Request): string {
  const originHeader = req.headers.origin;
  const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader;
  return origin ?? `${req.protocol}://${req.get("host")}`;
}

function publicUser(user: {
  id: string;
  username: string;
  email: string;
  role: string;
  emailVerified?: string;
}) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    emailVerified: user.emailVerified === "true",
  };
}

async function establishSession(
  req: Request,
  user: { id: string; role: string },
  input: { mfaVerified: boolean; mfaEnrollmentRequired?: boolean },
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) return reject(error);
      req.session.userId = user.id;
      req.session.userRole = user.role;
      req.session.mfaVerified = input.mfaVerified;
      req.session.mfaEnrollmentRequired = input.mfaEnrollmentRequired ?? false;
      req.session.save((saveError) => (saveError ? reject(saveError) : resolve()));
    });
  });
}

function sessionHash(sessionId: string): string {
  return createHash("sha256").update(sessionId).digest("hex").slice(0, 24);
}

export function registerHardenedAuthRoutes(app: Express): void {
  app.post("/api/auth/login", async (req: Request, res: Response) => {
    const context = requestContext(req);
    try {
      const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      if (!username || !password) {
        return res.status(400).json({ error: "Username or email and password are required" });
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
        const failed = await recordFailedLogin({ identifier: username, ip: req.ip });
        await recordAuthEvent({
          eventType: "login_failed",
          ...context,
          metadata: { identifierHash: sessionHash(username.toLowerCase()) },
        });
        if (failed.locked) res.setHeader("Retry-After", String(failed.retryAfterSeconds));
        return res.status(failed.locked ? 429 : 401).json({
          error: failed.locked
            ? "Account temporarily locked due to too many failed login attempts."
            : "Invalid credentials",
          attemptsRemaining: failed.remaining,
          retryAfterSeconds: failed.retryAfterSeconds,
        });
      }

      await clearFailedLogins({ identifier: username, ip: req.ip });
      const mfa = await getMfaStatus(user.id);
      const privilegedMfaRequired = mfaRequiredForRole(user.role);

      if (privilegedMfaRequired && mfa.enabled) {
        const challenge = await issueSecurityToken({
          userId: user.id,
          purpose: "mfa_login",
          expiresInMs: 5 * 60_000,
          requestIp: req.ip,
          userAgent: context.userAgent,
          metadata: { role: user.role },
        });
        await recordAuthEvent({
          userId: user.id,
          eventType: "login_mfa_challenge_issued",
          ...context,
        });
        return res.status(202).json({
          success: false,
          mfaRequired: true,
          challengeToken: challenge.token,
          expiresAt: challenge.expiresAt.toISOString(),
        });
      }

      const enrollmentRequired = privilegedMfaRequired && !mfa.enabled;
      await establishSession(req, user, {
        mfaVerified: !privilegedMfaRequired,
        mfaEnrollmentRequired: enrollmentRequired,
      });
      await recordAuthEvent({
        userId: user.id,
        eventType: enrollmentRequired ? "login_mfa_enrollment_required" : "login_succeeded",
        ...context,
      });
      return res.json({
        success: true,
        mfaEnrollmentRequired: enrollmentRequired,
        user: publicUser(user),
      });
    } catch (error) {
      captureException(error, "auth.hardened.login", context);
      const protectionUnavailable =
        error instanceof Error && error.message.includes("Redis is offline");
      return res.status(protectionUnavailable ? 503 : 500).json({
        error: protectionUnavailable
          ? "Authentication protection is temporarily unavailable"
          : "Authentication failed. Please try again.",
      });
    }
  });

  app.post("/api/auth/mfa/verify-login", async (req: Request, res: Response) => {
    const context = requestContext(req);
    try {
      const challengeToken =
        typeof req.body?.challengeToken === "string" ? req.body.challengeToken : "";
      const code = typeof req.body?.code === "string" ? req.body.code : "";
      if (!challengeToken || !code) {
        return res.status(400).json({ error: "Challenge token and MFA code are required" });
      }

      const limit = await consumeAuthActionLimit({
        action: "mfa",
        identifier: challengeToken,
        ip: req.ip,
        max: 8,
        windowSeconds: 5 * 60,
      });
      if (!limit.allowed) {
        res.setHeader("Retry-After", String(limit.retryAfterSeconds));
        return res.status(429).json({ error: "Too many MFA attempts" });
      }

      const challenge = await inspectActiveSecurityToken({
        token: challengeToken,
        purpose: "mfa_login",
      });
      if (!challenge) return res.status(400).json({ error: "Invalid or expired MFA challenge" });

      const verified = await verifyMfaCode({ userId: challenge.userId, code });
      if (!verified.verified) {
        await recordAuthEvent({
          userId: challenge.userId,
          eventType: "login_mfa_failed",
          ...context,
        });
        return res.status(401).json({ error: "Invalid MFA code" });
      }
      if (!(await markSecurityTokenUsed(challenge.tokenId))) {
        return res.status(409).json({ error: "MFA challenge was already used" });
      }

      const user = await getUserById(challenge.userId);
      if (!user) return res.status(401).json({ error: "Invalid MFA challenge" });
      await establishSession(req, user, { mfaVerified: true });
      await recordAuthEvent({
        userId: user.id,
        eventType: "login_succeeded_mfa",
        ...context,
        metadata: { method: verified.method },
      });
      return res.json({ success: true, user: publicUser(user) });
    } catch (error) {
      captureException(error, "auth.hardened.mfa-login", context);
      return res.status(500).json({ error: "MFA verification failed" });
    }
  });

  app.post("/api/auth/forgot-password", async (req: Request, res: Response) => {
    const context = requestContext(req);
    try {
      const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
      if (!email) return res.status(400).json({ error: "Email is required" });

      const limit = await consumeAuthActionLimit({
        action: "password_reset",
        identifier: email,
        ip: req.ip,
        max: 5,
        windowSeconds: 60 * 60,
      });
      if (!limit.allowed) {
        res.setHeader("Retry-After", String(limit.retryAfterSeconds));
        return res.status(429).json({ error: "Too many password reset requests" });
      }

      const user = await getUserByEmail(email);
      const response = { success: true, message: PASSWORD_RESET_SUCCESS_MESSAGE };
      if (!user) {
        await recordAuthEvent({ eventType: "password_reset_unknown_account", ...context });
        return res.json(response);
      }

      const issued = await issueSecurityToken({
        userId: user.id,
        purpose: "password_reset",
        expiresInMs: 60 * 60_000,
        requestIp: req.ip,
        userAgent: context.userAgent,
      });
      const delivery = await deliverPasswordResetEmail({
        email: user.email,
        token: issued.token,
        origin: getRequestOrigin(req),
        requestId: context.requestId,
      });
      await recordAuthEvent({
        userId: user.id,
        eventType: "password_reset_requested",
        ...context,
        metadata: { delivery: delivery.mode },
      });
      if (delivery.mode === "admin-review") {
        captureMessage(
          "warn",
          "auth.forgot-password",
          "Password reset queued for admin review because delivery is not configured.",
          { email: maskEmail(user.email), requestId: context.requestId },
        );
      }
      return res.json(response);
    } catch (error) {
      captureException(error, "auth.hardened.forgot-password", context);
      return res.status(500).json({ error: "Failed to process request" });
    }
  });

  app.post("/api/auth/reset-password", async (req: Request, res: Response) => {
    const context = requestContext(req);
    try {
      const token = typeof req.body?.token === "string" ? req.body.token : "";
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      if (!token || !password) {
        return res.status(400).json({ error: "Token and new password are required" });
      }
      if (!isStrongPassword(password)) {
        return res.status(400).json({ error: PASSWORD_RULES_MESSAGE });
      }

      const consumed = await consumeSecurityToken({ token, purpose: "password_reset" });
      if (!consumed) return res.status(400).json({ error: "Invalid or expired reset token" });

      const hashedPassword = await hashPassword(password);
      await db
        .update(usersTable)
        .set({
          password: hashedPassword,
          passwordResetToken: null,
          passwordResetExpiry: null,
        })
        .where(eq(usersTable.id, consumed.userId));
      await revokeSecurityTokens({ userId: consumed.userId, exceptTokenId: consumed.tokenId });
      const revokedSessions = await revokeUserSessions(consumed.userId);
      await recordAuthEvent({
        userId: consumed.userId,
        eventType: "password_reset_completed",
        ...context,
        metadata: { revokedSessions },
      });
      return res.json({ success: true, message: "Password updated successfully" });
    } catch (error) {
      captureException(error, "auth.hardened.reset-password", context);
      return res.status(500).json({ error: "Failed to reset password" });
    }
  });

  app.get("/api/auth/verify-email", async (req: Request, res: Response) => {
    const context = requestContext(req);
    try {
      const token = typeof req.query.token === "string" ? req.query.token : "";
      if (!token) return res.status(400).json({ error: "Verification token is required" });
      const consumed = await consumeSecurityToken({ token, purpose: "email_verification" });
      if (!consumed) return res.status(400).json({ error: "Invalid or expired verification token" });

      await db
        .update(usersTable)
        .set({
          emailVerified: "true",
          emailVerificationToken: null,
          emailVerificationExpiry: null,
        })
        .where(eq(usersTable.id, consumed.userId));
      await revokeSecurityTokens({
        userId: consumed.userId,
        purpose: "email_verification",
        exceptTokenId: consumed.tokenId,
      });
      await recordAuthEvent({
        userId: consumed.userId,
        eventType: "email_verified",
        ...context,
      });
      return res.json({ success: true, message: "Email verified successfully" });
    } catch (error) {
      captureException(error, "auth.hardened.verify-email", context);
      return res.status(500).json({ error: "Failed to verify email" });
    }
  });

  app.get("/api/auth/password-reset-preview", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);
      if (!userId) return res.status(401).json({ error: "Authentication required" });
      const actor = await getUserById(userId);
      if (!actor || !["admin", "developer"].includes(actor.role)) {
        return res.status(403).json({ error: "Insufficient permissions" });
      }
      const email = typeof req.query.email === "string" ? req.query.email.trim().toLowerCase() : "";
      if (!email) return res.status(400).json({ error: "Email is required" });
      const user = await getUserByEmail(email);
      if (!user) return res.status(404).json({ error: "No active password reset request found" });
      const metadata = await getActiveSecurityTokenMetadata({
        userId: user.id,
        purpose: "password_reset",
      });
      if (!metadata) return res.status(404).json({ error: "No active password reset request found" });
      return res.json({
        success: true,
        email: maskEmail(user.email),
        tokenId: metadata.tokenId,
        issuedAt: metadata.issuedAt.toISOString(),
        expiresAt: metadata.expiresAt.toISOString(),
        note: "Raw reset tokens are never stored and cannot be previewed.",
      });
    } catch (error) {
      captureException(error, "auth.hardened.password-reset-preview", requestContext(req));
      return res.status(500).json({ error: "Failed to load reset metadata" });
    }
  });

  app.get("/api/auth/mfa/status", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) return res.status(401).json({ error: "Authentication required" });
    return res.json({ success: true, ...(await getMfaStatus(userId)) });
  });

  app.post("/api/auth/mfa/enroll", async (req: Request, res: Response) => {
    const context = requestContext(req);
    try {
      const userId = getSessionUserId(req);
      if (!userId) return res.status(401).json({ error: "Authentication required" });
      const user = await getUserById(userId);
      if (!user) return res.status(404).json({ error: "User not found" });
      const enrollment = await beginTotpEnrollment({
        userId,
        accountLabel: user.email,
      });
      await recordAuthEvent({ userId, eventType: "mfa_enrollment_started", ...context });
      return res.json({ success: true, ...enrollment });
    } catch (error) {
      captureException(error, "auth.hardened.mfa-enroll", context);
      return res.status(500).json({ error: "Failed to start MFA enrollment" });
    }
  });

  app.post("/api/auth/mfa/verify-enrollment", async (req: Request, res: Response) => {
    const context = requestContext(req);
    try {
      const userId = getSessionUserId(req);
      if (!userId) return res.status(401).json({ error: "Authentication required" });
      const code = typeof req.body?.code === "string" ? req.body.code : "";
      if (!code) return res.status(400).json({ error: "MFA code is required" });
      const result = await verifyTotpEnrollment({ userId, code });
      if (!result.verified) return res.status(401).json({ error: "Invalid MFA code" });
      req.session.mfaVerified = true;
      req.session.mfaEnrollmentRequired = false;
      await new Promise<void>((resolve, reject) =>
        req.session.save((error) => (error ? reject(error) : resolve())),
      );
      await recordAuthEvent({ userId, eventType: "mfa_enrollment_completed", ...context });
      return res.json({
        success: true,
        recoveryCodes: result.recoveryCodes,
        warning: "Store these recovery codes securely. They are shown only once.",
      });
    } catch (error) {
      captureException(error, "auth.hardened.mfa-verify-enrollment", context);
      return res.status(500).json({ error: "Failed to verify MFA enrollment" });
    }
  });

  app.post("/api/auth/mfa/disable", async (req: Request, res: Response) => {
    const context = requestContext(req);
    try {
      const userId = getSessionUserId(req);
      if (!userId) return res.status(401).json({ error: "Authentication required" });
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      const code = typeof req.body?.code === "string" ? req.body.code : "";
      const user = await getUserById(userId);
      if (!user || !(await authenticateUser(user.username, password))) {
        return res.status(401).json({ error: "Password reauthentication failed" });
      }
      const verified = await verifyMfaCode({ userId, code });
      if (!verified.verified) return res.status(401).json({ error: "Invalid MFA code" });
      await disableMfa(userId);
      req.session.mfaVerified = !mfaRequiredForRole(user.role);
      req.session.mfaEnrollmentRequired = mfaRequiredForRole(user.role);
      await new Promise<void>((resolve, reject) =>
        req.session.save((error) => (error ? reject(error) : resolve())),
      );
      await recordAuthEvent({ userId, eventType: "mfa_disabled", ...context });
      return res.json({ success: true, enrollmentRequired: req.session.mfaEnrollmentRequired });
    } catch (error) {
      captureException(error, "auth.hardened.mfa-disable", context);
      return res.status(500).json({ error: "Failed to disable MFA" });
    }
  });

  app.get("/api/auth/sessions", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) return res.status(401).json({ error: "Authentication required" });
    try {
      const result = await pool.query<{ sid: string; expire: Date; sess: Record<string, unknown> }>(
        `SELECT sid, expire, sess FROM "session" WHERE sess->>'userId' = $1 ORDER BY expire DESC`,
        [userId],
      );
      return res.json({
        success: true,
        sessions: result.rows.map((row) => ({
          id: sessionHash(row.sid),
          current: row.sid === req.sessionID,
          expiresAt: row.expire,
          mfaVerified: row.sess?.mfaVerified === true,
        })),
      });
    } catch (error) {
      captureException(error, "auth.hardened.sessions-list", requestContext(req));
      return res.status(500).json({ error: "Failed to list sessions" });
    }
  });

  app.delete("/api/auth/sessions/:sessionId", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) return res.status(401).json({ error: "Authentication required" });
    const result = await pool.query<{ sid: string }>(
      `SELECT sid FROM "session" WHERE sess->>'userId' = $1`,
      [userId],
    );
    const target = result.rows.find((row) => sessionHash(row.sid) === req.params.sessionId);
    if (!target) return res.status(404).json({ error: "Session not found" });
    await pool.query(`DELETE FROM "session" WHERE sid = $1`, [target.sid]);
    await recordAuthEvent({
      userId,
      eventType: "session_revoked",
      ...requestContext(req),
      metadata: { current: target.sid === req.sessionID },
    });
    return res.json({ success: true });
  });

  app.post("/api/auth/sessions/revoke-all", async (req: Request, res: Response) => {
    const userId = getSessionUserId(req);
    if (!userId) return res.status(401).json({ error: "Authentication required" });
    const preserveCurrent = req.body?.preserveCurrent !== false;
    const result = preserveCurrent
      ? await pool.query(
          `DELETE FROM "session" WHERE sess->>'userId' = $1 AND sid <> $2`,
          [userId, req.sessionID],
        )
      : await pool.query(`DELETE FROM "session" WHERE sess->>'userId' = $1`, [userId]);
    await recordAuthEvent({
      userId,
      eventType: "sessions_revoked",
      ...requestContext(req),
      metadata: { count: result.rowCount ?? 0, preserveCurrent },
    });
    return res.json({ success: true, revoked: result.rowCount ?? 0 });
  });

  app.get("/api/auth/reset-link-example", (_req: Request, res: Response) => {
    if (process.env.NODE_ENV === "production") return res.status(404).end();
    return res.json({ example: buildPasswordResetUrl("development-token") });
  });
}
