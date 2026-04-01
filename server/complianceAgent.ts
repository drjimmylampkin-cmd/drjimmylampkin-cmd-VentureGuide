import OpenAI from "openai";
import { db } from "./db";
import { stateCompliance } from "@shared/schema";
import { sql, eq } from "drizzle-orm";
import { z } from "zod";

let openaiClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (openaiClient) return openaiClient;

  const apiKey = process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY (or AI_INTEGRATIONS_OPENAI_API_KEY) is required to run compliance agent");
  }

  openaiClient = new OpenAI({
    apiKey,
    baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  });
  return openaiClient;
}

const US_STATE_ABBRS = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA",
  "HI","ID","IL","IN","IA","KS","KY","LA","ME","MD",
  "MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC",
  "SD","TN","TX","UT","VT","VA","WA","WV","WI","WY",
] as const;

const COMPLIANCE_AGENT_PROMPT = `You are a business compliance research AI agent for VentureGuide, a business formation platform. Your job is to research and compile accurate state-by-state compliance data for LLC and Corporation formation in all 50 US states.

For each state, provide:
- stateAbbr: Two-letter state abbreviation (e.g., "DE")
- stateName: Full state name (e.g., "Delaware")
- entityTypes: Array of supported entity types, always include ["LLC", "Corporation"]
- formationFeeLlc: LLC formation/filing fee in dollars (integer, no cents)
- formationFeeCorp: Corporation formation/filing fee in dollars (integer, no cents)
- annualReportFee: Annual report filing fee in dollars (0 if no annual report required)
- annualReportDueDate: When the annual report is due (e.g., "Anniversary of formation", "April 15", "By March 1", "Biennial - odd years")
- franchiseTaxInfo: Description of franchise tax if applicable, or "None" if no franchise tax
- sosUrl: The official Secretary of State (or equivalent) business filing website URL
- registeredAgentCostMin: Typical minimum cost for registered agent service in dollars per year
- registeredAgentCostMax: Typical maximum cost for registered agent service in dollars per year
- filingSpeedDays: Typical processing time (e.g., "3-5 business days", "7-10 business days")
- notes: One brief note about what makes this state notable for business formation (max 150 chars)

Requirements:
- Include ALL 50 US states
- Fees must be current and accurate integers (no decimals)
- URLs must be real, working Secretary of State or equivalent agency websites
- Annual report due dates should be clear and specific
- Franchise tax info should mention the amount or formula if applicable
- Registered agent costs should reflect typical market rates ($50-$300/yr range)
- Filing speed should reflect standard (non-expedited) processing times

Return ONLY a valid JSON array of 50 objects, no other text or formatting.`;

type StateAbbr = typeof US_STATE_ABBRS[number];

const stateComplianceSchema = z.object({
  stateAbbr: z.string().length(2).refine(
    (val): val is StateAbbr => (US_STATE_ABBRS as readonly string[]).includes(val),
    { message: "Invalid state abbreviation" }
  ),
  stateName: z.string().min(1).max(100),
  entityTypes: z.array(z.string().min(1)).min(1),
  formationFeeLlc: z.number().int().min(0).max(2000),
  formationFeeCorp: z.number().int().min(0).max(2000),
  annualReportFee: z.number().int().min(0).max(1000),
  annualReportDueDate: z.string().min(1).max(200).refine(
    (val) => {
      const validPatterns = [
        /^(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}/i,
        /anniversary/i,
        /biennial/i,
        /^(By|Before|Due)\s/i,
        /\d{1,2}(st|nd|rd|th)\s+(month|day)/i,
        /^(No annual report|None|Not required)/i,
        /for\s+(LLC|Corp)/i,
        /^(Varies|varies)/,
        /\d+\s+(business\s+)?days?/i,
        /quarter/i,
      ];
      return validPatterns.some(p => p.test(val));
    },
    { message: "Annual report due date must follow a recognized date pattern (e.g., 'March 1', 'Anniversary of formation', 'Biennial')" }
  ),
  franchiseTaxInfo: z.string().min(1).max(500),
  sosUrl: z.string().url().startsWith("http"),
  registeredAgentCostMin: z.number().int().min(0).max(500),
  registeredAgentCostMax: z.number().int().min(0).max(500),
  filingSpeedDays: z.string().min(1).max(100),
  notes: z.string().min(1).max(200),
});

