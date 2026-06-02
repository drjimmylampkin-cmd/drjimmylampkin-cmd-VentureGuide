import { z } from "zod";

export const FormationFilingRequestSchema = z.object({
  userId: z.string().min(1),
  packageId: z.number().int().positive(),
  stateAbbr: z.string().length(2),
  entityType: z.enum(["llc", "corporation", "nonprofit", "partnership"]),
  legalName: z.string().min(2),
  principalAddress: z.object({
    line1: z.string().min(1),
    line2: z.string().optional(),
    city: z.string().min(1),
    state: z.string().length(2),
    postalCode: z.string().min(3),
    country: z.string().default("US"),
  }),
  registeredAgent: z.object({
    name: z.string().min(1),
    addressLine1: z.string().min(1),
    addressLine2: z.string().optional(),
    city: z.string().min(1),
    state: z.string().length(2),
    postalCode: z.string().min(3),
  }),
  organizers: z
    .array(
      z.object({
        name: z.string().min(1),
        email: z.string().email().optional(),
      }),
    )
    .min(1),
});

export type FormationFilingRequest = z.infer<typeof FormationFilingRequestSchema>;

export type FormationFilingStatus =
  | "draft"
  | "queued"
  | "submitted"
  | "accepted"
  | "rejected"
  | "requires_manual_review"
  | "failed";

export interface FormationFilingResult {
  provider: string;
  status: FormationFilingStatus;
  externalFilingId?: string;
  confirmationNumber?: string;
  receiptUrl?: string;
  warnings: string[];
  rawResponse?: Record<string, unknown>;
}
