import OpenAI from "openai";
import { db } from "./db";
import { documentTemplates } from "@shared/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { structuredLog } from "./index";

let _openai: OpenAI | null = null;
function getOpenAI(): OpenAI {
  if (!_openai) {
    _openai = new OpenAI({
      apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
      baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      timeout: 30_000,
      maxRetries: 2,
    });
  }
  return _openai;
}
const openai = new Proxy({} as OpenAI, { get(_t, p) { return (getOpenAI() as any)[p]; } });

/**
 * Strip HTML tags from LLM output before storage to prevent stored XSS (M3).
 * The document generator is instructed to produce plain text only, but this
 * acts as a defence-in-depth layer in case the model ignores that instruction.
 */
function stripHtml(text: string): string {
  return text
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, "")
    .replace(/<[^>]+>/g, "");
}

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

  if (!template.active) {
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

  const rawContent = completion.choices[0]?.message?.content;
  if (!rawContent) {
    throw new Error("Failed to generate document content");
  }

  // Strip any HTML tags from LLM output before storage (M3 — stored XSS defence)
  const content = stripHtml(rawContent);

  const businessName = parsed.data.inputs["businessName"]
    || parsed.data.inputs["companyName"]
    || parsed.data.inputs["partnershipName"]
    || parsed.data.inputs["borrowerName"]
    || parsed.data.inputs["clientName"]
    || "Business";
  const title = `${template.name} - ${businessName}`;

  return { content, title };
}