type StateComplianceData = z.infer<typeof stateComplianceSchema>;

export async function runComplianceAgent(): Promise<{ added: number; errors: string[] }> {
  const errors: string[] = [];

  const openai = getOpenAIClient();
  const response = await openai.chat.completions.create({
    model: "gpt-4.1",
    messages: [
      { role: "system", content: COMPLIANCE_AGENT_PROMPT },
      { role: "user", content: "Generate the complete state compliance data for all 50 US states now. Return only the JSON array." },
    ],
    max_tokens: 16000,
    temperature: 0.2,
  });

  const rawContent = response.choices[0]?.message?.content?.trim();
  if (!rawContent) {
    throw new Error("No response from AI model");
  }

  let parsed: unknown;
  try {
    const jsonStr = rawContent.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    parsed = JSON.parse(jsonStr);
  } catch (e) {
    throw new Error(`Failed to parse AI response as JSON: ${(e as Error).message}`);
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("AI response was not a non-empty array");
  }

  const seenStates = new Set<string>();
  const validEntries: StateComplianceData[] = [];

  for (const item of parsed) {
    if (typeof item !== "object" || item === null) {
      errors.push("Non-object entry skipped");
      continue;
    }

    const result = stateComplianceSchema.safeParse(item);
    if (!result.success) {
      const snippet = JSON.stringify(item).substring(0, 80);
      errors.push(`Invalid entry skipped: ${snippet} — ${result.error.issues[0]?.message}`);
      continue;
    }

    const entry = result.data;

    if (seenStates.has(entry.stateAbbr)) {
      errors.push(`Duplicate state skipped: ${entry.stateAbbr}`);
      continue;
    }

    if (entry.registeredAgentCostMin > entry.registeredAgentCostMax) {
      errors.push(`Invalid agent cost range for ${entry.stateAbbr}: min > max`);
      continue;
    }

    seenStates.add(entry.stateAbbr);
    validEntries.push(entry);
  }

  if (validEntries.length < 45) {
    throw new Error(`Only ${validEntries.length} valid state entries produced — minimum 45 required`);
  }

  await db.transaction(async (tx) => {
    await tx.update(stateCompliance).set({ active: "false" });

    for (const entry of validEntries) {
      const existing = await tx.select({ id: stateCompliance.id })
        .from(stateCompliance)
        .where(eq(stateCompliance.stateAbbr, entry.stateAbbr))
        .limit(1);

      if (existing.length > 0) {
        await tx.update(stateCompliance)
          .set({
            stateName: entry.stateName,
            entityTypes: entry.entityTypes,
            formationFeeLlc: entry.formationFeeLlc,
            formationFeeCorp: entry.formationFeeCorp,
            annualReportFee: entry.annualReportFee,
            annualReportDueDate: entry.annualReportDueDate,
            franchiseTaxInfo: entry.franchiseTaxInfo,
            sosUrl: entry.sosUrl,
            registeredAgentCostMin: entry.registeredAgentCostMin,
            registeredAgentCostMax: entry.registeredAgentCostMax,
            filingSpeedDays: entry.filingSpeedDays,
            notes: entry.notes,
            active: "true",
            updatedAt: sql`CURRENT_TIMESTAMP`,
          })
          .where(eq(stateCompliance.stateAbbr, entry.stateAbbr));
      } else {
        await tx.insert(stateCompliance).values({
          stateAbbr: entry.stateAbbr,
          stateName: entry.stateName,
          entityTypes: entry.entityTypes,
          formationFeeLlc: entry.formationFeeLlc,
          formationFeeCorp: entry.formationFeeCorp,
          annualReportFee: entry.annualReportFee,
          annualReportDueDate: entry.annualReportDueDate,
          franchiseTaxInfo: entry.franchiseTaxInfo,
          sosUrl: entry.sosUrl,
          registeredAgentCostMin: entry.registeredAgentCostMin,
          registeredAgentCostMax: entry.registeredAgentCostMax,
          filingSpeedDays: entry.filingSpeedDays,
          notes: entry.notes,
          active: "true",
        });
      }
    }
  });

  return { added: validEntries.length, errors };
}

