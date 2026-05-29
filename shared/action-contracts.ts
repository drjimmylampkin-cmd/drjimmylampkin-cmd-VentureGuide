import { z } from "zod";

export const actionTypeSchema = z.enum([
  "button_click",
  "link_click",
  "cta_click",
  "form_submit",
  "wizard_next",
  "wizard_back",
  "wizard_save",
  "wizard_complete",
  "document_generate",
  "document_download",
  "stripe_checkout_click",
  "stripe_portal_click",
  "partner_click",
  "partner_impression",
  "funding_click",
  "resource_click",
  "tool_submit",
  "mobile_deeplink_open",
]);

export type ActionType = z.infer<typeof actionTypeSchema>;

export const targetTypeSchema = z.enum([
  "button",
  "link",
  "partner",
  "funding_option",
  "resource",
  "document",
  "template",
  "wizard",
  "stripe",
  "tool",
  "route",
  "mobile_deeplink",
  "unknown",
]);

export type TargetType = z.infer<typeof targetTypeSchema>;

export const actionEventInputSchema = z.object({
  actionType: actionTypeSchema,
  targetType: targetTypeSchema,
  targetId: z.string().max(200).optional(),
  source: z.string().max(200).optional(),
  placement: z.string().max(200).optional(),
  campaign: z.string().max(200).optional(),
  path: z.string().max(500).optional(),
  referrer: z.string().max(1000).optional(),
  sessionId: z.string().max(200).optional(),
  metadata: z.record(z.unknown()).default({}),
});

export type ActionEventInput = z.infer<typeof actionEventInputSchema>;

export const outboundRedirectQuerySchema = z.object({
  targetType: targetTypeSchema,
  targetId: z.string().max(200).optional(),
  url: z.string().url(),
  placement: z.string().max(200).optional(),
  campaign: z.string().max(200).optional(),
  source: z.string().max(200).optional(),
});

export type OutboundRedirectQuery = z.infer<typeof outboundRedirectQuerySchema>;
