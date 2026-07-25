import type { Express, Request, Response } from "express";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { users } from "@shared/schema";
import { hashPassword } from "../lib/passwords";
import { captureException } from "../lib/observability";
import {
  consumeSecurityToken,
  recordAuthEvent,
  revokeSecurityTokens,
} from "../services/security-token.service";

function isStrongPassword(password: string): boolean {
  return (
    password.length >= 12 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  );
}

export function registerAdminInvitationRoutes(app: Express): void {
  app.post("/api/auth/admin-invitation/accept", async (req: Request, res: Response) => {
    const requestId = (req as Request & { requestId?: string }).requestId;
    try {
      const token = typeof req.body?.token === "string" ? req.body.token : "";
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      if (!token || !password) {
        return res.status(400).json({ error: "Invitation token and password are required" });
      }
      if (!isStrongPassword(password)) {
        return res.status(400).json({
          error:
            "Password must be at least 12 characters and contain uppercase, lowercase, a number, and a symbol",
        });
      }

      const invitation = await consumeSecurityToken({
        token,
        purpose: "admin_invitation",
      });
      if (!invitation) {
        return res.status(400).json({ error: "Invalid or expired administrator invitation" });
      }

      const hashedPassword = await hashPassword(password);
      const [user] = await db
        .update(users)
        .set({
          password: hashedPassword,
          emailVerified: "true",
          role: "admin",
        })
        .where(eq(users.id, invitation.userId))
        .returning({ id: users.id, username: users.username, email: users.email });
      if (!user) return res.status(404).json({ error: "Invited administrator not found" });

      await revokeSecurityTokens({
        userId: invitation.userId,
        exceptTokenId: invitation.tokenId,
      });
      await recordAuthEvent({
        userId: invitation.userId,
        eventType: "initial_admin_invitation_accepted",
        requestId,
        ip: req.ip,
        userAgent: req.get("user-agent") ?? undefined,
      });

      return res.json({
        success: true,
        user,
        nextStep: "Sign in and enroll TOTP MFA before accessing privileged endpoints.",
      });
    } catch (error) {
      captureException(error, "auth.admin-invitation.accept", { requestId });
      return res.status(500).json({ error: "Failed to accept administrator invitation" });
    }
  });
}