export async function seedStateCompliance(): Promise<void> {
  const existing = await db.select({ id: stateCompliance.id }).from(stateCompliance).limit(1);
  if (existing.length > 0) {
    return;
  }

  const seedData: Omit<typeof stateCompliance.$inferInsert, "id" | "createdAt" | "updatedAt">[] = [
    { stateAbbr: "AL", stateName: "Alabama", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 200, formationFeeCorp: 200, annualReportFee: 0, annualReportDueDate: "No annual report required", franchiseTaxInfo: "Business Privilege Tax based on net worth ($100 minimum)", sosUrl: "https://www.sos.alabama.gov/business-entities", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "No annual report filing requirement for LLCs", active: "true" },
    { stateAbbr: "AK", stateName: "Alaska", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 250, formationFeeCorp: 250, annualReportFee: 100, annualReportDueDate: "January 2 of each year", franchiseTaxInfo: "None", sosUrl: "https://www.commerce.alaska.gov/web/cbpl/corporations", registeredAgentCostMin: 100, registeredAgentCostMax: 250, filingSpeedDays: "10-15 business days", notes: "No state income tax or franchise tax", active: "true" },
    { stateAbbr: "AZ", stateName: "Arizona", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 50, formationFeeCorp: 60, annualReportFee: 0, annualReportDueDate: "No annual report for LLCs", franchiseTaxInfo: "None", sosUrl: "https://azcc.gov/divisions/corporations", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-10 business days", notes: "One of the lowest LLC formation fees in the US", active: "true" },
    { stateAbbr: "AR", stateName: "Arkansas", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 45, formationFeeCorp: 45, annualReportFee: 150, annualReportDueDate: "May 1 of each year", franchiseTaxInfo: "Franchise Tax based on outstanding capital stock ($150 minimum)", sosUrl: "https://www.sos.arkansas.gov/business-commercial-services-bcs", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "3-5 business days", notes: "Very affordable formation fees", active: "true" },
    { stateAbbr: "CA", stateName: "California", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 70, formationFeeCorp: 100, annualReportFee: 20, annualReportDueDate: "Anniversary month of formation (biennial for LLCs)", franchiseTaxInfo: "Minimum $800/year franchise tax for LLCs and Corps", sosUrl: "https://www.sos.ca.gov/business-programs/business-entities", registeredAgentCostMin: 50, registeredAgentCostMax: 250, filingSpeedDays: "5-7 business days", notes: "Mandatory $800/year franchise tax — high ongoing cost", active: "true" },
    { stateAbbr: "CO", stateName: "Colorado", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 50, formationFeeCorp: 50, annualReportFee: 10, annualReportDueDate: "Anniversary month of formation", franchiseTaxInfo: "None", sosUrl: "https://www.sos.state.co.us/biz/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "Low formation and annual report fees", active: "true" },
    { stateAbbr: "CT", stateName: "Connecticut", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 120, formationFeeCorp: 250, annualReportFee: 80, annualReportDueDate: "Anniversary month of formation", franchiseTaxInfo: "Business Entity Tax ($250 minimum for Corps)", sosUrl: "https://portal.ct.gov/sots/business-services", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-10 business days", notes: "Higher than average formation fees for corporations", active: "true" },
    { stateAbbr: "DE", stateName: "Delaware", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 90, formationFeeCorp: 89, annualReportFee: 300, annualReportDueDate: "June 1 for LLCs ($300 tax); March 1 for Corps", franchiseTaxInfo: "Annual LLC tax of $300; Corp franchise tax varies ($400+ minimum)", sosUrl: "https://corp.delaware.gov/", registeredAgentCostMin: 50, registeredAgentCostMax: 250, filingSpeedDays: "3-5 business days", notes: "Top choice for corporations — business-friendly courts and laws", active: "true" },
    { stateAbbr: "FL", stateName: "Florida", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 125, formationFeeCorp: 70, annualReportFee: 139, annualReportDueDate: "May 1 of each year", franchiseTaxInfo: "None for LLCs; Corps pay 5.5% on income over $50,000", sosUrl: "https://dos.fl.gov/sunbiz/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "No personal income tax — popular for entrepreneurs", active: "true" },
    { stateAbbr: "GA", stateName: "Georgia", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 100, formationFeeCorp: 100, annualReportFee: 50, annualReportDueDate: "April 1 of each year", franchiseTaxInfo: "None", sosUrl: "https://sos.ga.gov/corporations-division", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "7-10 business days", notes: "Moderate formation fees with growing tech economy", active: "true" },
    { stateAbbr: "HI", stateName: "Hawaii", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 50, formationFeeCorp: 50, annualReportFee: 15, annualReportDueDate: "Anniversary quarter of formation", franchiseTaxInfo: "General Excise Tax (GET) of 4-4.5% on gross income", sosUrl: "https://cca.hawaii.gov/breg/", registeredAgentCostMin: 100, registeredAgentCostMax: 250, filingSpeedDays: "7-10 business days", notes: "Low formation fees but General Excise Tax applies broadly", active: "true" },
    { stateAbbr: "ID", stateName: "Idaho", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 100, formationFeeCorp: 100, annualReportFee: 0, annualReportDueDate: "No annual report for LLCs; Corps due by anniversary", franchiseTaxInfo: "None", sosUrl: "https://sos.idaho.gov/business/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "No LLC annual report requirement", active: "true" },
    { stateAbbr: "IL", stateName: "Illinois", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 150, formationFeeCorp: 150, annualReportFee: 75, annualReportDueDate: "Anniversary month of formation", franchiseTaxInfo: "Illinois franchise tax was repealed effective 2024", sosUrl: "https://www.ilsos.gov/departments/business_services/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-10 business days", notes: "Franchise tax repealed — more affordable for businesses", active: "true" },
    { stateAbbr: "IN", stateName: "Indiana", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 95, formationFeeCorp: 95, annualReportFee: 32, annualReportDueDate: "Anniversary month of formation (biennial)", franchiseTaxInfo: "None", sosUrl: "https://www.in.gov/sos/business/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "Biennial reporting reduces ongoing paperwork", active: "true" },
    { stateAbbr: "IA", stateName: "Iowa", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 50, formationFeeCorp: 50, annualReportFee: 60, annualReportDueDate: "April 1 for LLCs; April 1 for Corps (biennial)", franchiseTaxInfo: "None for LLCs", sosUrl: "https://sos.iowa.gov/business/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "Low formation fees", active: "true" },
    { stateAbbr: "KS", stateName: "Kansas", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 160, formationFeeCorp: 90, annualReportFee: 55, annualReportDueDate: "April 15 of each year", franchiseTaxInfo: "Franchise Tax for Corps ($200 minimum, based on net worth)", sosUrl: "https://www.sos.ks.gov/business/business.html", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "Higher LLC formation fee but lower Corp fee", active: "true" },
    { stateAbbr: "KY", stateName: "Kentucky", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 40, formationFeeCorp: 40, annualReportFee: 15, annualReportDueDate: "June 30 of each year", franchiseTaxInfo: "Limited Liability Entity Tax (LLET) — $175 minimum", sosUrl: "https://www.sos.ky.gov/bus/business-filings/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "3-5 business days", notes: "One of the lowest formation fees in the country", active: "true" },
    { stateAbbr: "LA", stateName: "Louisiana", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 100, formationFeeCorp: 75, annualReportFee: 35, annualReportDueDate: "Anniversary of formation", franchiseTaxInfo: "Franchise Tax for Corps ($1.50 per $1,000 of capital)", sosUrl: "https://www.sos.la.gov/BusinessServices/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "Annual report required for LLCs and Corps", active: "true" },
    { stateAbbr: "ME", stateName: "Maine", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 175, formationFeeCorp: 145, annualReportFee: 85, annualReportDueDate: "June 1 of each year", franchiseTaxInfo: "None", sosUrl: "https://www.maine.gov/sos/cec/corp/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-10 business days", notes: "Higher formation fees but no franchise tax", active: "true" },
    { stateAbbr: "MD", stateName: "Maryland", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 100, formationFeeCorp: 100, annualReportFee: 300, annualReportDueDate: "April 15 of each year", franchiseTaxInfo: "None for LLCs; Corps subject to state income tax", sosUrl: "https://dat.maryland.gov/businesses/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "Higher annual report/personal property return fee", active: "true" },
    { stateAbbr: "MA", stateName: "Massachusetts", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 500, formationFeeCorp: 275, annualReportFee: 500, annualReportDueDate: "Anniversary of formation", franchiseTaxInfo: "None for LLCs; Corps pay excise tax", sosUrl: "https://www.sec.state.ma.us/cor/", registeredAgentCostMin: 50, registeredAgentCostMax: 250, filingSpeedDays: "5-10 business days", notes: "Highest LLC formation fees in the US — $500 to form", active: "true" },
    { stateAbbr: "MI", stateName: "Michigan", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 50, formationFeeCorp: 60, annualReportFee: 25, annualReportDueDate: "February 15 of each year", franchiseTaxInfo: "None", sosUrl: "https://www.michigan.gov/lara/bureau-list/cscl/corp-div", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "Low formation and annual report fees", active: "true" },
    { stateAbbr: "MN", stateName: "Minnesota", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 155, formationFeeCorp: 155, annualReportFee: 0, annualReportDueDate: "No annual report (annual renewal by Dec 31)", franchiseTaxInfo: "None for LLCs", sosUrl: "https://www.sos.state.mn.us/business-liens/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "No annual report required — just annual renewal", active: "true" },
    { stateAbbr: "MS", stateName: "Mississippi", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 50, formationFeeCorp: 50, annualReportFee: 0, annualReportDueDate: "No annual report required", franchiseTaxInfo: "Franchise Tax for Corps ($2.50 per $1,000 of capital, $25 min)", sosUrl: "https://www.sos.ms.gov/business-services", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "Low fees and no annual report for LLCs", active: "true" },
    { stateAbbr: "MO", stateName: "Missouri", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 50, formationFeeCorp: 58, annualReportFee: 0, annualReportDueDate: "No annual report for LLCs", franchiseTaxInfo: "None (repealed)", sosUrl: "https://www.sos.mo.gov/business", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "No annual report and no franchise tax for LLCs", active: "true" },
    { stateAbbr: "MT", stateName: "Montana", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 70, formationFeeCorp: 70, annualReportFee: 20, annualReportDueDate: "April 15 of each year", franchiseTaxInfo: "None", sosUrl: "https://sosmt.gov/business/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "No sales tax — attractive for e-commerce businesses", active: "true" },
    { stateAbbr: "NE", stateName: "Nebraska", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 105, formationFeeCorp: 60, annualReportFee: 10, annualReportDueDate: "April 1 for Corps; biennial for LLCs (odd years)", franchiseTaxInfo: "Occupation Tax in some cities", sosUrl: "https://sos.nebraska.gov/business-services", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "Biennial LLC reporting — less paperwork", active: "true" },
    { stateAbbr: "NV", stateName: "Nevada", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 75, formationFeeCorp: 75, annualReportFee: 150, annualReportDueDate: "Anniversary month of formation", franchiseTaxInfo: "Commerce Tax on gross revenue over $4 million", sosUrl: "https://www.nvsos.gov/sos/businesses", registeredAgentCostMin: 50, registeredAgentCostMax: 250, filingSpeedDays: "3-5 business days", notes: "No state income tax, no franchise tax — popular for holding companies", active: "true" },
    { stateAbbr: "NH", stateName: "New Hampshire", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 100, formationFeeCorp: 100, annualReportFee: 100, annualReportDueDate: "April 1 of each year", franchiseTaxInfo: "Business Profits Tax (7.5%) and Business Enterprise Tax (0.55%)", sosUrl: "https://www.sos.nh.gov/corporation-division", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "No sales tax or personal income tax", active: "true" },
    { stateAbbr: "NJ", stateName: "New Jersey", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 125, formationFeeCorp: 125, annualReportFee: 75, annualReportDueDate: "Anniversary month of formation", franchiseTaxInfo: "Corps subject to Corporate Business Tax (6.5-11.5%)", sosUrl: "https://www.njportal.com/DOR/BusinessFormation/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-10 business days", notes: "Proximity to NYC makes it popular for metro-area businesses", active: "true" },
    { stateAbbr: "NM", stateName: "New Mexico", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 50, formationFeeCorp: 100, annualReportFee: 0, annualReportDueDate: "No annual report required", franchiseTaxInfo: "None", sosUrl: "https://www.sos.state.nm.us/business-services/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "No annual report and very low LLC formation fee", active: "true" },
    { stateAbbr: "NY", stateName: "New York", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 200, formationFeeCorp: 125, annualReportFee: 9, annualReportDueDate: "Anniversary month of formation (biennial)", franchiseTaxInfo: "LLC publishing requirement ($1,000-$2,000); Corp franchise tax based on income", sosUrl: "https://dos.ny.gov/corporations-state-records-and-ucc", registeredAgentCostMin: 50, registeredAgentCostMax: 250, filingSpeedDays: "7-14 business days", notes: "Expensive LLC publishing requirement adds $1,000+ to setup costs", active: "true" },
    { stateAbbr: "NC", stateName: "North Carolina", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 125, formationFeeCorp: 125, annualReportFee: 200, annualReportDueDate: "April 15 of each year", franchiseTaxInfo: "Franchise Tax for Corps ($200 minimum)", sosUrl: "https://www.sosnc.gov/divisions/business_registration", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "Growing tech hub with reasonable formation fees", active: "true" },
    { stateAbbr: "ND", stateName: "North Dakota", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 135, formationFeeCorp: 100, annualReportFee: 50, annualReportDueDate: "November 15 of each year", franchiseTaxInfo: "None for LLCs", sosUrl: "https://sos.nd.gov/business/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "Annual report due in November — unique timing", active: "true" },
    { stateAbbr: "OH", stateName: "Ohio", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 99, formationFeeCorp: 99, annualReportFee: 0, annualReportDueDate: "No annual report required", franchiseTaxInfo: "Commercial Activity Tax (CAT) on gross receipts over $150,000", sosUrl: "https://www.ohiosos.gov/businesses/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "3-5 business days", notes: "No annual report — simple ongoing compliance", active: "true" },
    { stateAbbr: "OK", stateName: "Oklahoma", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 100, formationFeeCorp: 50, annualReportFee: 25, annualReportDueDate: "Anniversary of formation", franchiseTaxInfo: "Franchise Tax for Corps ($1.25 per $1,000 of capital, $250 max)", sosUrl: "https://www.sos.ok.gov/business/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "Low Corp formation fees and capped franchise tax", active: "true" },
    { stateAbbr: "OR", stateName: "Oregon", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 100, formationFeeCorp: 100, annualReportFee: 100, annualReportDueDate: "Anniversary of formation", franchiseTaxInfo: "Minimum $150 Corporate Excise Tax", sosUrl: "https://sos.oregon.gov/business/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "No sales tax — advantage for retail businesses", active: "true" },
    { stateAbbr: "PA", stateName: "Pennsylvania", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 125, formationFeeCorp: 125, annualReportFee: 7, annualReportDueDate: "December 31 of each year", franchiseTaxInfo: "Capital Stock Tax being phased out (fully eliminated by 2024)", sosUrl: "https://www.dos.pa.gov/BusinessCharities/Business/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "7-10 business days", notes: "Decennial report required every 10 years", active: "true" },
    { stateAbbr: "RI", stateName: "Rhode Island", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 150, formationFeeCorp: 230, annualReportFee: 50, annualReportDueDate: "Anniversary of formation; Corps by March 1", franchiseTaxInfo: "Minimum $400 franchise tax for Corps", sosUrl: "https://www.sos.ri.gov/divisions/business-portal", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "Small state but higher Corp formation fees", active: "true" },
    { stateAbbr: "SC", stateName: "South Carolina", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 110, formationFeeCorp: 135, annualReportFee: 0, annualReportDueDate: "No annual report for LLCs; Corps due by anniversary", franchiseTaxInfo: "License Fee for Corps ($25 minimum)", sosUrl: "https://sos.sc.gov/business-filings", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "No annual report for LLCs — simple compliance", active: "true" },
    { stateAbbr: "SD", stateName: "South Dakota", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 150, formationFeeCorp: 150, annualReportFee: 50, annualReportDueDate: "Anniversary month of formation", franchiseTaxInfo: "None", sosUrl: "https://sdsos.gov/business-services/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "No state income tax, no corporate income tax", active: "true" },
    { stateAbbr: "TN", stateName: "Tennessee", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 300, formationFeeCorp: 100, annualReportFee: 300, annualReportDueDate: "April 1 of each year", franchiseTaxInfo: "Franchise Tax ($0.25 per $100 of net worth, $100 minimum)", sosUrl: "https://sos.tn.gov/business-services", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "Higher LLC fees ($300 formation + $300 annual report)", active: "true" },
    { stateAbbr: "TX", stateName: "Texas", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 300, formationFeeCorp: 300, annualReportFee: 0, annualReportDueDate: "No annual report (franchise tax report due May 15)", franchiseTaxInfo: "Franchise Tax (0.375-0.75%) on revenue over $2.47M threshold", sosUrl: "https://www.sos.texas.gov/corp/", registeredAgentCostMin: 50, registeredAgentCostMax: 250, filingSpeedDays: "5-7 business days", notes: "No state income tax; franchise tax only for larger businesses", active: "true" },
    { stateAbbr: "UT", stateName: "Utah", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 54, formationFeeCorp: 70, annualReportFee: 18, annualReportDueDate: "Anniversary of formation", franchiseTaxInfo: "Minimum $100 franchise tax for Corps", sosUrl: "https://corporations.utah.gov/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "3-5 business days", notes: "Low formation fees and fast processing", active: "true" },
    { stateAbbr: "VT", stateName: "Vermont", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 125, formationFeeCorp: 125, annualReportFee: 35, annualReportDueDate: "Anniversary of formation; Corps by March 15", franchiseTaxInfo: "None for LLCs", sosUrl: "https://sos.vermont.gov/corporations/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "Small business-friendly state with moderate fees", active: "true" },
    { stateAbbr: "VA", stateName: "Virginia", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 100, formationFeeCorp: 100, annualReportFee: 50, annualReportDueDate: "Anniversary month of formation (by last day)", franchiseTaxInfo: "None for LLCs; bank franchise tax for financial institutions only", sosUrl: "https://www.scc.virginia.gov/clk/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "3-5 business days", notes: "Fast processing and proximity to federal government agencies", active: "true" },
    { stateAbbr: "WA", stateName: "Washington", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 200, formationFeeCorp: 180, annualReportFee: 60, annualReportDueDate: "Anniversary month of formation", franchiseTaxInfo: "Business & Occupation (B&O) Tax on gross receipts (0.138-3.3%)", sosUrl: "https://www.sos.wa.gov/corps/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "No state income tax but B&O tax on gross receipts", active: "true" },
    { stateAbbr: "WV", stateName: "West Virginia", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 100, formationFeeCorp: 50, annualReportFee: 25, annualReportDueDate: "July 1 of each year", franchiseTaxInfo: "None (repealed)", sosUrl: "https://sos.wv.gov/business-licensing/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "Low fees and no franchise tax", active: "true" },
    { stateAbbr: "WI", stateName: "Wisconsin", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 130, formationFeeCorp: 100, annualReportFee: 25, annualReportDueDate: "Anniversary quarter of formation", franchiseTaxInfo: "None for LLCs", sosUrl: "https://www.wdfi.org/corporations/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "5-7 business days", notes: "Moderate fees with quarterly annual report timing", active: "true" },
    { stateAbbr: "WY", stateName: "Wyoming", entityTypes: ["LLC", "Corporation"], formationFeeLlc: 100, formationFeeCorp: 100, annualReportFee: 60, annualReportDueDate: "Anniversary month of formation", franchiseTaxInfo: "None", sosUrl: "https://sos.wyo.gov/Business/", registeredAgentCostMin: 50, registeredAgentCostMax: 200, filingSpeedDays: "3-5 business days", notes: "No state income tax, strongest asset protection — top LLC state", active: "true" },
  ];

  for (const entry of seedData) {
    await db.insert(stateCompliance).values(entry);
  }

  console.log(`Seeded ${seedData.length} state compliance entries`);
}
