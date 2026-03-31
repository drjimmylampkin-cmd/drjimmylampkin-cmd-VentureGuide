import OpenAI from "openai";
import { db } from "./db";
import { fundingOptions } from "@shared/schema";
import { sql, eq } from "drizzle-orm";
import { z } from "zod";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const FUNDING_AGENT_PROMPT = `You are a financial research AI agent for VentureGuide, a business formation platform. Your job is to research and recommend the best funding, banking, and capital options for new small business owners and entrepreneurs in the United States.

Generate a comprehensive list of 15 real, currently available funding options across these categories:
- "banking" — Business checking/savings accounts (fee-free, high-yield, startup-friendly)
- "credit" — Business credit cards and corporate cards
- "loans" — Microloans, SBA loans, and small business lending
- "grants" — Government grants and non-repayable funding
- "fintech" — Modern fintech platforms for business finance
- "alternative" — Crowdfunding, angel investors, revenue-based financing

For each option, provide:
- name: The official name of the product/service
- category: One of the categories above
- iconType: One of "landmark" (banking), "credit-card" (credit), "pie-chart" (loans/grants), "dollar" (fintech/alternative)
- description: A concise 1-sentence description of what makes this option valuable (max 100 chars)
- features: Exactly 3 key benefits as short bullet points
- ctaText: Action-oriented button text (e.g., "Open Account", "Apply Now", "Learn More")
- url: The real, working URL to the provider's website or application page
- sourceAuthority: The company or organization name

Requirements:
- Only include REAL products that currently exist and accept applications
- URLs must be real, publicly accessible website URLs
- Focus on options that are accessible to new businesses (not just established companies)
- Include a mix of well-known and emerging options
- Prioritize no-fee or low-fee options when possible
- Each description should clearly communicate the value proposition

Return ONLY a valid JSON array of objects, no other text or formatting.`;

const VALID_CATEGORIES = ["banking", "credit", "loans", "grants", "fintech", "alternative"] as const;
const VALID_ICON_TYPES = ["landmark", "credit-card", "pie-chart", "dollar"] as const;

const fundingOptionSchema = z.object({
  name: z.string().min(1).max(200),
  category: z.enum(VALID_CATEGORIES),
  iconType: z.enum(VALID_ICON_TYPES),
  description: z.string().min(1).max(200),
  features: z.array(z.string().min(1)).min(1).max(5),
  ctaText: z.string().min(1).max(50),
  url: z.string().url().startsWith("http"),
  sourceAuthority: z.string().min(1),
});

type FundingOptionData = z.infer<typeof fundingOptionSchema>;

