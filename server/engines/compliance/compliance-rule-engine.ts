import { z } from "zod";

export const ComplianceRuleInputSchema = z.object({
  stateAbbr: z.string().length(2),
  entityType: z.enum(["llc", "corporation", "nonprofit", "partnership"]),
  formationDate: z.string().datetime().optional(),
  hasEmployees: z.boolean().default(false),
  sellsTaxableGoods: z.boolean().default(false),
  hasPhysicalLocation: z.boolean().default(false),
  industry: z.string().optional(),
});

export type ComplianceRuleInput = z.infer<typeof ComplianceRuleInputSchema>;

export interface ComplianceObligation {
  id: string;
  title: string;
  category: "formation" | "tax" | "employment" | "annual" | "license";
  required: boolean;
  dueDate?: string;
  authority: string;
  sourceUrl?: string;
  explanation: string;
  disclaimer: string;
}

export interface ComplianceRuleResult {
  stateAbbr: string;
  entityType: string;
  obligations: ComplianceObligation[];
  warnings: string[];
}

function addMonths(date: Date, months: number): Date {
  const copy = new Date(date);
  copy.setMonth(copy.getMonth() + months);
  return copy;
}

/**
 * Deterministic compliance rule evaluation. Takes structured business facts
 * and produces obligations with authority, due dates where computable, and
 * an explicit non-legal-advice disclaimer on every item. No AI is involved,
 * so the same input always yields the same obligations.
 */
export function evaluateComplianceRules(
  input: ComplianceRuleInput,
): ComplianceRuleResult {
  const parsed = ComplianceRuleInputSchema.parse(input);
  const stateAbbr = parsed.stateAbbr.toUpperCase();
  const formationDate = parsed.formationDate
    ? new Date(parsed.formationDate)
    : new Date();

  const obligations: ComplianceObligation[] = [
    {
      id: "registered-agent",
      title: "Maintain a registered agent",
      category: "formation",
      required: true,
      authority: `${stateAbbr} Secretary of State`,
      explanation:
        "Most US entities must maintain a registered agent and registered office in the formation state.",
      disclaimer:
        "This is informational and not legal advice. Confirm with the state filing office or counsel.",
    },
    {
      id: "annual-report-check",
      title: "Check annual report or periodic report requirements",
      category: "annual",
      required: true,
      dueDate: addMonths(formationDate, 12).toISOString(),
      authority: `${stateAbbr} Secretary of State`,
      explanation:
        "Most states require periodic reports, franchise filings, or entity information updates.",
      disclaimer:
        "Deadlines vary by state, entity type, and formation date. Verify against the state authority.",
    },
  ];

  if (parsed.hasEmployees) {
    obligations.push({
      id: "employment-registration",
      title: "Register for employer withholding and unemployment accounts",
      category: "employment",
      required: true,
      authority: `${stateAbbr} tax and workforce agencies`,
      explanation:
        "Businesses with employees commonly need state withholding and unemployment insurance accounts.",
      disclaimer:
        "Requirements vary by payroll structure and worker classification.",
    });
  }

  if (parsed.sellsTaxableGoods) {
    obligations.push({
      id: "sales-tax-permit",
      title: "Evaluate sales tax permit requirement",
      category: "tax",
      required: true,
      authority: `${stateAbbr} tax authority`,
      explanation:
        "Selling taxable goods or services may require sales tax registration before collecting tax.",
      disclaimer:
        "Taxability differs by product, nexus, jurisdiction, and exemptions.",
    });
  }

  if (parsed.hasPhysicalLocation) {
    obligations.push({
      id: "local-business-license",
      title: "Check city/county business license requirements",
      category: "license",
      required: true,
      authority: "Local city or county licensing office",
      explanation:
        "Local jurisdictions may require a business license, zoning approval, or occupancy permit.",
      disclaimer:
        "Local rules can change frequently and must be verified with the local office.",
    });
  }

  return {
    stateAbbr,
    entityType: parsed.entityType,
    obligations,
    warnings: [
      "Compliance engine output is informational and must be verified with official sources.",
    ],
  };
}
