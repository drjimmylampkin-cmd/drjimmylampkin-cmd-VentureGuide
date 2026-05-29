import { describe, expect, it } from "vitest";
import {
  buildFormationPlan,
  formationInputSchema,
} from "../server/engines/formation/formation-engine";

describe("formation engine", () => {
  it("builds a formation checklist for an LLC", () => {
    const plan = buildFormationPlan({
      businessName: "Acme Labs",
      stateAbbr: "DE",
      entityType: "LLC",
      industry: "Software",
      owners: [{ name: "Founder", ownershipPercent: 100 }],
    });

    expect(plan.businessName).toBe("Acme Labs");
    expect(plan.stateAbbr).toBe("DE");
    expect(plan.entityType).toBe("LLC");
    expect(plan.warnings).toEqual([]);
    expect(plan.checklist.length).toBeGreaterThanOrEqual(5);

    const ids = plan.checklist.map((item) => item.id);
    expect(ids).toContain("name-search");
    expect(ids).toContain("registered-agent");
    expect(ids).toContain("formation-filing");
    expect(ids).toContain("ein");
    expect(ids).toContain("licenses");
  });

  it("warns when owner percentages do not total 100", () => {
    const plan = buildFormationPlan({
      businessName: "Acme Labs",
      stateAbbr: "CA",
      entityType: "LLC",
      industry: "Software",
      owners: [{ name: "Founder", ownershipPercent: 80 }],
    });

    expect(plan.warnings).toContain("Owner percentages do not total 100%.");
  });

  it("marks state filing as not required for sole proprietorships", () => {
    const plan = buildFormationPlan({
      businessName: "Solo Co",
      stateAbbr: "TX",
      entityType: "Sole Proprietorship",
      industry: "Consulting",
      owners: [],
    });

    const filing = plan.checklist.find((item) => item.id === "formation-filing");
    expect(filing?.required).toBe(false);
    expect(plan.warnings.some((w) => w.toLowerCase().includes("sole"))).toBe(
      true,
    );
  });

  it("includes a disclaimer with every plan and upper-cases state via the schema", () => {
    const parsed = formationInputSchema.parse({
      businessName: "Test Co",
      stateAbbr: "ny",
      entityType: "Corporation",
      industry: "Retail",
      owners: [],
    });
    const plan = buildFormationPlan(parsed);

    expect(plan.stateAbbr).toBe("NY");
    expect(plan.disclaimer.toLowerCase()).toContain("not legal");
  });

  it("rejects invalid state abbreviations via the input schema", () => {
    const result = formationInputSchema.safeParse({
      businessName: "Test",
      stateAbbr: "ZZZ",
      entityType: "LLC",
      industry: "Tech",
    });
    expect(result.success).toBe(false);
  });

  it("requires a valid entity type", () => {
    const result = formationInputSchema.safeParse({
      businessName: "Test",
      stateAbbr: "CA",
      entityType: "WidgetCo",
      industry: "Tech",
    });
    expect(result.success).toBe(false);
  });
});
