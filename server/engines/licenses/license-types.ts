import { z } from "zod";

export const LicenseDiscoveryInputSchema = z.object({
  stateAbbr: z.string().length(2),
  city: z.string().min(1),
  county: z.string().optional(),
  industry: z.string().min(1),
  businessActivities: z.array(z.string()).default([]),
  hasPhysicalLocation: z.boolean().default(false),
  sellsTaxableGoods: z.boolean().default(false),
  servesFood: z.boolean().default(false),
  providesProfessionalServices: z.boolean().default(false),
});

export type LicenseDiscoveryInput = z.infer<typeof LicenseDiscoveryInputSchema>;

export interface LicenseRequirement {
  id: string;
  name: string;
  jurisdiction: "federal" | "state" | "county" | "city";
  agency: string;
  required: boolean;
  reason: string;
  sourceUrl?: string;
  estimatedFee?: number;
  renewalCadence?: string;
  confidence: "low" | "medium" | "high";
}

export interface LicenseDiscoveryResult {
  requirements: LicenseRequirement[];
  warnings: string[];
}
