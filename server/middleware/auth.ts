import type { Request, Response, NextFunction } from "express";
import { db } from "../db";
import { users } from "@shared/schema";
import { eq } from "drizzle-orm";
import type { UserRole } from "@shared/schema";

function getSessionUserId(req: Request): string | null {
  return (req.session as { userId?: string } | undefined)?.userId ?? null;
}

async function loadSessionRole(userId: string): Promise<UserRole | null> {
  const [row] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return (row?.role as UserRole | undefined) ?? null;
}

/**
 * Reject unauthenticated requests with 401.
 */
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

/**
 * Reject requests whose authenticated user is not in the allowed role set.
 * Looks up the role from the DB on every call (cheap by id PK) so a role
 * change takes effect on the very next request without waiting for the
 * session to refresh.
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
      const role = await loadSessionRole(userId);
      if (!role) {
        res.status(401).json({ error: "Invalid session" });
        return;
      }
      if (!allowed.includes(role)) {
        res.status(403).json({ error: "Insufficient permissions" });
        return;
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Convenience middleware for endpoints that should only be reachable by
 * staff. Matches roleConfig.ts's `canManageUsers` / `canManageContent`
 * permission set.
 */
export const requireAdminOrDeveloper = requireRole(["admin", "developer"]);
