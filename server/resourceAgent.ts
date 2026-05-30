import OpenAI from "openai";
import { getOpenAIApiKey, getOpenAIBaseUrl } from "./env";
import { db } from "./db";
import { resources } from "@shared/schema";
import { sql, eq } from "drizzle-orm";
import { z } from "zod";

let openaiClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (openaiClient) return openaiClient;

  const apiKey = getOpenAIApiKey();
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is required");
  }

  openaiClient = new OpenAI({
    apiKey,
    ...(getOpenAIBaseUrl() ? { baseURL: getOpenAIBaseUrl() } : {}),
  });
  return openaiClient;
}

const RESOURCE_AGENT_PROMPT = `You are a business resource research AI agent for VentureGuide, a business formation platform. Your job is to curate a comprehensive library of official forms, templates, guides, and tools that help entrepreneurs start and manage businesses in the United States.

Generate a list of 20 real, currently available business resources across these categories:
- "Form" — Official government forms (IRS, state filings, tax forms)
- "Template" — Business document templates (operating agreements, business plans, contracts)
- "Guide" — Educational guides and how-to resources (tax guides, compliance guides, startup guides)
- "Tool" — Online tools and lookup services (NAICS lookup, trademark search, tax calendars)

For each resource, provide:
- title: The official name of the resource (e.g., "IRS Form SS-4 (EIN Application)")
- type: One of "Form", "Template", "Guide", or "Tool"
- format: One of "PDF", "DOCX", "Web" (the primary access format)
- description: A concise 1-sentence description of what this resource helps with (max 120 chars)
- url: The real, working URL to access the resource directly
- sourceAuthority: The authoritative organization (e.g., "IRS", "SBA", "USPTO", "SCORE")

Requirements:
- Only include REAL resources that currently exist and are publicly accessible
- URLs must be real, publicly accessible website URLs
- Prioritize resources from authoritative sources: IRS, SBA, USPTO, SCORE, state government sites, SBDC
- Include a balanced mix across all 4 types (Form, Template, Guide, Tool)
- Cover key business formation topics: EIN, taxes, state registration, legal structure, trademarks, compliance, funding
- Each description should clearly explain the value to a new business owner
- Do NOT include duplicate resources or resources from the same URL

Return ONLY a valid JSON array of objects, no other text or formatting.`;

const VALID_TYPES = ["Form", "Template", "Guide", "Tool"] as const;
const VALID_FORMATS = ["PDF", "DOCX", "Web"] as const;

const TRUSTED_DOMAINS = [
  "irs.gov", "sba.gov", "uspto.gov", "score.org", "grants.gov",
  "naics.com", "sam.gov", "business.usa.gov", "ftc.gov",
  "sec.gov", "dol.gov", "treasury.gov", "congress.gov",
  "state.gov", "ed.gov", "law.cornell.edu", "nolo.com",
  "legalzoom.com", "nav.com", "fundera.com", "nerdwallet.com",
  "sbdc.org", "americanbar.org", "uschamber.com",
  "usa.gov", "bls.gov", "census.gov",
];

const resourceSchema = z.object({
  title: z.string().min(1).max(200),
  type: z.enum(VALID_TYPES),
  format: z.enum(VALID_FORMATS),
  description: z.string().min(1).max(200),
  url: z.string().url().startsWith("http"),
  sourceAuthority: z.string().min(1),
});

type ResourceData = z.infer<typeof resourceSchema>;

function isFromTrustedSource(url: string): boolean {
  const hostname = new URL(url).hostname.toLowerCase();
  return TRUSTED_DOMAINS.some(domain =>
    hostname === domain || hostname.endsWith("." + domain)
  );
}