async function upsertMissingTemplates(): Promise<void> {
  const NEW_TEMPLATES = [
    {
      slug: "partnership-agreement",
      name: "Partnership Agreement",
      description: "A comprehensive agreement defining partner roles, profit sharing, decision-making authority, and exit procedures for general or limited partnerships.",
      category: "Formation",
      proOnly: true,
      inputFields: [
        { name: "partnershipName", label: "Partnership Name", type: "text" as const, placeholder: "e.g., Smith & Jones Partners", required: true },
        { name: "state", label: "State of Formation", type: "text" as const, placeholder: "e.g., Texas", required: true },
        { name: "partners", label: "Partners, Roles & Ownership %", type: "textarea" as const, placeholder: "e.g., John Smith - Managing Partner - 50%\nJane Jones - Partner - 50%", required: true },
        { name: "businessPurpose", label: "Business Purpose", type: "textarea" as const, placeholder: "e.g., Marketing consulting services", required: true },
        { name: "capitalContributions", label: "Capital Contributions", type: "textarea" as const, placeholder: "e.g., John Smith - $25,000\nJane Jones - $25,000", required: true },
        { name: "profitSplit", label: "Profit/Loss Distribution", type: "text" as const, placeholder: "e.g., 50/50 or proportional to ownership", required: true },
        { name: "decisionMaking", label: "Decision-Making Authority", type: "select" as const, required: true, options: ["Equal Vote", "Majority Vote", "Managing Partner Decides"] },
        { name: "effectiveDate", label: "Effective Date", type: "text" as const, placeholder: "e.g., January 1, 2026", required: true },
      ],
      promptTemplate: `Generate a complete Partnership Agreement with the following sections:
1. Formation and Name of Partnership
2. Purpose of the Partnership
3. Principal Place of Business
4. Term of the Partnership
5. Partners and Their Contributions
6. Ownership Interests and Profit/Loss Allocation
7. Management and Decision-Making Authority
8. Partner Duties and Obligations
9. Distributions and Draws
10. Banking and Financial Records
11. Additional Partners and Transfer of Interest
12. Withdrawal and Retirement of Partners
13. Death or Incapacity of a Partner
14. Dissolution and Winding Up
15. Non-Compete and Non-Solicitation
16. Dispute Resolution
17. Governing Law
18. Signature Block

Include provisions for partner buyout rights and valuation methods.`,
    },
    {
      slug: "service-agreement",
      name: "Client Service Agreement",
      description: "A professional agreement for providing services to clients, covering scope, payment terms, liability limits, and deliverables.",
      category: "Contracts",
      proOnly: false,
      inputFields: [
        { name: "companyName", label: "Your Business Name", type: "text" as const, placeholder: "e.g., Acme Consulting LLC", required: true },
        { name: "clientName", label: "Client Name", type: "text" as const, placeholder: "e.g., XYZ Corporation", required: true },
        { name: "state", label: "Governing State", type: "text" as const, placeholder: "e.g., California", required: true },
        { name: "servicesDescription", label: "Services to be Provided", type: "textarea" as const, placeholder: "Describe the services you will deliver...", required: true },
        { name: "paymentTerms", label: "Payment Terms", type: "textarea" as const, placeholder: "e.g., $2,500/month, due Net 15", required: true },
        { name: "startDate", label: "Start Date", type: "text" as const, placeholder: "e.g., May 1, 2026", required: true },
        { name: "termLength", label: "Contract Term", type: "select" as const, required: true, options: ["Month-to-Month", "3 Months", "6 Months", "1 Year", "Custom"] },
        { name: "terminationNotice", label: "Termination Notice Period", type: "select" as const, required: true, options: ["14 days", "30 days", "60 days"] },
      ],
      promptTemplate: `Generate a complete Client Service Agreement with the following sections:
1. Parties and Recitals
2. Scope of Services
3. Term and Renewal
4. Compensation and Payment Terms
5. Late Payment and Interest
6. Client Responsibilities
7. Deliverables and Acceptance
8. Confidentiality
9. Intellectual Property Rights
10. Limitation of Liability
11. Indemnification
12. Termination and Effect of Termination
13. Independent Contractor Status
14. Force Majeure
15. Governing Law and Dispute Resolution
16. Miscellaneous (entire agreement, amendments, severability, notices)
17. Signature Block

Make the agreement balanced and fair to both parties.`,
    },
    {
      slug: "employment-agreement",
      name: "Employment Agreement",
      description: "A standard employment agreement for hiring your first employees, covering compensation, benefits, duties, and termination terms.",
      category: "Contracts",
      proOnly: true,
      inputFields: [
        { name: "companyName", label: "Company Name", type: "text" as const, placeholder: "e.g., Acme Holdings LLC", required: true },
        { name: "employeeName", label: "Employee Name", type: "text" as const, placeholder: "e.g., Jane Doe", required: true },
        { name: "jobTitle", label: "Job Title", type: "text" as const, placeholder: "e.g., Marketing Director", required: true },
        { name: "state", label: "State of Employment", type: "text" as const, placeholder: "e.g., New York", required: true },
        { name: "startDate", label: "Start Date", type: "text" as const, placeholder: "e.g., June 1, 2026", required: true },
        { name: "compensation", label: "Compensation", type: "text" as const, placeholder: "e.g., $75,000/year", required: true },
        { name: "employmentType", label: "Employment Type", type: "select" as const, required: true, options: ["Full-Time", "Part-Time", "At-Will"] },
        { name: "benefits", label: "Benefits Offered", type: "textarea" as const, placeholder: "e.g., Health insurance, 15 days PTO, 401(k)", required: false },
        { name: "jobDuties", label: "Primary Job Duties", type: "textarea" as const, placeholder: "Describe the main responsibilities...", required: true },
      ],
      promptTemplate: `Generate a complete Employment Agreement with the following sections:
1. Parties
2. Position and Duties
3. At-Will Employment Status (if applicable)
4. Compensation and Payment Schedule
5. Benefits and Perks
6. Work Schedule and Location
7. Paid Time Off and Holidays
8. Confidentiality and Trade Secrets
9. Non-Compete and Non-Solicitation (reasonable scope)
10. Intellectual Property and Work Product
11. Termination (voluntary, involuntary, cause)
12. Severance (if applicable)
13. Return of Company Property
14. Governing Law
15. Entire Agreement
16. Signature Block

Make provisions state-appropriate and include at-will employment disclaimers where standard.`,
    },
    {
      slug: "non-compete",
      name: "Non-Compete Agreement",
      description: "Protects your business by restricting employees or partners from competing directly or soliciting clients for a defined period after leaving.",
      category: "Contracts",
      proOnly: true,
      inputFields: [
        { name: "companyName", label: "Company Name", type: "text" as const, placeholder: "e.g., Acme Holdings LLC", required: true },
        { name: "individualName", label: "Individual Name", type: "text" as const, placeholder: "e.g., John Smith", required: true },
        { name: "state", label: "Governing State", type: "text" as const, placeholder: "e.g., Florida", required: true },
        { name: "relationship", label: "Relationship", type: "select" as const, required: true, options: ["Employee", "Independent Contractor", "Business Partner", "Co-Founder"] },
        { name: "restrictionPeriod", label: "Non-Compete Duration", type: "select" as const, required: true, options: ["6 months", "1 year", "2 years"] },
        { name: "geographicScope", label: "Geographic Scope", type: "text" as const, placeholder: "e.g., State of Florida or within 50 miles of company offices", required: true },
        { name: "restrictedActivities", label: "Restricted Activities", type: "textarea" as const, placeholder: "e.g., Providing competing marketing consulting services to clients in the same industry", required: true },
        { name: "effectiveDate", label: "Effective Date", type: "text" as const, placeholder: "e.g., January 1, 2026", required: true },
      ],
      promptTemplate: `Generate a complete Non-Compete Agreement with the following sections:
1. Parties and Recitals
2. Consideration
3. Non-Competition Covenant (scope, duration, geography)
4. Non-Solicitation of Clients
5. Non-Solicitation of Employees
6. Confidential Information Protection
7. Reasonableness of Restrictions
8. Remedies (injunctive relief, damages)
9. Severability and Judicial Modification
10. Waiver
11. Assignment
12. Governing Law and Jurisdiction
13. Entire Agreement
14. Signature Block

Include language about the reasonableness of restrictions to enhance enforceability. Note any state-specific limitations on non-compete enforceability.`,
    },
    {
      slug: "business-plan",
      name: "Business Plan",
      description: "A structured business plan suitable for bank loan applications, investor pitches, or internal planning — covering market analysis, financials, and strategy.",
      category: "Operations",
      proOnly: false,
      inputFields: [
        { name: "businessName", label: "Business Name", type: "text" as const, placeholder: "e.g., Acme Digital Marketing LLC", required: true },
        { name: "industry", label: "Industry", type: "text" as const, placeholder: "e.g., Digital marketing and advertising", required: true },
        { name: "location", label: "Business Location", type: "text" as const, placeholder: "e.g., Austin, Texas", required: true },
        { name: "businessDescription", label: "Business Description", type: "textarea" as const, placeholder: "What does your business do? What problem does it solve?", required: true },
        { name: "targetMarket", label: "Target Market", type: "textarea" as const, placeholder: "Who are your ideal customers?", required: true },
        { name: "productsServices", label: "Products/Services Offered", type: "textarea" as const, placeholder: "List your key offerings and pricing...", required: true },
        { name: "competitiveAdvantage", label: "Competitive Advantage", type: "textarea" as const, placeholder: "What makes you different from competitors?", required: true },
        { name: "revenueModel", label: "Revenue Model", type: "textarea" as const, placeholder: "How will you make money? e.g., Monthly retainers, project fees", required: true },
        { name: "startupCosts", label: "Estimated Startup Costs", type: "text" as const, placeholder: "e.g., $15,000", required: false },
        { name: "fundingNeeded", label: "Funding Needed (if any)", type: "text" as const, placeholder: "e.g., $50,000 SBA loan", required: false },
      ],
      promptTemplate: `Generate a complete Business Plan with the following sections:
1. Executive Summary
2. Company Description
3. Mission and Vision Statement
4. Products and Services
5. Market Analysis (industry overview, target market, market size)
6. Competitive Analysis
7. Marketing and Sales Strategy
8. Operations Plan
9. Management and Organization
10. Financial Projections (startup costs, revenue forecast, break-even analysis)
11. Funding Request (if applicable)
12. Appendix placeholder

Make the plan professional and suitable for presenting to banks or investors. Include realistic financial projections based on the information provided.`,
    },
    {
      slug: "privacy-policy",
      name: "Website Privacy Policy",
      description: "A comprehensive privacy policy for your business website covering data collection, cookies, third-party services, and user rights under US privacy laws.",
      category: "Operations",
      proOnly: false,
      inputFields: [
        { name: "businessName", label: "Business Name", type: "text" as const, placeholder: "e.g., Acme Holdings LLC", required: true },
        { name: "websiteUrl", label: "Website URL", type: "text" as const, placeholder: "e.g., www.acmeholdings.com", required: true },
        { name: "contactEmail", label: "Privacy Contact Email", type: "text" as const, placeholder: "e.g., privacy@acmeholdings.com", required: true },
        { name: "state", label: "Business State", type: "text" as const, placeholder: "e.g., California", required: true },
        { name: "dataCollected", label: "Types of Data Collected", type: "textarea" as const, placeholder: "e.g., Name, email, phone number, payment info, browsing behavior", required: true },
        { name: "thirdPartyServices", label: "Third-Party Services Used", type: "textarea" as const, placeholder: "e.g., Google Analytics, Stripe, Mailchimp", required: false },
        { name: "cookiesUsed", label: "Do You Use Cookies?", type: "select" as const, required: true, options: ["Yes - Essential & Analytics", "Yes - Essential Only", "No"] },
        { name: "sellsData", label: "Do You Sell Personal Data?", type: "select" as const, required: true, options: ["No", "Yes"] },
      ],
      promptTemplate: `Generate a complete Website Privacy Policy with the following sections:
1. Introduction and Overview
2. Information We Collect (personal info, automatically collected data)
3. How We Collect Information (forms, cookies, analytics)
4. How We Use Your Information
5. How We Share Your Information
6. Third-Party Services and Links
7. Cookies and Tracking Technologies
8. Data Security
9. Data Retention
10. Your Rights and Choices (opt-out, access, deletion)
11. California Privacy Rights (CCPA/CPRA compliance if applicable)
12. Children's Privacy (COPPA)
13. International Users
14. Changes to This Policy
15. Contact Information

Make the policy state-appropriate. If California, include full CCPA/CPRA provisions.`,
    },
    {
      slug: "terms-of-service",
      name: "Website Terms of Service",
      description: "Standard terms of service for your business website or app, covering acceptable use, liability limits, intellectual property, and dispute resolution.",
      category: "Operations",
      proOnly: false,
      inputFields: [
        { name: "businessName", label: "Business Name", type: "text" as const, placeholder: "e.g., Acme Holdings LLC", required: true },
        { name: "websiteUrl", label: "Website/App URL", type: "text" as const, placeholder: "e.g., www.acmeholdings.com", required: true },
        { name: "state", label: "Governing State", type: "text" as const, placeholder: "e.g., Delaware", required: true },
        { name: "serviceDescription", label: "What Does Your Site/App Do?", type: "textarea" as const, placeholder: "e.g., Provides online marketing tools and analytics dashboard", required: true },
        { name: "hasUserAccounts", label: "User Accounts Required?", type: "select" as const, required: true, options: ["Yes", "No"] },
        { name: "hasPayments", label: "Does It Accept Payments?", type: "select" as const, required: true, options: ["Yes", "No"] },
        { name: "contactEmail", label: "Contact Email", type: "text" as const, placeholder: "e.g., legal@acmeholdings.com", required: true },
      ],
      promptTemplate: `Generate complete Website Terms of Service with the following sections:
1. Acceptance of Terms
2. Description of Service
3. User Accounts and Registration (if applicable)
4. Acceptable Use Policy
5. Prohibited Conduct
6. Intellectual Property Rights
7. User-Generated Content (if applicable)
8. Payment Terms and Billing (if applicable)
9. Refund and Cancellation Policy (if applicable)
10. Disclaimer of Warranties
11. Limitation of Liability
12. Indemnification
13. Termination
14. Governing Law and Dispute Resolution
15. Arbitration Clause
16. Severability
17. Changes to Terms
18. Contact Information

Tailor sections based on whether the service has user accounts and payments.`,
    },
    {
      slug: "employee-handbook",
      name: "Employee Handbook",
      description: "A foundational employee handbook covering workplace policies, benefits, code of conduct, and legal compliance for small businesses.",
      category: "Operations",
      proOnly: true,
      inputFields: [
        { name: "companyName", label: "Company Name", type: "text" as const, placeholder: "e.g., Acme Holdings LLC", required: true },
        { name: "state", label: "Primary State of Operations", type: "text" as const, placeholder: "e.g., Texas", required: true },
        { name: "employeeCount", label: "Approximate Employee Count", type: "select" as const, required: true, options: ["1-10", "11-25", "26-50", "50+"] },
        { name: "workSchedule", label: "Standard Work Schedule", type: "text" as const, placeholder: "e.g., Monday-Friday, 9 AM - 5 PM", required: true },
        { name: "ptoPolicy", label: "PTO/Vacation Policy", type: "textarea" as const, placeholder: "e.g., 15 days PTO, 5 sick days, 10 holidays", required: true },
        { name: "remotePolicy", label: "Remote Work Policy", type: "select" as const, required: true, options: ["Fully In-Office", "Hybrid", "Fully Remote", "Flexible"] },
        { name: "dressCode", label: "Dress Code", type: "select" as const, required: true, options: ["Business Formal", "Business Casual", "Casual", "No Dress Code"] },
        { name: "benefits", label: "Benefits Offered", type: "textarea" as const, placeholder: "e.g., Health insurance, 401(k), gym membership", required: false },
      ],
      promptTemplate: `Generate a complete Employee Handbook with the following chapters:
1. Welcome and Company Overview
2. Employment Policies (at-will, equal opportunity, ADA compliance)
3. Hiring and Onboarding Process
4. Work Schedule and Attendance
5. Remote/Hybrid Work Policy
6. Compensation and Pay Schedule
7. Benefits Overview
8. Time Off (PTO, sick leave, holidays, FMLA)
9. Code of Conduct and Professional Standards
10. Dress Code
11. Communication and Technology Use
12. Anti-Harassment and Anti-Discrimination Policy
13. Health and Safety
14. Disciplinary Procedures
15. Resignation and Termination
16. Confidentiality and Company Property
17. Acknowledgment of Receipt (signature page)

Include relevant state and federal employment law references. Scale policies to the company size.`,
    },
    {
      slug: "invoice-template",
      name: "Professional Invoice",
      description: "A clean, professional invoice for billing clients, with line items, payment terms, and your business branding details.",
      category: "Operations",
      proOnly: false,
      inputFields: [
        { name: "businessName", label: "Your Business Name", type: "text" as const, placeholder: "e.g., Acme Consulting LLC", required: true },
        { name: "businessAddress", label: "Your Business Address", type: "text" as const, placeholder: "e.g., 123 Main St, Suite 100, Austin, TX 78701", required: true },
        { name: "businessEmail", label: "Your Business Email", type: "text" as const, placeholder: "e.g., billing@acmeconsulting.com", required: true },
        { name: "clientName", label: "Client Name", type: "text" as const, placeholder: "e.g., XYZ Corporation", required: true },
        { name: "clientAddress", label: "Client Address", type: "text" as const, placeholder: "e.g., 456 Oak Ave, Dallas, TX 75201", required: false },
        { name: "invoiceNumber", label: "Invoice Number", type: "text" as const, placeholder: "e.g., INV-001", required: true },
        { name: "invoiceDate", label: "Invoice Date", type: "text" as const, placeholder: "e.g., April 1, 2026", required: true },
        { name: "lineItems", label: "Line Items (Description - Amount)", type: "textarea" as const, placeholder: "e.g., Website Design - $3,000\nSEO Setup - $1,500\nContent Writing (5 articles) - $750", required: true },
        { name: "paymentTerms", label: "Payment Terms", type: "select" as const, required: true, options: ["Due on Receipt", "Net 15", "Net 30", "Net 60"] },
        { name: "paymentMethods", label: "Accepted Payment Methods", type: "text" as const, placeholder: "e.g., Bank transfer, check, PayPal", required: false },
      ],
      promptTemplate: `Generate a clean, professional invoice document with:
1. Business letterhead section (company name, address, email)
2. Invoice number and date
3. Bill To section (client details)
4. Itemized table of services/products with descriptions and amounts
5. Subtotal
6. Tax line (placeholder for applicable tax)
7. Total Due
8. Payment terms and due date
9. Payment instructions/methods
10. Thank you note
11. Late payment policy (1.5% monthly interest after due date)

Format the invoice clearly with proper alignment. Use plain text formatting that's clean and easy to read.`,
    },
    {
      slug: "promissory-note",
      name: "Promissory Note",
      description: "A legally structured IOU document for business loans between parties, specifying repayment terms, interest rates, and default provisions.",
      category: "Finance",
      proOnly: true,
      inputFields: [
        { name: "lenderName", label: "Lender Name", type: "text" as const, placeholder: "e.g., John Smith or ABC Lending LLC", required: true },
        { name: "borrowerName", label: "Borrower Name", type: "text" as const, placeholder: "e.g., Acme Holdings LLC", required: true },
        { name: "state", label: "Governing State", type: "text" as const, placeholder: "e.g., New York", required: true },
        { name: "principalAmount", label: "Loan Amount", type: "text" as const, placeholder: "e.g., $25,000", required: true },
        { name: "interestRate", label: "Annual Interest Rate", type: "text" as const, placeholder: "e.g., 6% or 0% (interest-free)", required: true },
        { name: "repaymentSchedule", label: "Repayment Schedule", type: "select" as const, required: true, options: ["Monthly Installments", "Quarterly Installments", "Lump Sum at Maturity", "Interest-Only with Balloon"] },
        { name: "maturityDate", label: "Maturity Date", type: "text" as const, placeholder: "e.g., December 31, 2028", required: true },
        { name: "collateral", label: "Collateral (if any)", type: "text" as const, placeholder: "e.g., None (unsecured) or Business equipment", required: false },
      ],
      promptTemplate: `Generate a complete Promissory Note with the following sections:
1. Promise to Pay (principal amount, date)
2. Interest Rate and Calculation
3. Payment Schedule and Amounts
4. Prepayment Rights
5. Late Payment and Default
6. Acceleration Clause
7. Security/Collateral (if applicable)
8. Waiver of Presentment
9. Governing Law
10. Severability
11. Attorneys' Fees
12. Signature Block (Borrower)

Include amortization details based on the repayment schedule. Make the note enforceable under the specified state law.`,
    },
    {
      slug: "equity-agreement",
      name: "Simple Equity Agreement",
      description: "A straightforward agreement for bringing on equity partners or investors, defining ownership percentages, vesting, and governance rights.",
      category: "Finance",
      proOnly: true,
      inputFields: [
        { name: "companyName", label: "Company Name", type: "text" as const, placeholder: "e.g., Acme Tech LLC", required: true },
        { name: "state", label: "State of Formation", type: "text" as const, placeholder: "e.g., Delaware", required: true },
        { name: "investorName", label: "Investor/Partner Name", type: "text" as const, placeholder: "e.g., Jane Doe", required: true },
        { name: "investmentAmount", label: "Investment Amount", type: "text" as const, placeholder: "e.g., $50,000", required: true },
        { name: "equityPercentage", label: "Equity Percentage Granted", type: "text" as const, placeholder: "e.g., 15%", required: true },
        { name: "vestingSchedule", label: "Vesting Schedule", type: "select" as const, required: true, options: ["Immediate (fully vested)", "1-year cliff, 4-year vesting", "2-year vesting, quarterly", "Custom"] },
        { name: "votingRights", label: "Voting Rights", type: "select" as const, required: true, options: ["Full voting rights", "Limited voting rights", "No voting rights (silent partner)"] },
        { name: "effectiveDate", label: "Effective Date", type: "text" as const, placeholder: "e.g., May 1, 2026", required: true },
      ],
      promptTemplate: `Generate a complete Simple Equity Agreement with the following sections:
1. Parties and Recitals
2. Investment and Consideration
3. Equity Interest and Ownership Percentage
4. Vesting Schedule (if applicable)
5. Capital Account
6. Voting Rights and Governance
7. Distributions and Profit Sharing
8. Transfer Restrictions (right of first refusal)
9. Tag-Along and Drag-Along Rights
10. Anti-Dilution Provisions
11. Representations and Warranties
12. Buyback/Redemption Rights
13. Confidentiality
14. Governing Law
15. Dispute Resolution
16. Signature Block

Keep the agreement simple and readable while including standard investor protections.`,
    },
  ];

  for (const template of NEW_TEMPLATES) {
    const [existing] = await db.select({ id: documentTemplates.id })
      .from(documentTemplates)
      .where(eq(documentTemplates.slug, template.slug))
      .limit(1);
    if (!existing) {
      await db.insert(documentTemplates).values(template).onConflictDoNothing();
      structuredLog({ level: "info", source: "documents", message: `Upserted missing document template: ${template.name}` });
    }
  }
}

export async function seedDocumentTemplates(): Promise<void> {
  const existing = await db.select({ id: documentTemplates.id }).from(documentTemplates).limit(1);
  if (existing.length > 0) {
    await upsertMissingTemplates();
    return;
  }

  structuredLog({ level: "info", source: "documents", message: "Seeding document templates..." });

  const templates = [
    {
      slug: "operating-agreement",
      name: "LLC Operating Agreement",
      description: "A comprehensive operating agreement for your LLC that outlines ownership structure, management responsibilities, profit distribution, and member rights.",
      category: "Formation",
      proOnly: false,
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
      proOnly: true,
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
      proOnly: true,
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
      proOnly: true,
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

  structuredLog({ level: "info", source: "documents", message: `Seeded ${templates.length} document templates` });

  await upsertMissingTemplates();
}
