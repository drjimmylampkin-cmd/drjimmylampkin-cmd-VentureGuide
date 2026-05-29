/**
 * Unified click/action tracker for the web client.
 *
 * All button/link/CTA tracking should go through trackAction() so the
 * payload shape stays consistent with the /api/actions/track contract.
 * Tracking calls are intentionally non-blocking — if the network fails
 * we never block the user's primary action.
 */
import type {
  ActionType as ServerActionType,
  TargetType as ServerTargetType,
} from "../../../shared/action-contracts";

export type ActionType = ServerActionType;
export type TargetType = ServerTargetType;

export interface TrackActionInput {
  actionType: ActionType;
  targetType: TargetType;
  targetId?: string;
  source?: string;
  placement?: string;
  campaign?: string;
  metadata?: Record<string, unknown>;
}

export interface BuildOutboundUrlInput {
  targetType: TargetType;
  targetId?: string | number;
  url: string;
  placement?: string;
  campaign?: string;
  source?: string;
}

const ANON_KEY_STORAGE_KEY = "vg_anonymous_key";
const SESSION_ID_STORAGE_KEY = "vg_session_id";

function safeWindow(): Window | undefined {
  return typeof window === "undefined" ? undefined : window;
}

function safeLocalStorage(): Storage | undefined {
  try {
    return safeWindow()?.localStorage;
  } catch (error) {
    // Some privacy modes throw on storage access — fall back to ephemeral state.
    void error;
    return undefined;
  }
}

function safeSessionStorage(): Storage | undefined {
  try {
    return safeWindow()?.sessionStorage;
  } catch (error) {
    void error;
    return undefined;
  }
}

function randomId(): string {
  // crypto.randomUUID is supported in every browser this app targets
  // (Vite 7 + React 19 baseline). Throw rather than fall back to a
  // weaker RNG so we never silently emit colliding tracking ids.
  return safeWindow()!.crypto.randomUUID();
}

export function getAnonymousKey(): string {
  const storage = safeLocalStorage();
  if (!storage) return randomId();
  const existing = storage.getItem(ANON_KEY_STORAGE_KEY);
  if (existing) return existing;
  const created = randomId();
  try {
    storage.setItem(ANON_KEY_STORAGE_KEY, created);
  } catch (error) {
    // Storage quota / privacy mode — tracking must never block UX.
    void error;
  }
  return created;
}

function getSessionId(): string | undefined {
  const storage = safeSessionStorage();
  if (!storage) return undefined;
  let existing = storage.getItem(SESSION_ID_STORAGE_KEY);
  if (!existing) {
    existing = randomId();
    try {
      storage.setItem(SESSION_ID_STORAGE_KEY, existing);
    } catch (error) {
      void error;
      return undefined;
    }
  }
  return existing;
}

export async function trackAction(input: TrackActionInput): Promise<void> {
  const w = safeWindow();
  if (!w) return;

  try {
    await fetch("/api/actions/track", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "x-anonymous-key": getAnonymousKey(),
      },
      body: JSON.stringify({
        ...input,
        path: w.location?.pathname,
        referrer: w.document?.referrer || undefined,
        sessionId: getSessionId(),
        metadata: {
          ...input.metadata,
          href: w.location?.href,
        },
      }),
      keepalive: true,
    });
  } catch (error) {
    // Tracking must never block primary UX (network failures are non-fatal).
    void error;
  }
}

/**
 * Build a URL pointing at the unified /api/actions/outbound redirect so
 * external links are logged, attribution-tagged, and safety-checked
 * server-side before the user is redirected.
 */
export function buildOutboundUrl(input: BuildOutboundUrlInput): string {
  const params = new URLSearchParams({
    targetType: input.targetType,
    url: input.url,
  });
  if (input.targetId !== undefined) {
    params.set("targetId", String(input.targetId));
  }
  if (input.placement) params.set("placement", input.placement);
  if (input.campaign) params.set("campaign", input.campaign);
  if (input.source) params.set("source", input.source);
  return `/api/actions/outbound?${params.toString()}`;
}
