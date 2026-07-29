import type { Request, Response, NextFunction } from "express";
import { db } from "../db";
import { users } from "@shared/schema";
import { eq } from "drizzle-orm";
import type { UserRole } from "@shared/schema";
import {
  getMfaStatus,
  mfaRequiredForRole,
} from "../services/mfa.service";

type SecurityRole = UserRole | "deployment_smoke";

function getSessionUserId(req: Request): string | null {
  return (req.session as { userId?: string } | undefined)?.userId ?? null;
}

interface SessionUserSecurity {
  role: SecurityRole;
  emailVerified: boolean;
}

async function loadSessionSecurity(userId: string): Promise<SessionUserSecurity | null> {
  const [row] = await db
    .select({ role: users.role, emailVerified: users.emailVerified })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return row
    ? {
        role: row.role as SecurityRole,
        emailVerified: row.emailVerified === "true",
      }
    : null;
}

async function enabledMfaNeedsProof(
  userId: string,
  req: Request,
): Promise<boolean> {
  if (req.session.mfaVerified === true) return false;
  return (await getMfaStatus(userId)).enabled;
}

/** Reject missing or stale/deleted-user sessions with 401. */
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const userId = getSessionUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  try {
    const security = await loadSessionSecurity(userId);
    if (!security) {
      req.session.destroy(() => {});
      res.status(401).json({ error: "Invalid session" });
      return;
    }
    next();
  } catch (error) {
    next(error);
  }
}

/** Require an authenticated user whose email has been verified. */
export async function requireVerifiedEmail(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const userId = getSessionUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  try {
    const security = await loadSessionSecurity(userId);
    if (!security) {
      res.status(401).json({ error: "Invalid session" });
      return;
    }
    if (!security.emailVerified) {
      res.status(403).json({
        error: "Email verification is required for this action",
        code: "EMAIL_VERIFICATION_REQUIRED",
      });
      return;
    }
    if (await enabledMfaNeedsProof(userId, req)) {
      res.status(403).json({
        error: "Multi-factor authentication is required for this session",
        code: "MFA_REQUIRED",
      });
      return;
    }
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Reject requests whose authenticated user is not in the allowed role set.
 * Roles are loaded from PostgreSQL on every privileged request so downgrades
 * take effect immediately. Administrator and developer roles must also present
 * an MFA-verified session when production enforcement is enabled.
 */
export function requireRole(allowed: ReadonlyArray<SecurityRole>) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    const userId = getSessionUserId(req);
    if (!userId) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    try {
      const security = await loadSessionSecurity(userId);
      if (!security) {
        res.status(401).json({ error: "Invalid session" });
        return;
      }
      if (!allowed.includes(security.role)) {
        res.status(403).json({ error: "Insufficient permissions" });
        return;
      }
      if (!security.emailVerified) {
        res.status(403).json({
          error: "Email verification is required for privileged access",
          code: "EMAIL_VERIFICATION_REQUIRED",
        });
        return;
      }
      const roleRequiresMfa = mfaRequiredForRole(security.role);
      const mfa =
        roleRequiresMfa || req.session.mfaVerified !== true
          ? await getMfaStatus(userId)
          : null;
      if (
        (roleRequiresMfa && !mfa?.enabled) ||
        (mfa?.enabled && req.session.mfaVerified !== true)
      ) {
        res.status(403).json({
          error: "Multi-factor authentication is required for privileged access",
          code: "MFA_REQUIRED",
          enrollmentRequired: roleRequiresMfa && !mfa?.enabled,
        });
        return;
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

/** Require both verified email and, for privileged roles, verified MFA. */
export async function requireSensitiveAccess(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const userId = getSessionUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  try {
    const security = await loadSessionSecurity(userId);
    if (!security) {
      res.status(401).json({ error: "Invalid session" });
      return;
    }
    if (!security.emailVerified) {
      res.status(403).json({
        error: "Email verification is required for this action",
        code: "EMAIL_VERIFICATION_REQUIRED",
      });
      return;
    }
    const roleRequiresMfa = mfaRequiredForRole(security.role);
    const mfa =
      roleRequiresMfa || req.session.mfaVerified !== true
        ? await getMfaStatus(userId)
        : null;
    if (
      (roleRequiresMfa && !mfa?.enabled) ||
      (mfa?.enabled && req.session.mfaVerified !== true)
    ) {
      res.status(403).json({ error: "MFA verification is required", code: "MFA_REQUIRED" });
      return;
    }
    next();
  } catch (error) {
    next(error);
  }
}

/** Full administrative/content management access. */
export const requireAdminOrDeveloper = requireRole(["admin", "developer"]);

/** Paid product access. Always revalidates role, verification, and staff MFA. */
export const requireProAccess = requireRole([
  "pro",
  "admin",
  "developer",
]);

/**
 * Limited release-verification access. A deployment_smoke account can inspect
 * health, jobs, workflow checkpoints, and outbox state, but is not accepted by
 * administrator-only user, billing, content, or role-management endpoints.
 */
export const requireOperationsAccess = requireRole([
  "admin",
  "developer",
  "deployment_smoke",
]);