export async function runResourceAgent(): Promise<{ added: number; errors: string[] }> {
  const errors: string[] = [];

  const openai = getOpenAIClient();
  const response = await openai.chat.completions.create({
    model: "gpt-4.1",
    messages: [
      { role: "system", content: RESOURCE_AGENT_PROMPT },
      { role: "user", content: "Generate the business resources list now. Return only the JSON array." },
    ],
    max_tokens: 4096,
    temperature: 0.3,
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

  const seenTitles = new Set<string>();
  const seenUrls = new Set<string>();
  const validResources: ResourceData[] = [];

  for (const item of parsed) {
    if (typeof item !== "object" || item === null) {
      errors.push("Non-object entry skipped");
      continue;
    }

    const result = resourceSchema.safeParse(item);
    if (!result.success) {
      errors.push(`Invalid entry skipped: ${JSON.stringify(item).substring(0, 80)} — ${result.error.issues[0]?.message}`);
      continue;
    }

    const resource = result.data;
    const titleLower = resource.title.toLowerCase();
    const urlLower = resource.url.toLowerCase();

    if (seenTitles.has(titleLower)) {
      errors.push(`Duplicate title skipped: ${resource.title}`);
      continue;
    }
    if (seenUrls.has(urlLower)) {
      errors.push(`Duplicate URL skipped: ${resource.url}`);
      continue;
    }

    if (!isFromTrustedSource(resource.url)) {
      errors.push(`Untrusted source skipped: ${resource.url} (${resource.sourceAuthority})`);
      continue;
    }

    seenTitles.add(titleLower);
    seenUrls.add(urlLower);
    validResources.push(resource);
  }

  const typesPresent = new Set(validResources.map(r => r.type));
  if (typesPresent.size < 4) {
    throw new Error(`Insufficient type diversity: only ${typesPresent.size} types (need all 4: Form, Template, Guide, Tool)`);
  }

  if (validResources.length < 15) {
    throw new Error(`Only ${validResources.length} valid resources produced — minimum 15 required`);
  }

  // Independent URL verification before any DB write. Even though the
  // trusted-domain filter above already rejected non-government hosts,
  // the AI can still hallucinate paths that 404. Skip any candidate
  // whose URL doesn't actually resolve so the live catalog never
  // ships AI-fabricated dead links.
  const { verifyPublicUrl } = await import("./providers/source-verifier");
  const verifiedResources: typeof validResources = [];
  for (const resource of validResources) {
    const verification = await verifyPublicUrl(resource.url);
    if (verification.verificationStatus !== "verified") {
      const detail =
        verification.statusCode !== undefined
          ? `status=${verification.statusCode}`
          : verification.error ?? "unknown";
      errors.push(`Unverified resource URL skipped: ${resource.url} (${detail})`);
      continue;
    }
    verifiedResources.push(resource);
  }

  if (verifiedResources.length < 8) {
    throw new Error(
      `Only ${verifiedResources.length} verified resources after URL checks — refusing to refresh the live catalog with too few rows`,
    );
  }

  await db.transaction(async (tx) => {
    await tx.update(resources).set({ active: "false" });

    for (const resource of verifiedResources) {
      const existing = await tx.select({ id: resources.id })
        .from(resources)
        .where(eq(resources.title, resource.title))
        .limit(1);

      if (existing.length > 0) {
        await tx.update(resources)
          .set({
            type: resource.type,
            format: resource.format,
            description: resource.description,
            url: resource.url,
            sourceAuthority: resource.sourceAuthority,
            active: "true",
            updatedAt: sql`CURRENT_TIMESTAMP`,
          })
          .where(eq(resources.title, resource.title));
      } else {
        await tx.insert(resources).values({
          title: resource.title,
          type: resource.type,
          format: resource.format,
          description: resource.description,
          url: resource.url,
          sourceAuthority: resource.sourceAuthority,
          active: "true",
        });
      }
    }
  });

  return { added: validResources.length, errors };
}

export async function seedResources(): Promise<void> {
  const existing = await db.select({ id: resources.id }).from(resources).limit(1);
  if (existing.length > 0) {
    return;
  }

  const seedData: Omit<typeof resources.$inferInsert, "id" | "createdAt" | "updatedAt">[] = [
    {
      title: "IRS Form SS-4 (EIN Application)",
      type: "Form",
      format: "PDF",
      url: "https://www.irs.gov/pub/irs-pdf/fss4.pdf",
      description: "Apply for an Employer Identification Number online",
      sourceAuthority: "IRS",
      active: "true",
    },
    {
      title: "IRS Form W-9",
      type: "Form",
      format: "PDF",
      url: "https://www.irs.gov/pub/irs-pdf/fw9.pdf",
      description: "Request for Taxpayer Identification Number",
      sourceAuthority: "IRS",
      active: "true",
    },
    {
      title: "SBA Business Plan Template",
      type: "Template",
      format: "PDF",
      url: "https://www.sba.gov/business-guide/plan-your-business/write-your-business-plan",
      description: "Free business plan guide from the Small Business Administration",
      sourceAuthority: "SBA",
      active: "true",
    },
    {
      title: "SCORE Operating Agreement Template",
      type: "Template",
      format: "DOCX",
      url: "https://www.score.org/resource/operating-agreement-template",
      description: "Free LLC operating agreement template from SCORE",
      sourceAuthority: "SCORE",
      active: "true",
    },
    {
      title: "IRS Small Business Tax Guide",
      type: "Guide",
      format: "PDF",
      url: "https://www.irs.gov/pub/irs-pdf/p583.pdf",
      description: "Publication 583: Starting a Business and Keeping Records",
      sourceAuthority: "IRS",
      active: "true",
    },
    {
      title: "State Business Registration Links",
      type: "Guide",
      format: "Web",
      url: "https://www.sba.gov/business-guide/launch-your-business/register-your-business",
      description: "Find your state's Secretary of State business registration",
      sourceAuthority: "SBA",
      active: "true",
    },
    {
      title: "NAICS Code Lookup Tool",
      type: "Tool",
      format: "Web",
      url: "https://www.naics.com/search/",
      description: "Search and find the right industry code for your business",
      sourceAuthority: "NAICS Association",
      active: "true",
    },
    {
      title: "USPTO Trademark Search",
      type: "Tool",
      format: "Web",
      url: "https://www.uspto.gov/trademarks/search",
      description: "Search registered trademarks before naming your business",
      sourceAuthority: "USPTO",
      active: "true",
    },
    {
      title: "IRS Tax Calendar",
      type: "Tool",
      format: "Web",
      url: "https://www.irs.gov/businesses/small-businesses-self-employed/tax-calendars",
      description: "Never miss a tax deadline with the IRS tax calendar",
      sourceAuthority: "IRS",
      active: "true",
    },
  ];

  for (const resource of seedData) {
    await db.insert(resources).values(resource);
  }

  console.log(`Seeded ${seedData.length} resources`);
}
