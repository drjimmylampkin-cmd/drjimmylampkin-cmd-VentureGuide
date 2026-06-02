import { describe, expect, it } from "vitest";
import { discoverLicenseRequirements } from "../server/engines/licenses/license-discovery-engine";

describe("discoverLicenseRequirements", () => {
  it("always includes a local business license", () => {
    const result = discoverLicenseRequirements({
      stateAbbr: "CA",
      city: "Oakland",
      industry: "retail",
    });
    expect(result.requirements.map((r) => r.id)).toContain(
      "local-business-license",
    );
  });

  it("adds a sales tax permit when the business sells taxable goods", () => {
    const result = discoverLicenseRequirements({
      stateAbbr: "CA",
      city: "Oakland",
      industry: "retail",
      sellsTaxableGoods: true,
    });
    const sales = result.requirements.find((r) => r.id === "sales-tax-permit");
    expect(sales?.jurisdiction).toBe("state");
  });

  it("uses the county health department when food is served", () => {
    const result = discoverLicenseRequirements({
      stateAbbr: "CA",
      city: "Oakland",
      county: "Alameda",
      industry: "restaurant",
      servesFood: true,
    });
    const food = result.requirements.find((r) => r.id === "food-service-permit");
    expect(food?.agency).toContain("Alameda");
  });

  it("adds zoning and professional checks from the relevant facts", () => {
    const result = discoverLicenseRequirements({
      stateAbbr: "ny",
      city: "Buffalo",
      industry: "consulting",
      hasPhysicalLocation: true,
      providesProfessionalServices: true,
    });
    const ids = result.requirements.map((r) => r.id);
    expect(ids).toContain("zoning-occupancy");
    expect(ids).toContain("professional-license-check");
  });

  it("returns a verification warning", () => {
    const result = discoverLicenseRequirements({
      stateAbbr: "CA",
      city: "Oakland",
      industry: "retail",
    });
    expect(result.warnings.length).toBeGreaterThan(0);
  });
});