export async function runFundingAgent(): Promise<{ added: number; errors: string[] }> {
  const errors: string[] = [];

  const response = await openai.chat.completions.create({
    model: "gpt-4.1",
    messages: [
      { role: "system", content: FUNDING_AGENT_PROMPT },
      { role: "user", content: "Generate the funding options list now. Return only the JSON array." },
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

  const seenNames = new Set<string>();
  const seenUrls = new Set<string>();
  const validOptions: FundingOptionData[] = [];

  for (const item of parsed) {
    if (typeof item !== "object" || item === null) {
      errors.push("Non-object entry skipped");
      continue;
    }

    const result = fundingOptionSchema.safeParse(item);
    if (!result.success) {
      errors.push(`Invalid entry skipped: ${JSON.stringify(item).substring(0, 80)} — ${result.error.issues[0]?.message}`);
      continue;
    }

    const option = result.data;
    const nameLower = option.name.toLowerCase();
    const urlLower = option.url.toLowerCase();

    if (seenNames.has(nameLower)) {
      errors.push(`Duplicate name skipped: ${option.name}`);
      continue;
    }
    if (seenUrls.has(urlLower)) {
      errors.push(`Duplicate URL skipped: ${option.url}`);
      continue;
    }

    seenNames.add(nameLower);
    seenUrls.add(urlLower);
    validOptions.push(option);
  }

  const categoriesPresent = new Set(validOptions.map(o => o.category));
  if (categoriesPresent.size < 3) {
    throw new Error(`Insufficient category diversity: only ${categoriesPresent.size} categories (need at least 3)`);
  }

  if (validOptions.length < 12) {
    throw new Error(`Only ${validOptions.length} valid funding options produced — minimum 12 required`);
  }

  await db.transaction(async (tx) => {
    await tx.update(fundingOptions).set({ active: "false" });

    for (const option of validOptions) {
      const existing = await tx.select({ id: fundingOptions.id })
        .from(fundingOptions)
        .where(eq(fundingOptions.name, option.name))
        .limit(1);

      if (existing.length > 0) {
        await tx.update(fundingOptions)
          .set({
            category: option.category,
            iconType: option.iconType,
            description: option.description,
            features: option.features,
            ctaText: option.ctaText,
            url: option.url,
            sourceAuthority: option.sourceAuthority,
            active: "true",
            updatedAt: sql`CURRENT_TIMESTAMP`,
          })
          .where(eq(fundingOptions.name, option.name));
      } else {
        await tx.insert(fundingOptions).values({
          name: option.name,
          category: option.category,
          iconType: option.iconType,
          description: option.description,
          features: option.features,
          ctaText: option.ctaText,
          url: option.url,
          sourceAuthority: option.sourceAuthority,
          active: "true",
        });
      }
    }
  });

  return { added: validOptions.length, errors };
}

export async function seedFundingOptions(): Promise<void> {
  const existing = await db.select({ id: fundingOptions.id }).from(fundingOptions).limit(1);
  if (existing.length > 0) {
    return;
  }

  const seedData: Omit<typeof fundingOptions.$inferInsert, "id" | "createdAt" | "updatedAt">[] = [
    {
      name: "Mercury Business Banking",
      category: "banking",
      iconType: "landmark",
      description: "Modern banking built for startups with no hidden fees.",
      features: ["No monthly fees", "Integrated with accounting tools", "Virtual & physical cards"],
      ctaText: "Open Account",
      url: "https://mercury.com/",
      sourceAuthority: "Mercury",
      active: "true",
    },
    {
      name: "Relay Business Banking",
      category: "banking",
      iconType: "landmark",
      description: "Fee-free business checking with profit-first budgeting tools.",
      features: ["No monthly fees", "Up to 20 checking accounts", "Automatic expense categorization"],
      ctaText: "Open Account",
      url: "https://relayfi.com/",
      sourceAuthority: "Relay",
      active: "true",
    },
    {
      name: "Bluevine Business Checking",
      category: "banking",
      iconType: "landmark",
      description: "Earn interest on your business checking balance.",
      features: ["2% APY on balances", "No monthly fees", "Send & receive ACH free"],
      ctaText: "Open Account",
      url: "https://www.bluevine.com/",
      sourceAuthority: "Bluevine",
      active: "true",
    },
    {
      name: "Ramp Corporate Card",
      category: "credit",
      iconType: "credit-card",
      description: "Spend management platform with corporate cards.",
      features: ["1.5% cashback", "Automated expense reports", "No personal guarantee"],
      ctaText: "Apply Now",
      url: "https://ramp.com/",
      sourceAuthority: "Ramp",
      active: "true",
    },
    {
      name: "Brex Business Credit",
      category: "credit",
      iconType: "credit-card",
      description: "Corporate cards designed for growing companies.",
      features: ["High limits based on cash balance", "Rewards on SaaS & ads", "Integrated expense management"],
      ctaText: "Apply Now",
      url: "https://www.brex.com/",
      sourceAuthority: "Brex",
      active: "true",
    },
    {
      name: "SBA Microloans",
      category: "loans",
      iconType: "pie-chart",
      description: "Government-backed loans up to $50,000 for small businesses.",
      features: ["Low interest rates", "Flexible terms", "Training & technical assistance"],
      ctaText: "Learn More",
      url: "https://www.sba.gov/funding-programs/loans/microloans",
      sourceAuthority: "SBA",
      active: "true",
    },
    {
      name: "Kiva 0% Interest Loans",
      category: "loans",
      iconType: "pie-chart",
      description: "Crowdfunded loans with 0% interest for entrepreneurs.",
      features: ["0% interest rate", "Up to $15,000", "No credit score minimum"],
      ctaText: "Apply Now",
      url: "https://www.kiva.org/borrow",
      sourceAuthority: "Kiva",
      active: "true",
    },
    {
      name: "Grants.gov",
      category: "grants",
      iconType: "dollar",
      description: "Search for federal grants that don't require repayment.",
      features: ["No repayment required", "Various eligibility criteria", "Federal funding opportunities"],
      ctaText: "Search Grants",
      url: "https://www.grants.gov/",
      sourceAuthority: "Grants.gov",
      active: "true",
    },
    {
      name: "Nav Business Financing",
      category: "fintech",
      iconType: "dollar",
      description: "Compare business loan offers based on your profile.",
      features: ["Free credit score monitoring", "Personalized loan matches", "Multiple lender options"],
      ctaText: "Get Matched",
      url: "https://www.nav.com/",
      sourceAuthority: "Nav",
      active: "true",
    },
  ];

  for (const option of seedData) {
    await db.insert(fundingOptions).values(option);
  }

  console.log(`Seeded ${seedData.length} funding options`);
}
