import type { StateCompliance } from "@shared/schema";

export interface ComplianceRequirement {
  id: string;
  title: string;
  description: string;
  required: boolean;
  dueDateLabel?: string | null;
  feeCents?: number | null;
  sourceUrl?: string | null;
  warnings: string[];
}

const VERIFY_WARNING =
  "Verify fees, deadlines, and filing instructions with the official state site before submitting.";

const TAX_WARNING =
  "Tax obligations depend on your specific facts. Confirm with a qualified tax professional.";

function dollarsToCents(value: number | null | undefined): number | null {
  if (typeof value !== "number" || Number.isNaN(value)) return null;
  return Math.round(value * 100);
}

export function buildStateComplianceRequirements(
  state: StateCompliance,
  entityType: string,
): ComplianceRequirement[] {
  const normalized = entityType.toLowerCase();
  const isCorp = normalized.includes("corp");
  const formationFee = isCorp
    ? state.formationFeeCorp
    : state.formationFeeLlc;

  const requirements: ComplianceRequirement[] = [
    {
      id: "state-formation-filing",
      title: `${state.stateName} formation filing`,
      description: `File formation documents with the ${state.stateName} Secretary of State or equivalent agency.`,
      required: true,
      feeCents: dollarsToCents(formationFee ?? null),
      sourceUrl: state.sosUrl,
      warnings: [VERIFY_WARNING],
    },
    {
      id: "annual-report",
      title: "Annual report or periodic report",
      description: state.annualReportDueDate
        ? `Track the periodic report due date: ${state.annualReportDueDate}.`
        : "Track periodic reporting requirements for this state.",
      required: Boolean(
        state.annualReportDueDate || state.annualReportFee,
      ),
      dueDateLabel: state.annualReportDueDate ?? null,
      feeCents: dollarsToCents(state.annualReportFee ?? null),
      sourceUrl: state.sosUrl,
      warnings: [
        "State reporting deadlines may change without notice. Reconfirm before relying on this reminder.",
      ],
    },
  ];

  if (state.franchiseTaxInfo) {
    requirements.push({
      id: "franchise-tax",
      title: "Franchise tax or state tax review",
      description: state.franchiseTaxInfo,
      required: true,
      sourceUrl: state.sosUrl,
      warnings: [TAX_WARNING],
    });
  }

  if (state.registeredAgentCostMin || state.registeredAgentCostMax) {
    const min = state.registeredAgentCostMin ?? null;
    const max = state.registeredAgentCostMax ?? null;
    const range =
      min !== null && max !== null
        ? `$${min}–$${max}/yr`
        : min !== null
          ? `from $${min}/yr`
          : max !== null
            ? `up to $${max}/yr`
            : "varies";
    requirements.push({
      id: "registered-agent",
      title: "Maintain a registered agent",
      description: `Maintain a registered agent with a ${state.stateName} address. Typical commercial agent cost: ${range}.`,
      required: !normalized.includes("sole"),
      sourceUrl: state.sosUrl,
      warnings: [
        "Registered agent fees vary by provider. Pricing shown is a typical range, not a quote.",
      ],
    });
  }

  return requirements;
}
