/**
 * Mobile action tracker.
 *
 * Mirrors client/src/lib/actions.ts so the same /api/actions/track
 * contract serves web and mobile. Tracking is fire-and-forget so a
 * failed network call cannot block the user's primary action.
 */
import { API_BASE_URL } from "./api";

export type MobileActionType =
  | "button_click"
  | "link_click"
  | "cta_click"
  | "form_submit"
  | "mobile_deeplink_open"
  | "wizard_next"
  | "wizard_back"
  | "wizard_save"
  | "wizard_complete"
  | "document_generate"
  | "document_download"
  | "tool_submit";

export type MobileTargetType =
  | "button"
  | "link"
  | "mobile_deeplink"
  | "wizard"
  | "document"
  | "tool"
  | "route"
  | "unknown";

export interface TrackMobileActionInput {
  actionType: MobileActionType;
  targetType: MobileTargetType;
  targetId?: string;
  source?: string;
  placement?: string;
  campaign?: string;
  metadata?: Record<string, unknown>;
}

let cachedAnonymousKey: string | null = null;

function generateAnonymousKey(): string {
  if (cachedAnonymousKey) return cachedAnonymousKey;
  cachedAnonymousKey = `mobile-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}`;
  return cachedAnonymousKey;
}

export async function trackMobileAction(
  input: TrackMobileActionInput,
): Promise<void> {
  try {
    await fetch(`${API_BASE_URL}/api/actions/track`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-anonymous-key": generateAnonymousKey(),
      },
      body: JSON.stringify({
        ...input,
        source: input.source ?? "mobile",
        metadata: {
          platform: "mobile",
          ...input.metadata,
        },
      }),
    });
  } catch (error) {
    // Mobile tracking must never block the user's action.
    void error;
  }
}
