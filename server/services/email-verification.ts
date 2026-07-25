import { deliverEmail } from "./email-delivery";
import { runtimeEnv } from "../env";
import { issueSecurityToken } from "./security-token.service";

function normalizeBaseUrl(origin?: string): string {
  const fallback = origin?.trim() || "http://localhost:5000";
  return fallback.replace(/\/$/, "");
}

export function buildEmailVerificationUrl(token: string, origin?: string): string {
  return `${normalizeBaseUrl(origin)}/verify-email?token=${encodeURIComponent(token)}`;
}

export async function issueEmailVerification({
  userId,
  email,
  origin,
  requestId,
}: {
  userId: string;
  email: string;
  origin?: string;
  requestId?: string;
}): Promise<{ token: string; verificationUrl: string; delivery: "email" | "admin-review" }> {
  const issued = await issueSecurityToken({
    userId,
    purpose: "email_verification",
    expiresInMs: 24 * 60 * 60_000,
    metadata: { email },
  });
  const verificationUrl = buildEmailVerificationUrl(issued.token, origin);

  await deliverEmail({
    userId,
    email,
    type: "email_verification",
    subject: "Verify your VentureGuide email",
    text: `Verify your VentureGuide email: ${verificationUrl}`,
    metadata: {
      verificationUrl,
      tokenId: issued.tokenId,
      expiresAt: issued.expiresAt.toISOString(),
    },
    requestId,
  });

  return {
    token: issued.token,
    verificationUrl,
    delivery:
      runtimeEnv.EMAIL_DELIVERY_WEBHOOK_URL || runtimeEnv.PASSWORD_RESET_WEBHOOK_URL
        ? "email"
        : "admin-review",
  };
}
