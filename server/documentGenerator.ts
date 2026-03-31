import OpenAI from "openai";
import { db } from "./db";
import { documentTemplates } from "@shared/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const DOCUMENT_SYSTEM_PROMPT = `You are a professional business document generator for VentureGuide, a business formation platform. You create well-structured, professional business documents based on the provided template instructions and user inputs.

Rules:
1. Generate complete, properly formatted documents ready for use
2. Use clear section headers, numbered articles/sections where appropriate
3. Include all standard clauses expected in the document type
4. Use formal legal language but keep it readable
5. Fill in all user-provided details accurately
6. Include placeholder text like "[DATE]" or "[SIGNATURE]" where signatures or dates are needed
7. Do NOT include any markdown formatting — output plain text with clear section headers
8. Do NOT include any disclaimer — the system will add one automatically`;

const generateDocumentInputSchema = z.object({
  templateSlug: z.string().min(1),
  inputs: z.record(z.string()),
});

export type GenerateDocumentInput = z.infer<typeof generateDocumentInputSchema>;

export async function generateDocument(input: GenerateDocumentInput): Promise<{ content: string; title: string }> {
  const parsed = generateDocumentInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(`Invalid input: ${parsed.error.issues.map(i => i.message).join(", ")}`);
  }

  const [template] = await db.select().from(documentTemplates)
    .where(eq(documentTemplates.slug, parsed.data.templateSlug))
    .limit(1);

  if (!template) {
    throw new Error("Document template not found");
  }

  if (template.active !== "true") {
    throw new Error("Document template is not available");
  }

  const requiredFields = template.inputFields.filter(f => f.required);
  for (const field of requiredFields) {
    if (!parsed.data.inputs[field.name] || parsed.data.inputs[field.name].trim() === "") {
      throw new Error(`Missing required field: ${field.label}`);
    }
  }

  const inputSummary = template.inputFields
    .map(f => `${f.label}: ${parsed.data.inputs[f.name] || "Not provided"}`)
    .join("\n");

  const userPrompt = `${template.promptTemplate}

User-provided information:
${inputSummary}

Generate the complete document now.`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4.1",
    messages: [
      { role: "system", content: DOCUMENT_SYSTEM_PROMPT },
      { role: "user", content: userPrompt },
    ],
    max_tokens: 4096,
    temperature: 0.3,
  });

  const content = completion.choices[0]?.message?.content;
  if (!content) {
    throw new Error("Failed to generate document content");
  }

  const businessName = parsed.data.inputs["businessName"] || parsed.data.inputs["companyName"] || "Business";
  const title = `${template.name} - ${businessName}`;

  return { content, title };
}

export async function seedDocumentTemplates(): Promise<void> {
  const existing = await db.select({ id: documentTemplates.id }).from(documentTemplates).limit(1);
  if (existing.length > 0) return;

  console.log("Seeding document templates...");

  const templates = [
    {
      slug: "operating-agreement",
      name: "LLC Operating Agreement",
      description: "A comprehensive operating agreement for your LLC that outlines ownership structure, management responsibilities, profit distribution, and member rights.",
      category: "Formation",
      proOnly: "false",
      inputFields: [
        { name: "businessName", label: "LLC Name", type: "text" as const, placeholder: "e.g., Acme Holdings LLC", required: true },
        { name: "state", label: "State of Formation", type: "text" as const, placeholder: "e.g., Wyoming", required: true },
        { name: "formationDate", label: "Date of Formation", type: "text" as const, placeholder: "e.g., January 15, 2026", required: true },
        { name: "members", label: "Member Names & Ownership %", type: "textarea" as const, placeholder: "e.g., John Smith - 60%\nJane Doe - 40%", required: true },
        { name: "managementType", label: "Management Type", type: "select" as const, required: true, options: ["Member-Managed", "Manager-Managed"] },
        { name: "businessPurpose", label: "Business Purpose", type: "textarea" as const, placeholder: "e.g., General business consulting and management services", required: true },
        { name: "registeredAgent", label: "Registered Agent Name", type: "text" as const, placeholder: "e.g., Northwest Registered Agent", required: false },
        { name: "initialCapital", label: "Initial Capital Contributions", type: "textarea" as const, placeholder: "e.g., John Smith - $10,000\nJane Doe - $5,000", required: false },
      ],
      promptTemplate: `Generate a complete LLC Operating Agreement with the following sections:
1. Formation and Name
2. Purpose of the Company
3. Principal Office and Registered Agent
4. Members and Ownership Interests
5. Management Structure (member-managed or manager-managed as specified)
6. Capital Contributions
7. Allocation of Profits and Losses
8. Distributions
9. Meetings and Voting
10. Transfer of Membership Interests
11. Dissolution
12. Amendments
13. Governing Law
14. Signature Block

