import { z } from "zod";

/**
 * Per-step Zod schemas for the formation wizard. Used by the wizard's
 * `saveProgress` boundary (server-side) and surfaced client-side via
 * the wizard context's `validateStep(step)` helper.
 *
 * The legacy server type for the wizard's `data` column was
 * `Record<string, unknown>`. These schemas tighten it up so malformed
 * payloads fail at the API boundary instead of silently corrupting
 * downstream consumers.
 */

const STATE_REF = z.object({
  name: z.string().min(1),
  abbr: z.string().length(2),
});

// Names that are short/blank fail; names that obviously suggest
// high-risk industries get flagged so the UI can warn.
const RISKY_KEYWORDS = [
  "cannabis",
  "marijuana",
  "cbd",
  "kratom",
  "firearm",
  "ammunition",
  "casino",
  "gambling",
  "adult",
  "escort",
] as const;

export const businessNameSchema = z
  .string()
  .trim()
  .min(2, "Business name must be at least 2 characters")
  .max(120, "Business name must be 120 characters or fewer")
  .refine(
    (v) => !RISKY_KEYWORDS.some((kw) => v.toLowerCase().includes(kw)),
    "Avoid names that suggest high-risk industries — they cause banking and payment-processor issues.",
  );

export const step1Schema = z.object({
  businessName: businessNameSchema,
  nameSuffix: z.string().optional(),
});
export type Step1Values = z.infer<typeof step1Schema>;

export const step3Schema = z.object({
  selectedState: STATE_REF,
});

export const step4Schema = z.object({
  addressType: z.enum(["home", "virtual_office", "registered_agent", "coworking"]),
});

export const step5Schema = z.object({
  naicsCode: z.string().regex(/^\d{6}$/, "NAICS code is a 6-digit number"),
});

export const step6Schema = z.object({
  einConfirmed: z.boolean(),
});

export const step7Schema = z.object({
  emailProvider: z.string().min(1, "Pick an email provider"),
});

export const step8Schema = z.object({
  websiteBuilder: z.string().optional(),
});

export const step9Schema = z.object({
  directoryListed: z.boolean().optional(),
});

export const step10Schema = z.object({
  bankSelected: z.string().min(1, "Pick a bank to continue"),
});

/**
 * Permissive aggregate schema for the wizard's persisted `data` column.
 * All fields optional — partial saves are normal as the user advances.
 */
export const wizardDataSchema = z.object({
  businessName: z.string().optional(),
  nameSuffix: z.string().optional(),
  selectedState: STATE_REF.nullable().optional(),
  addressType: z.string().optional(),
  naicsCode: z.string().optional(),
  einConfirmed: z.boolean().optional(),
  emailProvider: z.string().optional(),
  websiteBuilder: z.string().optional(),
  directoryListed: z.boolean().optional(),
  bankSelected: z.string().optional(),
});
export type WizardData = z.infer<typeof wizardDataSchema>;
