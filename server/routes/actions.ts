import type { Express, Request, Response } from "express";
import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { fundingOptions, partners, resources } from "@shared/schema";
import {
  actionEventInputSchema,
  outboundRedirectQuerySchema,
  type ActionType,
  type OutboundRedirectQuery,
} from "@shared/action-contracts";
import { asyncHandler } from "../lib/async-handler";
import { sendError, sendOk } from "../lib/api-response";
import { validateBody, validateQuery } from "../middleware/validate";
import {
  recordActionEvent,
  recordOutboundLinkEvent,
} from "../services/action-event.service";
import { validateOutboundUrl } from "../engines/actions/action-engine";

async function resolveTargetUrl(
  targetType: string,
  targetId: string | undefined,
  fallbackUrl: string,
): Promise<string> {
  if (!targetId) return fallbackUrl;

  if (targetType === "partner") {
    const id = Number(targetId);
    if (Number.isInteger(id) && id > 0) {
      const [partner] = await db
        .select()
        .from(partners)
        .where(and(eq(partners.id, id), eq(partners.active, "true")))
        .limit(1);
      if (partner) return partner.affiliateUrl;
    }
  } else if (targetType === "funding_option") {
    const id = Number(targetId);
    if (Number.isInteger(id) && id > 0) {
      const [option] = await db
        .select()
        .from(fundingOptions)
        .where(and(eq(fundingOptions.id, id), eq(fundingOptions.active, "true")))
        .limit(1);
      if (option) return option.url;
    }
  } else if (targetType === "resource") {
    const id = Number(targetId);
    if (Number.isInteger(id) && id > 0) {
      const [resource] = await db
        .select()
        .from(resources)
        .where(and(eq(resources.id, id), eq(resources.active, "true")))
        .limit(1);
      if (resource) return resource.url;
    }
  }

  return fallbackUrl;
}

function inferActionType(targetType: string): ActionType {
  switch (targetType) {
    case "partner":
      return "partner_click";
    case "funding_option":
      return "funding_click";
    case "resource":
      return "resource_click";
    default:
      return "link_click";
  }
}

export function registerActionRoutes(app: Express): void {
  app.post(
    "/api/actions/track",
    validateBody(actionEventInputSchema),
    asyncHandler(async (req: Request, res: Response) => {
      const event = await recordActionEvent(req, req.body);
      if (!event) {
        // Tracking must never block UX; return ok with no id when the
        // insert failed so the client can keep going.
        sendOk(res, { id: null, accepted: false }, 202);
        return;
      }
      sendOk(res, { id: event.id, accepted: true }, 201);
    }),
  );

  app.get(
    "/api/actions/outbound",
    validateQuery(outboundRedirectQuerySchema),
    asyncHandler(async (req: Request, res: Response) => {
      const query = (req as Request & {
        validatedQuery?: OutboundRedirectQuery;
      }).validatedQuery;
      if (!query) {
        sendError(res, 400, "VALIDATION_ERROR", "Query validation failed.");
        return;
      }

      const destinationUrl = await resolveTargetUrl(
        query.targetType,
        query.targetId,
        query.url,
      );
      const safety = validateOutboundUrl(destinationUrl);
      const destinationHost = safety.host ?? "invalid";

      const action = await recordActionEvent(req, {
        actionType: inferActionType(query.targetType),
        targetType: query.targetType,
        targetId: query.targetId,
        source: query.source,
        placement: query.placement,
        campaign: query.campaign,
        metadata: { destinationUrl, destinationHost, allowed: safety.allowed },
      });

      await recordOutboundLinkEvent({
        req,
        actionEventId: action?.id ?? null,
        targetType: query.targetType,
        targetId: query.targetId ?? null,
        destinationUrl,
        destinationHost,
        blocked: !safety.allowed,
        blockReason: safety.reason ?? null,
        placement: query.placement ?? null,
        campaign: query.campaign ?? null,
      });

      if (!safety.allowed || !safety.url) {
        sendError(res, 400, "BAD_REQUEST", "Outbound link blocked", {
          reason: safety.reason,
          destinationHost,
        });
        return;
      }

      res.redirect(302, safety.url.toString());
    }),
  );
}
