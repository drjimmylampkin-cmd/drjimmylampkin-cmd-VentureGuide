import { describe, expect, it } from "vitest";
import type { StateCompliance } from "@shared/schema";
import { buildStateComplianceRequirements } from "../server/engines/compliance/compliance-engine";

function makeState(overrides: Partial<StateCompliance> = {}): StateCompliance {
  return {
    id: 1,
    stateAbbr: "CA",
    stateName: "California",
    entityTypes: ["LLC", "Corporation"],
    formationFeeLlc: 70,
    formationFeeCorp: 100,
    annualReportFee: 800,
    annualReportDueDate: "April 15",
    franchiseTaxInfo: "California imposes an $800 minimum franchise tax.",
    sosUrl: "https://sos.ca.gov",
    registeredAgentCostMin: 50,
    registeredAgentCostMax: 300,
    filingSpeedDays: "5-7",
    notes: null,
    active: "true",
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as StateCompliance;
}

describe("compliance engine", () => {
  it("includes a formation filing item with verification warning", () => {
    const reqs = buildStateComplianceRequirements(makeState(), "LLC");
    const filing = reqs.find((r) => r.id === "state-formation-filing");
    expect(filing).toBeDefined();
    expect(filing?.required).toBe(true);
    expect(filing?.feeCents).toBe(7000);
    expect(filing?.warnings.some((w) => w.toLowerCase().includes("verify"))).toBe(
      true,
    );
  });

  it("selects the corporation fee when the entity type is a corporation", () => {
    const reqs = buildStateComplianceRequirements(
      makeState(),
      "Corporation",
    );
    const filing = reqs.find((r) => r.id === "state-formation-filing");
    expect(filing?.feeCents).toBe(10000);
  });

  it("includes annual report info when configured", () => {
    const reqs = buildStateComplianceRequirements(makeState(), "LLC");
    const annual = reqs.find((r) => r.id === "annual-report");
    expect(annual?.required).toBe(true);
    expect(annual?.dueDateLabel).toBe("April 15");
    expect(annual?.feeCents).toBe(80000);
  });

  it("includes franchise tax info when present", () => {
    const reqs = buildStateComplianceRequirements(makeState(), "LLC");
    const tax = reqs.find((r) => r.id === "franchise-tax");
    expect(tax).toBeDefined();
    expect(tax?.warnings.some((w) => w.toLowerCase().includes("tax"))).toBe(true);
  });

  it("omits franchise tax info when state has none", () => {
    const reqs = buildStateComplianceRequirements(
      makeState({ franchiseTaxInfo: null }),
      "LLC",
    );
    expect(reqs.find((r) => r.id === "franchise-tax")).toBeUndefined();
  });

  it("includes registered agent guidance when cost range is provided", () => {
    const reqs = buildStateComplianceRequirements(makeState(), "LLC");
    const agent = reqs.find((r) => r.id === "registered-agent");
    expect(agent).toBeDefined();
    expect(agent?.description).toContain("$50");
  });
});
