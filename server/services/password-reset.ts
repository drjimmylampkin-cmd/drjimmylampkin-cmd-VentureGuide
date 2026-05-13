import type { Request } from "express";
import { runtimeEnv } from "../env";
import { deliverEmail } from "./email-delivery";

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
  const delivery = await deliverEmail({
    email,
    type: "password_reset",
    subject: "Reset your VentureGuide password",
    text: `Reset your VentureGuide password: ${resetUrl}`,
    metadata: { resetUrl },
    requestId,
  });

  if (delivery.status !== "sent" || !runtimeEnv.PASSWORD_RESET_WEBHOOK_URL) {
    return { mode: "admin-review", resetUrl };
  }

  return { mode: "email" };
}

export function isPrivilegedSupportSession(req: Request): boolean {
  const userRole = (req.session as { userRole?: string } | undefined)?.userRole;
  return userRole === "admin" || userRole === "developer";
}
