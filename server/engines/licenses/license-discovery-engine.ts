import {
  type LicenseDiscoveryInput,
  type LicenseDiscoveryResult,
  type LicenseRequirement,
  LicenseDiscoveryInputSchema,
} from "./license-types";

/**
 * Deterministic license discovery. Given a structured business profile it
 * classifies likely city/county/state/federal license requirements with a
 * stated confidence level. It never asserts certainty: every result carries
 * a verification warning, because licensing rules are jurisdiction-specific.
 */
export function discoverLicenseRequirements(
  input: LicenseDiscoveryInput,
): LicenseDiscoveryResult {
  const parsed = LicenseDiscoveryInputSchema.parse(input);
  const stateAbbr = parsed.stateAbbr.toUpperCase();

  const requirements: LicenseRequirement[] = [
    {
      id: "local-business-license",
      name: "Local business license",
      jurisdiction: "city",
      agency: `${parsed.city} business licensing office`,
      required: true,
      reason:
        "Most cities require a general business license or registration before operating locally.",
      confidence: "medium",
      renewalCadence: "annual",
    },
  ];

  if (parsed.sellsTaxableGoods) {
    requirements.push({
      id: "sales-tax-permit",
      name: "Sales tax permit",
      jurisdiction: "state",
      agency: `${stateAbbr} department of revenue`,
      required: true,
      reason:
        "Selling taxable goods commonly requires state sales tax registration.",
      confidence: "medium",
      renewalCadence: "varies",
    });
  }

  if (parsed.servesFood) {
    requirements.push({
      id: "food-service-permit",
      name: "Food service permit",
      jurisdiction: "county",
      agency: parsed.county
        ? `${parsed.county} health department`
        : "County health department",
      required: true,
      reason:
        "Food preparation, storage, or service generally requires health department approval.",
      confidence: "medium",
      renewalCadence: "annual",
    });
  }

  if (parsed.hasPhysicalLocation) {
    requirements.push({
      id: "zoning-occupancy",
      name: "Zoning or certificate of occupancy review",
      jurisdiction: "city",
      agency: `${parsed.city} planning or zoning office`,
      required: true,
      reason:
        "Physical locations may require zoning clearance or occupancy approval.",
      confidence: "medium",
      renewalCadence: "event-based",
    });
  }

  if (parsed.providesProfessionalServices) {
    requirements.push({
      id: "professional-license-check",
      name: "Professional license verification",
      jurisdiction: "state",
      agency: `${stateAbbr} professional licensing board`,
      required: true,
      reason:
        "Professional services may require individual or firm-level licenses.",
      confidence: "medium",
      renewalCadence: "varies",
    });
  }

  return {
    requirements,
    warnings: [
      "License discovery is jurisdiction-sensitive. Verify requirements with official city, county, state, and federal sources.",
    ],
  };
}
