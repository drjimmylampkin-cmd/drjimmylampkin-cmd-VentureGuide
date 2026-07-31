import type { Express, Request, Response } from "express";
import { db } from "../db";
import { users as usersTable } from "@shared/schema";
import { getUserById } from "../auth";
import { requireAdminOrDeveloper } from "../middleware/auth";
import { captureException } from "../lib/observability";
import {
  getMfaStatus,
  mfaRequiredForRole,
} from "../services/mfa.service";

export function getSessionUserId(req: Request): string | null {
  return req.session?.userId ?? null;
}

function publicUser(
  user: NonNullable<Awaited<ReturnType<typeof getUserById>>>,
  security: {
    mfaVerified: boolean;
    mfaEnrollmentRequired: boolean;
  },
) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    subscriptionStatus: user.subscriptionStatus,
    emailVerified: user.emailVerified === "true",
    mfaVerified: security.mfaVerified,
    mfaEnrollmentRequired: security.mfaEnrollmentRequired,
  };
}

/**
 * Session-support routes only.
 *
 * Credential, registration, recovery, verification, and MFA endpoints live in
 * auth-hardening.ts and secure-registration.ts. Keeping a second implementation
 * here made route order a security control and allowed future refactors to
 * accidentally reactivate weaker password and MFA behavior.
 */
export function registerAuthRoutes(app: Express): void {
  app.post("/api/auth/logout", (req: Request, res: Response) => {
    req.session.destroy((error) => {
      if (error) {
        captureException(error, "auth.logout");
        return res.status(500).json({ error: "Logout failed" });
      }
      res.clearCookie("vg.sid", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
      });
      return res.json({ success: true });
    });
  });

  app.get("/api/auth/me", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const user = await getUserById(userId);
      if (!user) {
        req.session.destroy(() => {});
        return res.status(401).json({ error: "Invalid session" });
      }

      // Load MFA state so a server restart or session refresh cannot leave the
      // client guessing which setup gate applies. Do not return token, reset,
      // Stripe-customer, or other internal user columns.
      const mfa = await getMfaStatus(user.id);
      if (mfa.enabled && req.session.mfaVerified !== true) {
        req.session.destroy(() => {});
        return res.status(401).json({
          error: "Sign in again to verify multi-factor authentication",
          code: "MFA_REAUTH_REQUIRED",
        });
      }

      // A factor that was re-enrolled or disabled since this session was
      // created no longer backs it, so the session is revoked rather than
      // silently carried forward.
      if (
        req.session.mfaFactorVersion !== undefined &&
        req.session.mfaFactorVersion !== mfa.factorVersion
      ) {
        req.session.destroy(() => {});
        return res.status(401).json({
          error: "Multi-factor configuration changed; sign in again",
          code: "MFA_REAUTH_REQUIRED",
        });
      }

      const mfaEnrollmentRequired =
        mfaRequiredForRole(user.role) && !mfa.enabled;
      const mfaVerified =
        mfa.enabled
          ? req.session.mfaVerified === true
          : !mfaEnrollmentRequired;
      const sessionChanged =
        req.session.mfaVerified !== mfaVerified ||
        req.session.mfaEnrollmentRequired !== mfaEnrollmentRequired;
      req.session.mfaVerified = mfaVerified;
      req.session.mfaEnrollmentRequired = mfaEnrollmentRequired;
      if (sessionChanged) {
        await new Promise<void>((resolve, reject) => {
          req.session.save((error) => (error ? reject(error) : resolve()));
        });
      }

      const security = {
        mfaConfigured: mfa.configured,
        mfaEnabled: mfa.enabled,
        mfaVerified,
        mfaEnrollmentRequired,
      };
      return res.json({
        user: publicUser(user, security),
        security,
      });
    } catch (error) {
      captureException(error, "route.auth.me");
      return res.status(500).json({ error: "Failed to get user" });
    }
  });

  app.get(
    "/api/users",
    requireAdminOrDeveloper,
    async (_req: Request, res: Response) => {
      try {
        const allUsers = await db
          .select({
            id: usersTable.id,
            username: usersTable.username,
            email: usersTable.email,
            role: usersTable.role,
            createdAt: usersTable.createdAt,
          })
          .from(usersTable);
        return res.json({ users: allUsers });
      } catch (error) {
        captureException(error, "route.users.list");
        return res.status(500).json({ error: "Failed to fetch users" });
      }
    },
  );
}
