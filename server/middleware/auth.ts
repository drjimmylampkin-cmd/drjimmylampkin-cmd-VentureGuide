import type { Request, Response, NextFunction } from "express";
import { db } from "../db";
import { users } from "@shared/schema";
import { eq } from "drizzle-orm";
import type { UserRole } from "@shared/schema";
import { mfaRequiredForRole } from "../services/mfa.service";

function getSessionUserId(req: Request): string | null {
  return (req.session as { userId?: string } | undefined)?.userId ?? null;
}

interface SessionUserSecurity {
  role: UserRole;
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
        role: row.role as UserRole,
        emailVerified: row.emailVerified === "true",
      }
    : null;
}

/** Reject unauthenticated requests with 401. */
export function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const userId = getSessionUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  next();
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
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Reject requests whose authenticated user is not in the allowed role set.
 * Roles are loaded from PostgreSQL on every privileged request so downgrades
 * take effect immediately. Privileged roles must also present an MFA-verified
 * session when production enforcement is enabled.
 */
export function requireRole(allowed: ReadonlyArray<UserRole>) {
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
      if (mfaRequiredForRole(security.role) && req.session.mfaVerified !== true) {
        res.status(403).json({
          error: "Multi-factor authentication is required for privileged access",
          code: "MFA_REQUIRED",
          enrollmentRequired: req.session.mfaEnrollmentRequired === true,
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
    if (mfaRequiredForRole(security.role) && req.session.mfaVerified !== true) {
      res.status(403).json({ error: "MFA verification is required", code: "MFA_REQUIRED" });
      return;
    }
    next();
  } catch (error) {
    next(error);
  }
}

/** Staff-only middleware. */
export const requireAdminOrDeveloper = requireRole(["admin", "developer"]);
