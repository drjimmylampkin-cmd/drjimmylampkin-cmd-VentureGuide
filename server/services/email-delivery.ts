import { db } from "../db";
import { notificationEvents } from "@shared/schema";
import { runtimeEnv } from "../env";
import { eq } from "drizzle-orm";

export type EmailType =
  | "email_verification"
  | "password_reset"
  | "compliance_reminder"
  | "launch_package"
  | "handoff_request";

export interface EmailDeliveryInput {
  userId?: string | null;
  email: string;
  type: EmailType;
  subject: string;
  text: string;
  html?: string;
  metadata?: Record<string, unknown>;
  requestId?: string;
}

export async function deliverEmail(input: EmailDeliveryInput): Promise<{
  status: "sent" | "queued" | "failed";
  eventId: number;
  provider?: string;
}> {
  const webhookUrl =
    input.type === "password_reset"
      ? runtimeEnv.PASSWORD_RESET_WEBHOOK_URL?.trim()
      : runtimeEnv.EMAIL_DELIVERY_WEBHOOK_URL?.trim() ||
        runtimeEnv.PASSWORD_RESET_WEBHOOK_URL?.trim();

  const [event] = await db
    .insert(notificationEvents)
    .values({
      userId: input.userId ?? null,
      email: input.email,
      type: input.type,
      subject: input.subject,
      status: webhookUrl ? "queued" : "queued",
      provider: webhookUrl ? "webhook" : "admin-review",
      metadata: input.metadata ?? null,
    })
    .returning();

  if (!webhookUrl) {
    return { status: "queued", eventId: event.id, provider: "admin-review" };
  }

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(input.requestId ? { "X-Request-Id": input.requestId } : {}),
      },
      body: JSON.stringify(input),
    });

    if (!response.ok) {
      throw new Error(`Email delivery failed with status ${response.status}`);
    }

    await db
      .update(notificationEvents)
      .set({ status: "sent", sentAt: new Date() })
      .where(eq(notificationEvents.id, event.id));

    return { status: "sent", eventId: event.id, provider: "webhook" };
  } catch (error) {
    await db
      .update(notificationEvents)
      .set({
        status: "failed",
        error: error instanceof Error ? error.message : String(error),
      })
      .where(eq(notificationEvents.id, event.id));
    throw error;
  }
}
