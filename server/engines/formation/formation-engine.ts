import { z } from "zod";

export const formationInputSchema = z.object({
  businessName: z.string().min(2).max(200),
  stateAbbr: z
    .string()
    .length(2)
    .transform((value) => value.toUpperCase()),
  entityType: z.enum(["LLC", "Corporation", "Nonprofit", "Sole Proprietorship"]),
  industry: z.string().min(2).max(200),
  owners: z
    .array(
      z.object({
        name: z.string().min(1),
        ownershipPercent: z.number().min(0).max(100),
      }),
    )
    .default([]),
});

export type FormationInput = z.infer<typeof formationInputSchema>;

export interface FormationChecklistItem {
  id: string;
  title: string;
  description: string;
  required: boolean;
  source: "system" | "state_profile";
}

export interface FormationPlan {
  title: string;
  businessName: string;
  stateAbbr: string;
  entityType: FormationInput["entityType"];
  industry: string;
  checklist: FormationChecklistItem[];
  warnings: string[];
  disclaimer: string;
}

const DISCLAIMER =
  "This launch plan is operational guidance only and is not legal, tax, or accounting advice. " +
  "Always verify state-specific requirements against official sources before filing.";

export function buildFormationPlan(input: FormationInput): FormationPlan {
  const warnings: string[] = [];

  if (input.owners.length > 0) {
    const total = input.owners.reduce(
      (sum, owner) => sum + owner.ownershipPercent,
      0,
    );
    if (Math.abs(total - 100) > 0.01) {
      warnings.push("Owner percentages do not total 100%.");
    }
  }

  if (input.entityType === "Sole Proprietorship") {
    warnings.push(
      "Sole proprietorships may not require state entity formation, but local licensing and tax registration may still apply.",
    );
  }

  const requiresEntity = input.entityType !== "Sole Proprietorship";

  const checklist: FormationChecklistItem[] = [
    {
      id: "name-search",
      title: "Check business name availability",
      description: `Search the ${input.stateAbbr} Secretary of State database to confirm "${input.businessName}" is available before filing.`,
      required: true,
      source: "system",
    },
    {
      id: "registered-agent",
      title: "Designate a registered agent",
      description:
        "Choose an eligible registered agent with a physical address in the formation state.",
      required: requiresEntity,
      source: "system",
    },
    {
      id: "formation-filing",
      title: "Prepare and file formation document",
      description:
        input.entityType === "Corporation"
          ? "Prepare and file articles or certificate of incorporation per state instructions."
          : input.entityType === "Nonprofit"
            ? "Prepare and file articles of incorporation for a nonprofit per state instructions."
            : "Prepare and file articles or certificate of formation per state instructions.",
      required: requiresEntity,
      source: "system",
    },
    {
      id: "ein",
      title: "Apply for an EIN",
      description:
        "Apply with the IRS after formation if needed for banking, payroll, tax, or entity operations.",
      required: true,
      source: "system",
    },
    {
      id: "governance",
      title: "Prepare internal governance documents",
      description:
        input.entityType === "Corporation"
          ? "Prepare bylaws, initial resolutions, and shareholder records."
          : input.entityType === "Nonprofit"
            ? "Prepare bylaws and a board governance policy."
            : input.entityType === "LLC"
              ? "Prepare an operating agreement covering ownership, management, and distributions."
              : "Document the working arrangement between the owner and the business.",
      required: requiresEntity,
      source: "system",
    },
    {
      id: "licenses",
      title: "Check licenses and local permits",
      description: `Review ${input.stateAbbr}, county, city, and ${input.industry}-specific licensing requirements.`,
      required: true,
      source: "system",
    },
    {
      id: "banking",
      title: "Open a business bank account",
      description:
        "Open a dedicated business bank account using the EIN and formation documents to separate personal and business finances.",
      required: true,
      source: "system",
    },
  ];

  return {
    title: `${input.businessName} ${input.entityType} Launch Plan`,
    businessName: input.businessName,
    stateAbbr: input.stateAbbr,
    entityType: input.entityType,
    industry: input.industry,
    checklist,
    warnings,
    disclaimer: DISCLAIMER,
  };
}
