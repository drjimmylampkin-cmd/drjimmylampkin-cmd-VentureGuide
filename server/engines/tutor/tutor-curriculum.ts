import type { AiTutorTopic } from "@shared/ai-contracts";

export interface TutorLesson {
  id: string;
  title: string;
  objective: string;
  checkpoints: string[];
}

export const tutorCurriculum: Record<AiTutorTopic, TutorLesson[]> = {
  business_formation: [
    {
      id: "formation-basics",
      title: "Business Formation Basics",
      objective: "Understand entity types and formation sequence.",
      checkpoints: [
        "Explain LLC vs corporation at a high level",
        "Identify formation state considerations",
        "Understand the registered agent role",
      ],
    },
    {
      id: "formation-checklist",
      title: "Formation Checklist",
      objective: "Build a practical launch checklist.",
      checkpoints: [
        "Name availability",
        "State filing",
        "EIN",
        "Operating agreement or bylaws",
        "Licenses and permits",
      ],
    },
  ],
  funding: [
    {
      id: "funding-basics",
      title: "Funding Basics",
      objective: "Compare common funding categories.",
      checkpoints: [
        "Grants vs loans vs credit vs equity",
        "Eligibility requirements",
        "Application readiness checklist",
      ],
    },
  ],
  compliance: [
    {
      id: "compliance-basics",
      title: "Compliance Basics",
      objective: "Map recurring compliance responsibilities.",
      checkpoints: [
        "Annual reports",
        "Registered agent maintenance",
        "Tax registrations",
        "Licensing renewals",
      ],
    },
  ],
  documents: [
    {
      id: "document-basics",
      title: "Business Document Basics",
      objective: "Know what business documents do and when to seek review.",
      checkpoints: [
        "Operating agreements",
        "Service agreements",
        "Employment agreements",
        "Why professional review matters",
      ],
    },
  ],
  business_naming: [
    {
      id: "naming-basics",
      title: "Business Naming Basics",
      objective: "Create safer, more flexible business names.",
      checkpoints: [
        "Avoid regulated/high-risk terms",
        "Check state name availability",
        "Check trademarks",
        "Check domain availability",
      ],
    },
  ],
  tax_basics: [
    {
      id: "tax-basics",
      title: "Tax Basics",
      objective: "Understand tax setup concepts (not tax advice).",
      checkpoints: [
        "EIN",
        "State tax registration",
        "Sales tax basics",
        "Payroll tax basics",
      ],
    },
  ],
  marketing_basics: [
    {
      id: "marketing-basics",
      title: "Marketing Basics",
      objective: "Plan an early go-to-market motion.",
      checkpoints: [
        "Customer segment",
        "Value proposition",
        "Channels",
        "Offer testing",
      ],
    },
  ],
};
