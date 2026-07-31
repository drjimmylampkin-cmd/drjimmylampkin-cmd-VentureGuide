import { describe, expect, it } from "vitest";
import {
  evaluateComplianceRules,
} from "../server/engines/compliance/compliance-rule-engine";

describe("evaluateComplianceRules", () => {
  it("always returns the baseline registered-agent and annual-report obligations", () => {
    const result = evaluateComplianceRules({
      stateAbbr: "wy",
      entityType: "llc",
    });
    const ids = result.obligations.map((o) => o.id);
    expect(ids).toContain("registered-agent");
    expect(ids).toContain("annual-report-check");
  });

  it("uppercases the state abbreviation in output", () => {
    const result = evaluateComplianceRules({ stateAbbr: "ca", entityType: "llc" });
    expect(result.stateAbbr).toBe("CA");
  });

  it("adds employment, tax, and license obligations from the facts", () => {
    const result = evaluateComplianceRules({
      stateAbbr: "TX",
      entityType: "corporation",
      hasEmployees: true,
      sellsTaxableGoods: true,
      hasPhysicalLocation: true,
    });
    const ids = result.obligations.map((o) => o.id);
    expect(ids).toContain("employment-registration");
    expect(ids).toContain("sales-tax-permit");
    expect(ids).toContain("local-business-license");
  });

  it("computes an annual report due date one year after formation", () => {
    const result = evaluateComplianceRules({
      stateAbbr: "DE",
      entityType: "llc",
      formationDate: "2026-01-01T00:00:00.000Z",
    });
    const annual = result.obligations.find((o) => o.id === "annual-report-check");
    expect(annual?.dueDate?.startsWith("2027-01-01")).toBe(true);
  });

  it("omits the annual report due date when no formation date is known", () => {
    const result = evaluateComplianceRules({
      stateAbbr: "DE",
      entityType: "llc",
    });
    const annual = result.obligations.find((o) => o.id === "annual-report-check");
    expect(annual?.dueDate).toBeUndefined();
    expect(annual?.disclaimer).toMatch(/no formation date/i);
    expect(result.warnings.join(" ")).toMatch(/no formation date/i);
  });

  it("treats a local business license as a jurisdiction-specific check, not a requirement", () => {
    const result = evaluateComplianceRules({
      stateAbbr: "TX",
      entityType: "llc",
      hasPhysicalLocation: true,
    });
    const license = result.obligations.find(
      (o) => o.id === "local-business-license",
    );
    expect(license?.required).toBe(false);
    expect(license?.explanation).toMatch(/depends on the specific city and county/i);
  });

  it("attaches a disclaimer to every obligation and a verification warning", () => {
    const result = evaluateComplianceRules({ stateAbbr: "NY", entityType: "llc" });
    for (const obligation of result.obligations) {
      expect(obligation.disclaimer.length).toBeGreaterThan(0);
    }
    expect(result.warnings.length).toBeGreaterThan(0);
  });
});
