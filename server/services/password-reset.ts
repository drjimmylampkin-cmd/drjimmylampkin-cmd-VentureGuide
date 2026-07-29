import type { Request } from "express";
import { runtimeEnv } from "../env";
import { deliverEmail } from "./email-delivery";

export type PasswordResetDeliveryMode = "email" | "admin-review";

export function isPasswordResetDeliveryConfigured(): boolean {
  return Boolean(runtimeEnv.PASSWORD_RESET_WEBHOOK_URL?.trim());
}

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

  // Delivery is intentionally asynchronous. A queued webhook-outbox event is
  // a successful email handoff; treating every queued event as admin review
  // made configured password recovery appear broken and produced false alerts.
  if (
    !isPasswordResetDeliveryConfigured() ||
    delivery.provider !== "webhook-outbox" ||
    delivery.status === "failed"
  ) {
    return { mode: "admin-review", resetUrl };
  }

  return { mode: "email" };
}

export function isPrivilegedSupportSession(req: Request): boolean {
  const userRole = (req.session as { userRole?: string } | undefined)?.userRole;
  return userRole === "admin" || userRole === "developer";
}
