import { sql } from "drizzle-orm";
import { db } from "../db";
import { notificationEvents } from "@shared/schema";
import { runtimeEnv } from "../env";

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

  return db.transaction(async (tx) => {
    const [event] = await tx
      .insert(notificationEvents)
      .values({
        userId: input.userId ?? null,
        email: input.email,
        type: input.type,
        subject: input.subject,
        status: "queued",
        provider: webhookUrl ? "webhook-outbox" : "admin-review",
        metadata: input.metadata ?? null,
      })
      .returning();

    if (!webhookUrl) {
      return { status: "queued" as const, eventId: event.id, provider: "admin-review" };
    }

    const payload = {
      webhookUrl,
      notificationEventId: event.id,
      requestId: input.requestId,
      email: {
        userId: input.userId ?? null,
        email: input.email,
        type: input.type,
        subject: input.subject,
        text: input.text,
        html: input.html,
        metadata: input.metadata ?? {},
      },
    };

    await tx.execute(sql`
      INSERT INTO outbox_events (
        aggregate_type,
        aggregate_id,
        event_type,
        idempotency_key,
        payload
      ) VALUES (
        'notification_event',
        ${String(event.id)},
        'email.deliver',
        ${`email:${event.id}`},
        ${JSON.stringify(payload)}::jsonb
      )
      ON CONFLICT (idempotency_key) DO NOTHING
    `);

    return { status: "queued" as const, eventId: event.id, provider: "webhook-outbox" };
  });
}
