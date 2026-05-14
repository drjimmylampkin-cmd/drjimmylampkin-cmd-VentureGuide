import { randomBytes } from "crypto";
import { db } from "../db";
import { users } from "@shared/schema";
import { eq } from "drizzle-orm";
import { deliverEmail } from "./email-delivery";
import { runtimeEnv } from "../env";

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
  const token = randomBytes(32).toString("hex");
  const expiry = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const verificationUrl = buildEmailVerificationUrl(token, origin);

  await db
    .update(users)
    .set({
      emailVerificationToken: token,
      emailVerificationExpiry: expiry,
      emailVerified: "false",
    })
    .where(eq(users.id, userId));

  const result = await deliverEmail({
    userId,
    email,
    type: "email_verification",
    subject: "Verify your VentureGuide email",
    text: `Verify your VentureGuide email: ${verificationUrl}`,
    metadata: { verificationUrl },
    requestId,
  });

  return {
    token,
    verificationUrl,
    delivery: result.status === "sent" && (runtimeEnv.EMAIL_DELIVERY_WEBHOOK_URL || runtimeEnv.PASSWORD_RESET_WEBHOOK_URL)
      ? "email"
      : "admin-review",
  };
}
