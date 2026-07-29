import type { Express, Request, Response } from "express";
import { hashPassword } from "../lib/passwords";
import { captureException } from "../lib/observability";
import { consumeSecurityTokenWithAction } from "../services/security-token-action.service";
import { recordAuthEvent } from "../services/security-token.service";
import { inspectActiveSecurityToken } from "../services/security-token-inspection.service";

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
  app.post(
    "/api/auth/admin-invitation/accept",
    async (req: Request, res: Response) => {
      const requestId = (req as Request & { requestId?: string }).requestId;
      try {
        const token =
          typeof req.body?.token === "string" ? req.body.token : "";
        const password =
          typeof req.body?.password === "string" ? req.body.password : "";
        if (!token || !password) {
          return res
            .status(400)
            .json({ error: "Invitation token and password are required" });
        }
        if (!isStrongPassword(password)) {
          return res.status(400).json({
            error:
              "Password must be at least 12 characters and contain uppercase, lowercase, a number, and a symbol",
          });
        }

        const activeInvitation = await inspectActiveSecurityToken({
          token,
          purpose: "admin_invitation",
        });
        if (!activeInvitation) {
          return res
            .status(400)
            .json({ error: "Invalid or expired administrator invitation" });
        }

        const hashedPassword = await hashPassword(password);
        const accepted = await consumeSecurityTokenWithAction({
          token,
          purpose: "admin_invitation",
          action: async (client, securityToken) => {
            const updated = await client.query<{
              id: string;
              username: string;
              email: string;
            }>(
              `
                UPDATE users
                SET password = $1,
                    email_verified = 'true',
                    role = 'admin'
                WHERE id = $2
                RETURNING id, username, email
              `,
              [hashedPassword, securityToken.userId],
            );
            const user = updated.rows[0];
            if (!user) {
              throw new Error("Invited administrator no longer exists");
            }
            await client.query(
              `
                UPDATE security_tokens
                SET revoked_at = now()
                WHERE user_id = $1
                  AND id <> $2
                  AND used_at IS NULL
                  AND revoked_at IS NULL
              `,
              [securityToken.userId, securityToken.tokenId],
            );
            if (securityToken.metadata.bootstrap === true) {
              await client.query(
                `
                  UPDATE bootstrap_state
                  SET completed_at = now(),
                      completed_by = $1,
                      metadata = metadata || $2::jsonb
                  WHERE key = 'initial_admin'
                `,
                [
                  securityToken.userId,
                  JSON.stringify({
                    status: "accepted",
                    acceptedTokenId: securityToken.tokenId,
                  }),
                ],
              );
            }
            return user;
          },
        });
        if (!accepted) {
          return res
            .status(400)
            .json({ error: "Invalid or expired administrator invitation" });
        }

        try {
          await recordAuthEvent({
            userId: accepted.token.userId,
            eventType: "initial_admin_invitation_accepted",
            requestId,
            ip: req.ip,
            userAgent: req.get("user-agent") ?? undefined,
          });
        } catch (auditError) {
          captureException(
            auditError,
            "auth.admin-invitation.audit-event",
            { requestId, userId: accepted.token.userId },
          );
        }

        return res.json({
          success: true,
          user: accepted.result,
          nextStep:
            "Sign in and enroll TOTP MFA before accessing privileged endpoints.",
        });
      } catch (error) {
        captureException(error, "auth.admin-invitation.accept", { requestId });
        return res
          .status(500)
          .json({ error: "Failed to accept administrator invitation" });
      }
    },
  );
}
