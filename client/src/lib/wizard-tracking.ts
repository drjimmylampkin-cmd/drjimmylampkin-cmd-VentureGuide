/**
 * Action-tracking helpers for the formation wizard.
 *
 * The wizard is a single large component, so the payload-building logic is
 * extracted here to keep it consistent across steps and unit-testable
 * without rendering the whole flow. All emitters delegate to trackAction()
 * so tracking stays fire-and-forget — a failed call never blocks the wizard.
 */
import { trackAction, type TrackActionInput } from "./actions";

export const WIZARD_SOURCE = "formation_wizard";

export type WizardNavAction = "wizard_next" | "wizard_back" | "wizard_complete";

export interface WizardContext {
  state?: string | null;
  addressType?: string | null;
  naicsCode?: string | null;
  emailProvider?: string | null;
  websiteBuilder?: string | null;
  bankSelected?: string | null;
}

/** Drop empty/falsey context fields so the payload only carries set values. */
function contextMetadata(ctx: WizardContext): Record<string, unknown> {
  const entries = Object.entries({
    state: ctx.state,
    addressType: ctx.addressType,
    naicsCode: ctx.naicsCode,
    emailProvider: ctx.emailProvider,
    websiteBuilder: ctx.websiteBuilder,
    bankSelected: ctx.bankSelected,
  }).filter(([, value]) => value !== undefined && value !== null && value !== "");
  return Object.fromEntries(entries);
}

/**
 * Builds the tracking payload for a wizard navigation transition
 * (`wizard_next` / `wizard_back` / `wizard_complete`), tagging it with the
 * origin step and the captured formation context.
 */
export function buildWizardNavEvent(
  actionType: WizardNavAction,
  fromStep: number,
  toStep: number,
  ctx: WizardContext = {},
): TrackActionInput {
  return {
    actionType,
    targetType: "wizard",
    targetId: String(fromStep),
    source: WIZARD_SOURCE,
    placement: `wizard_step_${fromStep}`,
    metadata: { fromStep, toStep, ...contextMetadata(ctx) },
  };
}

/**
 * Builds the tracking payload for a wizard progress save (`wizard_save`),
 * recording the step being persisted and whether the wizard is complete.
 */
export function buildWizardSaveEvent(
  step: number,
  completed: boolean,
  ctx: WizardContext = {},
): TrackActionInput {
  return {
    actionType: "wizard_save",
    targetType: "wizard",
    targetId: String(step),
    source: WIZARD_SOURCE,
    placement: `wizard_step_${step}`,
    metadata: { step, completed, ...contextMetadata(ctx) },
  };
}

/** Fire-and-forget emitter for a wizard navigation transition. */
export function trackWizardNav(
  actionType: WizardNavAction,
  fromStep: number,
  toStep: number,
  ctx: WizardContext = {},
): void {
  void trackAction(buildWizardNavEvent(actionType, fromStep, toStep, ctx));
}

/** Fire-and-forget emitter for a wizard progress save. */
export function trackWizardSave(
  step: number,
  completed: boolean,
  ctx: WizardContext = {},
): void {
  void trackAction(buildWizardSaveEvent(step, completed, ctx));
}

/**
 * Tracks a click on an affiliate partner redirect CTA inside the wizard,
 * attributing it to the partner and the step it was shown on.
 */
export function trackWizardPartnerClick(input: {
  partnerId: number;
  partnerName: string;
  category?: string;
  step: number;
}): void {
  void trackAction({
    actionType: "partner_click",
    targetType: "partner",
    targetId: String(input.partnerId),
    source: WIZARD_SOURCE,
    placement: `wizard_step_${input.step}`,
    campaign: input.category,
    metadata: { partnerName: input.partnerName, step: input.step },
  });
}

/**
 * Tracks a click on a curated external link inside the wizard (provider
 * directories, official-source lookups, business directories). The href is
 * intentionally left untouched so the destination behaviour is preserved;
 * we only record the event. `kind` groups the link by its surface
 * (e.g. "virtual_office", "directory", "source").
 */
export function trackWizardExternalLink(input: {
  url: string;
  label: string;
  step: number;
  kind: string;
}): void {
  void trackAction({
    actionType: "link_click",
    targetType: "link",
    targetId: input.label,
    source: WIZARD_SOURCE,
    placement: `wizard_step_${input.step}_${input.kind}`,
    metadata: { url: input.url, label: input.label, step: input.step, kind: input.kind },
  });
}

/**
 * Tracks a click on an internal route link inside the wizard (e.g. the
 * step-3 compliance link, the affiliate-disclaimer partner link, the
 * completion-screen navigation buttons). Pass `step` for a step-scoped
 * placement, or `placement` to override it for non-step surfaces.
 */
export function trackWizardRouteClick(input: {
  href: string;
  label: string;
  step?: number;
  placement?: string;
}): void {
  void trackAction({
    actionType: "link_click",
    targetType: "route",
    targetId: input.href,
    source: WIZARD_SOURCE,
    placement:
      input.placement ?? (input.step ? `wizard_step_${input.step}` : "wizard"),
    metadata: {
      label: input.label,
      ...(input.step ? { step: input.step } : {}),
    },
  });
}
