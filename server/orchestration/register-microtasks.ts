import { registerMicroTask } from "./microtask-registry";
import { agentRegistry } from "../agents/agent-registry";
import {
  scoreFundingEligibility,
  type FundingEligibilityOption,
  type FundingEligibilityProfile,
} from "../engines/funding/funding-eligibility-engine";
import { discoverLicenseRequirements } from "../engines/licenses/license-discovery-engine";
import { evaluateComplianceRules } from "../engines/compliance/compliance-rule-engine";
import { buildFormationPlan } from "../engines/formation/formation-engine";
import { generateDocument } from "../engines/documents/document-engine";
import { predictWithMlService } from "../services/ml-predictor-client";

let registered = false;

function formationEntityType(value: unknown): "LLC" | "Corporation" | "Nonprofit" | "Sole Proprietorship" {
  const normalized = String(value ?? "LLC").trim().toLowerCase();
  if (normalized === "corporation" || normalized === "corp") return "Corporation";
  if (normalized === "nonprofit" || normalized === "non-profit") return "Nonprofit";
  if (normalized === "sole proprietorship" || normalized === "sole_proprietorship") {
    return "Sole Proprietorship";
  }
  return "LLC";
}

function complianceEntityType(value: unknown): "llc" | "corporation" | "nonprofit" | "partnership" {
  const normalized = String(value ?? "llc").trim().toLowerCase();
  if (normalized === "corporation" || normalized === "corp") return "corporation";
  if (normalized === "nonprofit" || normalized === "non-profit") return "nonprofit";
  if (normalized === "partnership") return "partnership";
  return "llc";
}

export function registerDefaultMicroTasks(): void {
  if (registered) return;
  registered = true;

  registerMicroTask("formation.plan", async (input) => {
    return buildFormationPlan({
      businessName: String(input.businessName ?? "VentureGuide Smoke Business"),
      stateAbbr: String(input.stateAbbr ?? "NV"),
      entityType: formationEntityType(input.entityType),
      industry: String(input.industry ?? "Professional Services"),
      owners: Array.isArray(input.owners)
        ? (input.owners as Array<{ name: string; ownershipPercent: number }>)
        : [],
    });
  });

  registerMicroTask("compliance.evaluate", async (input) => {
    return evaluateComplianceRules({
      stateAbbr: String(input.stateAbbr ?? "NV"),
      entityType: complianceEntityType(input.entityType),
      formationDate:
        typeof input.formationDate === "string" ? input.formationDate : undefined,
      hasEmployees: input.hasEmployees === true,
      sellsTaxableGoods: input.sellsTaxableGoods === true,
      hasPhysicalLocation: input.hasPhysicalLocation === true,
      industry: typeof input.industry === "string" ? input.industry : undefined,
    });
  });

  registerMicroTask("licenses.discover", async (input) => {
    return discoverLicenseRequirements({
      stateAbbr: String(input.stateAbbr ?? "NV"),
      city: String(input.city ?? "Las Vegas"),
      county: typeof input.county === "string" ? input.county : undefined,
      industry: String(input.industry ?? "Professional Services"),
      businessActivities: Array.isArray(input.businessActivities)
        ? input.businessActivities.map(String)
        : [],
      hasPhysicalLocation: input.hasPhysicalLocation === true,
      sellsTaxableGoods: input.sellsTaxableGoods === true,
      servesFood: input.servesFood === true,
      providesProfessionalServices: input.providesProfessionalServices === true,
    });
  });

  registerMicroTask("funding.eligibility.score", async (input) => {
    const profile = (input.profile ?? {}) as FundingEligibilityProfile;
    const options = (input.options ?? []) as FundingEligibilityOption[];
    if (!Array.isArray(options) || options.length === 0) {
      throw new Error(
        "funding.eligibility.score requires an `options` array of funding options.",
      );
    }
    return { scored: options.map((option) => scoreFundingEligibility(profile, option)) };
  });

  registerMicroTask("documents.generate", async (input) => {
    if (!input.template || typeof input.template !== "object") {
      throw new Error("documents.generate requires a `template` object.");
    }
    return generateDocument({
      template: input.template as Parameters<typeof generateDocument>[0]["template"],
      inputs:
        input.inputs && typeof input.inputs === "object"
          ? (input.inputs as Record<string, string>)
          : {},
    });
  });

  registerMicroTask("ai.agent.run", async (input) => {
    const agentName = String(input.agent ?? "");
    const agent = agentRegistry[agentName as keyof typeof agentRegistry];
    if (!agent) throw new Error(`Unknown AI agent: ${agentName}`);
    return agent.run(input.input ?? {});
  });

  registerMicroTask("ml.predict", async (input) => predictWithMlService(input));

  registerMicroTask("audit.record", async (input) => ({
    recorded: true,
    at: new Date().toISOString(),
    inputKeys: Object.keys(input),
  }));
}
