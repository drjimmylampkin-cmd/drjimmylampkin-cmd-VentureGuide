import type { Request } from "express";
import { runtimeEnv } from "../env";

export type PasswordResetDeliveryMode = "email" | "admin-review";

function normalizeBaseUrl(origin?: string): string {
  const configuredBase = runtimeEnv.PASSWORD_RESET_BASE_URL?.trim();
  const fallbackBase = origin?.trim() || "http://localhost:5000";
  return (configuredBase || fallbackBase).replace(/\/$/, "");
}

export function buildPasswordResetUrl(token: string, origin?: string): string {
  const baseUrl = normalizeBaseUrl(origin);
  return `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`;
}

export async function deliverPasswordResetEmail({
  email,
  token,
  origin,
  requestId,
}: {
  email: string;
  token: string;
  origin?: string;
  requestId?: string;
}): Promise<{ mode: PasswordResetDeliveryMode; resetUrl?: string }> {
  const resetUrl = buildPasswordResetUrl(token, origin);
  const webhookUrl = runtimeEnv.PASSWORD_RESET_WEBHOOK_URL?.trim();

  if (!webhookUrl) {
    return { mode: "admin-review", resetUrl };
  }

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(requestId ? { "X-Request-Id": requestId } : {}),
    },
    body: JSON.stringify({
      type: "password_reset",
      email,
      resetUrl,
    }),
  });

  if (!response.ok) {
    throw new Error(
      `Password reset delivery failed with status ${response.status}`,
    );
  }

  return { mode: "email" };
}

export function isPrivilegedSupportSession(req: Request): boolean {
  const userRole = (req.session as { userRole?: string } | undefined)?.userRole;
  return userRole === "admin" || userRole === "developer";
}
