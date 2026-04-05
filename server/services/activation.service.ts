/**
 * Activation metrics service.
 *
 * Tracks the user activation funnel:
 *   registration → wizard_completed → first_document → first_conversation → upgraded
 *
 * These events drive the growth engine's upsell and retention logic.
 */
import { db } from "../db";
import { activationEvents, users } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import { structuredLog } from "../index";

export type ActivationEventName =
  | "registered"
  | "email_verified"
  | "wizard_completed"
  | "first_conversation"
  | "first_document"
  | "first_name_generated"
  | "upgraded"
  | "downgraded"
  | "login";

/**
 * Record an activation event for a user.
 * Safe to call from any route handler — errors are caught and logged without throwing.
 */
export async function trackActivation(
  userId: string,
  event: ActivationEventName | string,
  metadata?: Record<string, unknown>
): Promise<void> {
  try {
    await db.insert(activationEvents).values({ userId, event, metadata: metadata ?? null });

    // Mark first_value_at timestamp when the user generates their first document or conversation
    if (event === "first_document" || event === "first_conversation") {
      await db
        .update(users)
        .set({ firstValueAt: sql`COALESCE(first_value_at, CURRENT_TIMESTAMP)` })
        .where(eq(users.id, userId));
    }
  } catch (err) {
    structuredLog({ level: "warn", source: "activation", message: "Failed to track activation event", event, userId, error: String(err) });
  }
}
