import crypto from "node:crypto";
import type { Request } from "express";
import { db } from "../db";
import { actionEvents, outboundLinkEvents } from "@shared/schema";
import type { ActionEventInput } from "@shared/action-contracts";
import { getSessionUserId } from "../routes/auth";
import { captureException } from "../lib/observability";

function hashIp(ip: string | undefined): string | null {
  if (!ip) return null;
  return crypto.createHash("sha256").update(ip).digest("hex");
}

/**
 * Stable per-browser key for unauthenticated traffic. We prefer the
 * client-supplied `x-anonymous-key` (a uuid persisted in localStorage)
 * because it survives IP changes. As a fallback we hash IP + UA so
 * server-only tracking still gets a usable bucket without storing raw
 * identifiers.
 */
export function getAnonymousKey(req: Request): string {
  const header = req.header("x-anonymous-key");
  if (header && header.length > 0 && header.length <= 200) {
    return header;
  }
  return crypto
    .createHash("sha256")
    .update(`${req.ip ?? "unknown"}:${req.header("user-agent") ?? "unknown"}`)
    .digest("hex");
}

export interface RecordActionEventResult {
  id: string;
}

export async function recordActionEvent(
  req: Request,
  input: ActionEventInput,
): Promise<RecordActionEventResult | null> {
  try {
    const requestId = (req as Request & { requestId?: string }).requestId;
    const [event] = await db
      .insert(actionEvents)
      .values({
        userId: getSessionUserId(req),
        anonymousKey: getAnonymousKey(req),
        sessionId: input.sessionId ?? null,
        requestId: requestId ?? null,
        actionType: input.actionType,
        targetType: input.targetType,
        targetId: input.targetId ?? null,
        source: input.source ?? null,
        placement: input.placement ?? null,
        campaign: input.campaign ?? null,
        path: input.path ?? null,
        referrer: input.referrer ?? req.header("referer") ?? null,
        userAgent: req.header("user-agent") ?? null,
        ipHash: hashIp(req.ip ?? undefined),
        metadata: input.metadata ?? {},
      })
      .returning({ id: actionEvents.id });
    return { id: event.id };
  } catch (error) {
    // Tracking must never block primary UX. Log and move on.
    captureException(error, "action-event.service.record");
    return null;
  }
}

export interface RecordOutboundLinkInput {
  req: Request;
  actionEventId?: string | null;
  targetType: string;
  targetId?: string | null;
  destinationUrl: string;
  destinationHost: string;
  redirectStatus?: number;
  blocked?: boolean;
  blockReason?: string | null;
  placement?: string | null;
  campaign?: string | null;
}

export async function recordOutboundLinkEvent(
  input: RecordOutboundLinkInput,
): Promise<{ id: string } | null> {
  try {
    const [event] = await db
      .insert(outboundLinkEvents)
      .values({
        actionEventId: input.actionEventId ?? null,
        userId: getSessionUserId(input.req),
        anonymousKey: getAnonymousKey(input.req),
        targetType: input.targetType,
        targetId: input.targetId ?? null,
        destinationUrl: input.destinationUrl,
        destinationHost: input.destinationHost,
        redirectStatus: input.redirectStatus ?? 302,
        blocked: input.blocked ?? false,
        blockReason: input.blockReason ?? null,
        placement: input.placement ?? null,
        campaign: input.campaign ?? null,
        referrer: input.req.header("referer") ?? null,
      })
      .returning({ id: outboundLinkEvents.id });
    return { id: event.id };
  } catch (error) {
    captureException(error, "action-event.service.record-outbound");
    return null;
  }
}