Make the document state-specific where applicable. Include standard protective clauses for limited liability.`,
    },
    {
      slug: "corporate-bylaws",
      name: "Corporate Bylaws",
      description: "Complete corporate bylaws defining your corporation's internal governance rules, officer duties, shareholder rights, and meeting procedures.",
      category: "Formation",
      proOnly: "true",
      inputFields: [
        { name: "companyName", label: "Corporation Name", type: "text" as const, placeholder: "e.g., Acme Corp Inc.", required: true },
        { name: "state", label: "State of Incorporation", type: "text" as const, placeholder: "e.g., Delaware", required: true },
        { name: "incorporationDate", label: "Date of Incorporation", type: "text" as const, placeholder: "e.g., March 1, 2026", required: true },
        { name: "directors", label: "Initial Directors", type: "textarea" as const, placeholder: "e.g., John Smith\nJane Doe\nBob Wilson", required: true },
        { name: "officers", label: "Officers & Titles", type: "textarea" as const, placeholder: "e.g., John Smith - President/CEO\nJane Doe - Secretary\nBob Wilson - Treasurer", required: true },
        { name: "sharesAuthorized", label: "Authorized Shares", type: "text" as const, placeholder: "e.g., 10,000,000 shares of common stock", required: true },
        { name: "fiscalYear", label: "Fiscal Year End", type: "select" as const, required: true, options: ["December 31", "March 31", "June 30", "September 30"] },
        { name: "principalOffice", label: "Principal Office Address", type: "text" as const, placeholder: "e.g., 123 Business Ave, Suite 100, City, State ZIP", required: false },
      ],
      promptTemplate: `Generate complete Corporate Bylaws with the following articles:
Article I - Offices
Article II - Shareholders (meetings, quorum, voting, proxies)
Article III - Board of Directors (number, election, meetings, powers, committees)
Article IV - Officers (titles, duties, removal, compensation)
Article V - Stock (certificates, transfers, record date)
Article VI - Indemnification
Article VII - Books and Records
Article VIII - Fiscal Year
Article IX - Amendments
Article X - Miscellaneous Provisions

Include standard corporate governance provisions appropriate for the state of incorporation.`,
    },
    {
      slug: "independent-contractor",
      name: "Independent Contractor Agreement",
      description: "A professional agreement for hiring independent contractors, covering scope of work, payment terms, intellectual property rights, and confidentiality.",
      category: "Contracts",
      proOnly: "true",
      inputFields: [
        { name: "companyName", label: "Your Company Name", type: "text" as const, placeholder: "e.g., Acme Holdings LLC", required: true },
        { name: "contractorName", label: "Contractor Name", type: "text" as const, placeholder: "e.g., Jane Doe / Doe Consulting LLC", required: true },
        { name: "state", label: "Governing State", type: "text" as const, placeholder: "e.g., California", required: true },
        { name: "scopeOfWork", label: "Scope of Work", type: "textarea" as const, placeholder: "Describe the services the contractor will provide...", required: true },
        { name: "compensation", label: "Compensation Terms", type: "textarea" as const, placeholder: "e.g., $5,000/month, Net 30 payment terms", required: true },
        { name: "startDate", label: "Start Date", type: "text" as const, placeholder: "e.g., April 1, 2026", required: true },
        { name: "endDate", label: "End Date (or Ongoing)", type: "text" as const, placeholder: "e.g., December 31, 2026 or Ongoing", required: true },
        { name: "terminationNotice", label: "Termination Notice Period", type: "select" as const, required: true, options: ["14 days", "30 days", "60 days", "90 days"] },
      ],
      promptTemplate: `Generate a complete Independent Contractor Agreement with the following sections:
1. Parties and Recitals
2. Services and Scope of Work
3. Term and Termination
4. Compensation and Payment Terms
5. Independent Contractor Status (IRS classification provisions)
6. Confidentiality and Non-Disclosure
7. Intellectual Property and Work Product
8. Non-Solicitation
9. Insurance and Liability
10. Indemnification
11. Representations and Warranties
12. Governing Law and Dispute Resolution
13. Miscellaneous (entire agreement, amendments, severability, waiver)
14. Signature Block

Emphasize the independent contractor classification to prevent misclassification issues.`,
    },
    {
      slug: "nda",
      name: "Non-Disclosure Agreement (NDA)",
      description: "A mutual or one-way NDA to protect confidential business information when discussing partnerships, hiring, or business deals.",
      category: "Contracts",
      proOnly: "true",
      inputFields: [
        { name: "disclosingParty", label: "Disclosing Party Name", type: "text" as const, placeholder: "e.g., Acme Holdings LLC", required: true },
        { name: "receivingParty", label: "Receiving Party Name", type: "text" as const, placeholder: "e.g., XYZ Ventures Inc.", required: true },
        { name: "state", label: "Governing State", type: "text" as const, placeholder: "e.g., New York", required: true },
        { name: "ndaType", label: "NDA Type", type: "select" as const, required: true, options: ["Mutual (Both Parties)", "One-Way (Disclosing to Receiving)"] },
        { name: "purpose", label: "Purpose of Disclosure", type: "textarea" as const, placeholder: "e.g., Exploring a potential business partnership in the technology sector", required: true },
        { name: "duration", label: "Confidentiality Period", type: "select" as const, required: true, options: ["1 year", "2 years", "3 years", "5 years", "Indefinite"] },
        { name: "effectiveDate", label: "Effective Date", type: "text" as const, placeholder: "e.g., April 1, 2026", required: true },
      ],
      promptTemplate: `Generate a complete Non-Disclosure Agreement with the following sections:
1. Parties and Effective Date
2. Purpose of Agreement
3. Definition of Confidential Information
4. Obligations of Receiving Party
5. Exclusions from Confidential Information
6. Term and Duration of Obligations
7. Return or Destruction of Information
8. Remedies (injunctive relief provisions)
9. No License or Rights Granted
10. No Obligation to Proceed
11. Governing Law and Jurisdiction
12. Miscellaneous (entire agreement, amendments, severability, assignment)
13. Signature Block

If mutual NDA, make obligations reciprocal for both parties.`,
    },
  ];

  for (const template of templates) {
    await db.insert(documentTemplates).values(template).onConflictDoNothing();
  }

  console.log(`Seeded ${templates.length} document templates`);
}
