import OpenAI from "openai";
import { db } from "./db";
import { fundingOptions } from "@shared/schema";
import { sql, eq } from "drizzle-orm";
import { z } from "zod";

let openaiClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (openaiClient) return openaiClient;

  const apiKey = process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY (or AI_INTEGRATIONS_OPENAI_API_KEY) is required to run funding agent");
  }

  openaiClient = new OpenAI({
    apiKey,
    baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  });
  return openaiClient;
}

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

const VALID_CATEGORIES = ["banking", "credit", "loans", "grants", "fintech", "alternative", "minority", "international", "intl-alternative"] as const;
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

  const openai = getOpenAIClient();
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

async function upsertMissingFundingOptions(): Promise<void> {
  const NEW_OPTIONS: Omit<typeof fundingOptions.$inferInsert, "id" | "createdAt" | "updatedAt">[] = [
    // --- Minority-Owned Banks (20) ---
    {
      name: "OneUnited Bank",
      category: "minority",
      iconType: "landmark",
      description: "Largest Black-owned bank in the US with nationwide reach.",
      features: ["FDIC insured", "Community-focused lending", "Digital banking platform"],
      ctaText: "Open Account",
      url: "https://www.oneunited.com/",
      sourceAuthority: "OneUnited Bank",
      active: "true",
    },
    {
      name: "Carver Federal Savings Bank",
      category: "minority",
      iconType: "landmark",
      description: "NYC-based Black-owned bank serving communities since 1948.",
      features: ["CDFI certified", "Small business loans", "Community investment focus"],
      ctaText: "Open Account",
      url: "https://www.carverbank.com/",
      sourceAuthority: "Carver Federal Savings Bank",
      active: "true",
    },
    {
      name: "Industrial Bank",
      category: "minority",
      iconType: "landmark",
      description: "One of the oldest Black-owned banks, serving DC/MD/VA/NJ/NY.",
      features: ["Business checking accounts", "Commercial real estate loans", "SBA lending partner"],
      ctaText: "Open Account",
      url: "https://www.industrial-bank.com/",
      sourceAuthority: "Industrial Bank",
      active: "true",
    },
    {
      name: "Liberty Bank & Trust",
      category: "minority",
      iconType: "landmark",
      description: "Largest Black-owned bank in the South with full business services.",
      features: ["Business loans & lines of credit", "Commercial real estate", "Treasury management"],
      ctaText: "Open Account",
      url: "https://www.libertybank.net/",
      sourceAuthority: "Liberty Bank & Trust",
      active: "true",
    },
    {
      name: "Optus Bank",
      category: "minority",
      iconType: "landmark",
      description: "Black-owned CDFI bank in South Carolina focused on underserved communities.",
      features: ["CDFI certified", "Small business lending", "Financial literacy programs"],
      ctaText: "Open Account",
      url: "https://www.optusbank.com/",
      sourceAuthority: "Optus Bank",
      active: "true",
    },
    {
      name: "Harbor Bank of Maryland",
      category: "minority",
      iconType: "landmark",
      description: "Black-owned community bank providing business and personal banking.",
      features: ["SBA preferred lender", "Business checking & savings", "Commercial lending"],
      ctaText: "Open Account",
      url: "https://www.theharborbank.com/",
      sourceAuthority: "Harbor Bank of Maryland",
      active: "true",
    },
    {
      name: "M&F Bank (Mechanics & Farmers)",
      category: "minority",
      iconType: "landmark",
      description: "One of the oldest Black-owned banks in America, founded in 1907.",
      features: ["Business checking accounts", "SBA loans", "Community development lending"],
      ctaText: "Open Account",
      url: "https://www.mfrbank.com/",
      sourceAuthority: "M&F Bank",
      active: "true",
    },
    {
      name: "City First Bank",
      category: "minority",
      iconType: "landmark",
      description: "Largest Black-led CDFI bank in the US, mission-driven lending.",
      features: ["CDFI certified", "Impact-focused business loans", "Affordable housing finance"],
      ctaText: "Open Account",
      url: "https://www.cityfirstbank.com/",
      sourceAuthority: "City First Bank",
      active: "true",
    },
    {
      name: "National Bankers Association",
      category: "minority",
      iconType: "landmark",
      description: "Trade association representing minority-owned banks — find a bank near you.",
      features: ["Directory of minority banks", "Advocacy for diverse banking", "Financial inclusion resources"],
      ctaText: "Find a Bank",
      url: "https://www.nationalbankers.org/",
      sourceAuthority: "National Bankers Association",
      active: "true",
    },
    {
      name: "Cathay Bank",
      category: "minority",
      iconType: "landmark",
      description: "Asian American-focused bank with full business banking in 9 states.",
      features: ["Business checking & savings", "SBA lending", "International banking services"],
      ctaText: "Open Account",
      url: "https://www.cathaybank.com/",
      sourceAuthority: "Cathay Bank",
      active: "true",
    },
    {
      name: "East West Bank",
      category: "minority",
      iconType: "landmark",
      description: "Largest independent minority-owned bank focused on US-Asia commerce.",
      features: ["Cross-border banking", "Business loans & lines of credit", "Trade finance"],
      ctaText: "Open Account",
      url: "https://www.eastwestbank.com/",
      sourceAuthority: "East West Bank",
      active: "true",
    },
    {
      name: "Hanmi Bank",
      category: "minority",
      iconType: "landmark",
      description: "Korean American-focused bank serving diverse businesses since 1982.",
      features: ["SBA preferred lender", "Business checking", "Commercial real estate loans"],
      ctaText: "Open Account",
      url: "https://www.hanmi.com/",
      sourceAuthority: "Hanmi Bank",
      active: "true",
    },
    {
      name: "Amalgabank (formerly Pacific Enterprise)",
      category: "minority",
      iconType: "landmark",
      description: "Hispanic-owned community bank in New York focused on small business.",
      features: ["Bilingual banking services", "Small business lending", "Community reinvestment"],
      ctaText: "Open Account",
      url: "https://www.amalgabank.com/",
      sourceAuthority: "Amalgabank",
      active: "true",
    },
    {
      name: "International Bank of Commerce",
      category: "minority",
      iconType: "landmark",
      description: "Hispanic-owned bank, one of the largest on the US-Mexico border.",
      features: ["Business checking & savings", "Commercial loans", "International wire transfers"],
      ctaText: "Open Account",
      url: "https://www.ibc.com/",
      sourceAuthority: "International Bank of Commerce",
      active: "true",
    },
    {
      name: "Native American Bank",
      category: "minority",
      iconType: "landmark",
      description: "Only bank in the US owned by a coalition of tribal nations.",
      features: ["CDFI certified", "Tribal enterprise lending", "Small business loans"],
      ctaText: "Open Account",
      url: "https://www.nabna.com/",
      sourceAuthority: "Native American Bank",
      active: "true",
    },
    {
      name: "First Independence Bank",
      category: "minority",
      iconType: "landmark",
      description: "Black-owned bank in Detroit providing business banking since 1970.",
      features: ["Business checking accounts", "Commercial lending", "SBA loans"],
      ctaText: "Open Account",
      url: "https://firstindependence.com/",
      sourceAuthority: "First Independence Bank",
      active: "true",
    },
    {
      name: "Byline Bank (formerly North Shore Community)",
      category: "minority",
      iconType: "landmark",
      description: "SBA Gold Level lender with strong commitment to diverse business owners.",
      features: ["SBA Gold Level lender", "Business lines of credit", "Equipment financing"],
      ctaText: "Apply Now",
      url: "https://www.bylinebank.com/",
      sourceAuthority: "Byline Bank",
      active: "true",
    },
    {
      name: "Ponce Financial Group",
      category: "minority",
      iconType: "landmark",
      description: "Minority-led CDFI bank serving diverse communities in the Bronx and beyond.",
      features: ["CDFI & MDI certified", "Small business loans", "Affordable mortgage programs"],
      ctaText: "Open Account",
      url: "https://www.poncebank.com/",
      sourceAuthority: "Ponce Bank",
      active: "true",
    },
    {
      name: "Broadway Federal Bank",
      category: "minority",
      iconType: "landmark",
      description: "Black-owned bank in LA focused on community development lending.",
      features: ["CDFI certified", "Community lending", "Business deposit accounts"],
      ctaText: "Open Account",
      url: "https://www.broadwayfederalbank.com/",
      sourceAuthority: "Broadway Federal Bank",
      active: "true",
    },
    {
      name: "Hope Credit Union",
      category: "minority",
      iconType: "landmark",
      description: "Black-led CDFI credit union serving the Deep South with business services.",
      features: ["Business loans & accounts", "CDFI certified", "Financial coaching"],
      ctaText: "Join Now",
      url: "https://hopecu.org/",
      sourceAuthority: "Hope Credit Union",
      active: "true",
    },

    // --- International Banks (20) ---
    {
      name: "HSBC Business Banking",
      category: "international",
      iconType: "landmark",
      description: "Global bank with business accounts in 60+ countries for cross-border trade.",
      features: ["Global business accounts", "International payments in 130+ currencies", "Trade finance solutions"],
      ctaText: "Open Account",
      url: "https://www.hsbc.com/business",
      sourceAuthority: "HSBC",
      active: "true",
    },
    {
      name: "Citibank International Business",
      category: "international",
      iconType: "landmark",
      description: "Global banking network in 90+ countries for international business.",
      features: ["Cross-border payments", "Foreign exchange services", "International cash management"],
      ctaText: "Learn More",
      url: "https://www.citigroup.com/global/businesses/banking",
      sourceAuthority: "Citibank",
      active: "true",
    },
    {
      name: "Barclays Business Banking",
      category: "international",
      iconType: "landmark",
      description: "UK-based global bank with international business banking services.",
      features: ["International payments", "Multi-currency accounts", "Trade & working capital"],
      ctaText: "Open Account",
      url: "https://www.barclays.co.uk/business-banking/",
      sourceAuthority: "Barclays",
      active: "true",
    },
    {
      name: "Deutsche Bank Business",
      category: "international",
      iconType: "landmark",
      description: "German global bank with corporate and commercial banking worldwide.",
      features: ["Global transaction banking", "Trade finance", "FX & risk management"],
      ctaText: "Learn More",
      url: "https://www.db.com/what-we-do/focus-topics/small-and-medium-enterprises",
      sourceAuthority: "Deutsche Bank",
      active: "true",
    },
    {
      name: "Standard Chartered Business",
      category: "international",
      iconType: "landmark",
      description: "Specializes in Asia, Africa, and Middle East business banking.",
      features: ["Emerging market expertise", "Trade finance", "Cross-border payments"],
      ctaText: "Learn More",
      url: "https://www.sc.com/en/banking/business-banking/",
      sourceAuthority: "Standard Chartered",
      active: "true",
    },
    {
      name: "BNP Paribas Business",
      category: "international",
      iconType: "landmark",
      description: "Europe's largest bank with global corporate & commercial banking.",
      features: ["Global trade solutions", "Cash management", "Sustainable finance options"],
      ctaText: "Learn More",
      url: "https://group.bnpparibas/en/",
      sourceAuthority: "BNP Paribas",
      active: "true",
    },
    {
      name: "Santander Business Banking",
      category: "international",
      iconType: "landmark",
      description: "Spanish global bank with strong US, UK, and Latin American presence.",
      features: ["Multi-country business accounts", "International trade support", "FX services"],
      ctaText: "Open Account",
      url: "https://www.santander.com/en/businesses",
      sourceAuthority: "Santander",
      active: "true",
    },
    {
      name: "Wise Business (formerly TransferWise)",
      category: "international",
      iconType: "landmark",
      description: "Hold and convert 40+ currencies at the real exchange rate.",
      features: ["Multi-currency accounts", "Low-cost international transfers", "Local account details in 10+ countries"],
      ctaText: "Open Account",
      url: "https://wise.com/business/",
      sourceAuthority: "Wise",
      active: "true",
    },
    {
      name: "Payoneer Business",
      category: "international",
      iconType: "landmark",
      description: "Global payment platform for freelancers and businesses in 190+ countries.",
      features: ["Receive payments in multiple currencies", "Global payment network", "Mass payout capabilities"],
      ctaText: "Sign Up",
      url: "https://www.payoneer.com/",
      sourceAuthority: "Payoneer",
      active: "true",
    },
    {
      name: "Revolut Business",
      category: "international",
      iconType: "landmark",
      description: "Digital-first business banking with multi-currency in 30+ currencies.",
      features: ["Multi-currency accounts", "No hidden FX fees", "Team expense cards"],
      ctaText: "Open Account",
      url: "https://www.revolut.com/business/",
      sourceAuthority: "Revolut",
      active: "true",
    },
    {
      name: "N26 Business (Europe)",
      category: "international",
      iconType: "landmark",
      description: "German mobile bank with free business accounts across Europe.",
      features: ["No monthly fees", "Cashback on purchases", "Real-time notifications"],
      ctaText: "Open Account",
      url: "https://n26.com/en-eu/business",
      sourceAuthority: "N26",
      active: "true",
    },
    {
      name: "UBS Business Banking",
      category: "international",
      iconType: "landmark",
      description: "Swiss global bank with wealth management and corporate banking.",
      features: ["Global wealth management", "Corporate lending", "Structured trade finance"],
      ctaText: "Learn More",
      url: "https://www.ubs.com/global/en/our-firm/what-we-do.html",
      sourceAuthority: "UBS",
      active: "true",
    },
    {
      name: "ICBC (Industrial & Commercial Bank of China)",
      category: "international",
      iconType: "landmark",
      description: "World's largest bank by assets with growing US business presence.",
      features: ["Cross-border trade finance", "RMB settlement", "Global network in 40+ countries"],
      ctaText: "Learn More",
      url: "https://www.icbc.com.cn/en/",
      sourceAuthority: "ICBC",
      active: "true",
    },
    {
      name: "MUFG (Mitsubishi UFJ Financial Group)",
      category: "international",
      iconType: "landmark",
      description: "Japan's largest bank offering global corporate banking services.",
      features: ["Asia-Pacific expertise", "Project finance", "Trade & supply chain finance"],
      ctaText: "Learn More",
      url: "https://www.mufgamericas.com/",
      sourceAuthority: "MUFG",
      active: "true",
    },
    {
      name: "DBS Bank Business",
      category: "international",
      iconType: "landmark",
      description: "Southeast Asia's largest bank, named world's best digital bank.",
      features: ["Digital business accounts", "Trade finance", "Asia-focused trade corridors"],
      ctaText: "Learn More",
      url: "https://www.dbs.com/sme/default.page",
      sourceAuthority: "DBS Bank",
      active: "true",
    },
    {
      name: "Nedbank Business (South Africa)",
      category: "international",
      iconType: "landmark",
      description: "Top South African bank for business banking across Africa.",
      features: ["Pan-African banking", "Trade finance", "FX & treasury solutions"],
      ctaText: "Learn More",
      url: "https://www.nedbank.co.za/content/nedbank/desktop/gt/en/business.html",
      sourceAuthority: "Nedbank",
      active: "true",
    },
    {
      name: "Banco do Brasil Business",
      category: "international",
      iconType: "landmark",
      description: "Brazil's largest bank with international trade and business services.",
      features: ["Latin American expertise", "Import/export financing", "FX services"],
      ctaText: "Learn More",
      url: "https://www.bb.com.br/en",
      sourceAuthority: "Banco do Brasil",
      active: "true",
    },
    {
      name: "Emirates NBD Business",
      category: "international",
      iconType: "landmark",
      description: "Leading Middle Eastern bank for SME and trade finance.",
      features: ["SME business accounts", "Islamic banking options", "Trade finance"],
      ctaText: "Learn More",
      url: "https://www.emiratesnbd.com/en/business-banking",
      sourceAuthority: "Emirates NBD",
      active: "true",
    },
    {
      name: "Airwallex",
      category: "international",
      iconType: "landmark",
      description: "Global payment infrastructure for businesses with multi-currency accounts.",
      features: ["Multi-currency accounts in 60+ currencies", "Low FX rates", "API-driven payments"],
      ctaText: "Open Account",
      url: "https://www.airwallex.com/",
      sourceAuthority: "Airwallex",
      active: "true",
    },
    {
      name: "WorldFirst Business",
      category: "international",
      iconType: "landmark",
      description: "International payment specialist for e-commerce and marketplace sellers.",
      features: ["Collect in 100+ marketplaces", "Hold 15+ currencies", "Low-cost FX transfers"],
      ctaText: "Sign Up",
      url: "https://www.worldfirst.com/",
      sourceAuthority: "WorldFirst",
      active: "true",
    },

    // --- International Alternative Funding (20) ---
    {
      name: "Kickstarter",
      category: "intl-alternative",
      iconType: "dollar",
      description: "World's largest creative crowdfunding platform for product launches.",
      features: ["All-or-nothing funding model", "Global backer community", "No equity given up"],
      ctaText: "Start a Project",
      url: "https://www.kickstarter.com/",
      sourceAuthority: "Kickstarter",
      active: "true",
    },
    {
      name: "Indiegogo",
      category: "intl-alternative",
      iconType: "dollar",
      description: "Flexible crowdfunding for tech, design, and social impact projects worldwide.",
      features: ["Flexible & fixed funding options", "InDemand for ongoing sales", "Global reach in 200+ countries"],
      ctaText: "Start Campaign",
      url: "https://www.indiegogo.com/",
      sourceAuthority: "Indiegogo",
      active: "true",
    },
    {
      name: "Seedrs",
      category: "intl-alternative",
      iconType: "dollar",
      description: "Leading European equity crowdfunding platform for startups.",
      features: ["Equity crowdfunding", "Secondary market for shares", "FCA regulated (UK)"],
      ctaText: "Raise Capital",
      url: "https://www.seedrs.com/",
      sourceAuthority: "Seedrs",
      active: "true",
    },
    {
      name: "Crowdcube",
      category: "intl-alternative",
      iconType: "dollar",
      description: "UK-based equity crowdfunding with £1B+ invested in 1,300+ businesses.",
      features: ["Equity & bond investments", "Large investor community", "FCA regulated"],
      ctaText: "Raise Funding",
      url: "https://www.crowdcube.com/",
      sourceAuthority: "Crowdcube",
      active: "true",
    },
    {
      name: "OurCrowd (Israel)",
      category: "intl-alternative",
      iconType: "dollar",
      description: "Global venture investing platform based in Israel, $2B+ deployed.",
      features: ["Venture capital access", "Portfolio diversification", "Due-diligence screened deals"],
      ctaText: "Apply for Funding",
      url: "https://www.ourcrowd.com/",
      sourceAuthority: "OurCrowd",
      active: "true",
    },
    {
      name: "WeFunder",
      category: "intl-alternative",
      iconType: "dollar",
      description: "US Regulation Crowdfunding platform — raise up to $5M from everyday investors.",
      features: ["Reg CF compliant", "Community-driven investing", "SAFE & equity options"],
      ctaText: "Start Raising",
      url: "https://wefunder.com/",
      sourceAuthority: "WeFunder",
      active: "true",
    },
    {
      name: "Republic",
      category: "intl-alternative",
      iconType: "dollar",
      description: "Invest in startups, crypto, and real estate — or raise capital for yours.",
      features: ["Reg CF & Reg A+ offerings", "Crypto & token fundraising", "Community engagement tools"],
      ctaText: "Raise Capital",
      url: "https://republic.com/",
      sourceAuthority: "Republic",
      active: "true",
    },
    {
      name: "StartEngine",
      category: "intl-alternative",
      iconType: "dollar",
      description: "Equity crowdfunding platform with 1M+ investors for US & international startups.",
      features: ["Reg CF & Reg A+ options", "Secondary trading market", "Investor CRM tools"],
      ctaText: "Start Raising",
      url: "https://www.startengine.com/",
      sourceAuthority: "StartEngine",
      active: "true",
    },
    {
      name: "Clearco (formerly Clearbanc)",
      category: "intl-alternative",
      iconType: "dollar",
      description: "Revenue-based financing for e-commerce and SaaS — no equity required.",
      features: ["No equity dilution", "AI-driven funding decisions", "Pay back from revenue"],
      ctaText: "Get Funded",
      url: "https://clear.co/",
      sourceAuthority: "Clearco",
      active: "true",
    },
    {
      name: "Pipe",
      category: "intl-alternative",
      iconType: "dollar",
      description: "Turn recurring revenue into upfront capital — trade your contracts.",
      features: ["Non-dilutive funding", "Revenue-based advances", "Instant access to capital"],
      ctaText: "Get Started",
      url: "https://pipe.com/",
      sourceAuthority: "Pipe",
      active: "true",
    },
    {
      name: "Capchase",
      category: "intl-alternative",
      iconType: "dollar",
      description: "Non-dilutive financing for SaaS companies based on recurring revenue.",
      features: ["Draw down annual contracts upfront", "No warrants or equity", "Fast approval"],
      ctaText: "Apply Now",
      url: "https://www.capchase.com/",
      sourceAuthority: "Capchase",
      active: "true",
    },
    {
      name: "Lighter Capital",
      category: "intl-alternative",
      iconType: "dollar",
      description: "Revenue-based financing for tech companies — up to $4M, no equity.",
      features: ["Up to $4M funding", "No board seats or equity", "Flexible repayment from revenue"],
      ctaText: "Apply Now",
      url: "https://www.lightercapital.com/",
      sourceAuthority: "Lighter Capital",
      active: "true",
    },
    {
      name: "Funding Circle (UK/Global)",
      category: "intl-alternative",
      iconType: "dollar",
      description: "Global SME lending platform with $15B+ lent across US, UK, Germany.",
      features: ["Term loans up to $500K", "Competitive rates", "Fast online application"],
      ctaText: "Check Your Rate",
      url: "https://www.fundingcircle.com/",
      sourceAuthority: "Funding Circle",
      active: "true",
    },
    {
      name: "iwoca (UK/Europe)",
      category: "intl-alternative",
      iconType: "dollar",
      description: "Flexible business credit for UK and European small businesses.",
      features: ["Credit lines up to £500K", "5-minute application", "Draw down what you need"],
      ctaText: "Apply Now",
      url: "https://www.iwoca.co.uk/",
      sourceAuthority: "iwoca",
      active: "true",
    },
    {
      name: "Lendio Global Marketplace",
      category: "intl-alternative",
      iconType: "dollar",
      description: "Marketplace connecting businesses to 75+ lenders for the best terms.",
      features: ["Compare multiple offers", "SBA, term, line of credit options", "Free to apply"],
      ctaText: "Find a Loan",
      url: "https://www.lendio.com/",
      sourceAuthority: "Lendio",
      active: "true",
    },
    {
      name: "Beehive (UAE/Middle East)",
      category: "intl-alternative",
      iconType: "dollar",
      description: "First regulated P2P lending platform in the UAE and Middle East.",
      features: ["Shariah-compliant options", "SME financing in MENA region", "DFSA regulated"],
      ctaText: "Apply for Funding",
      url: "https://www.beehive.ae/",
      sourceAuthority: "Beehive",
      active: "true",
    },
    {
      name: "Kreditech / Monedo (Germany)",
      category: "intl-alternative",
      iconType: "dollar",
      description: "AI-driven credit scoring for underserved markets in Europe.",
      features: ["AI-based credit decisions", "Fast digital application", "Cross-border lending"],
      ctaText: "Learn More",
      url: "https://www.monedo.com/",
      sourceAuthority: "Monedo",
      active: "true",
    },
    {
      name: "Ant Group / MYbank (China/Asia)",
      category: "intl-alternative",
      iconType: "dollar",
      description: "China's largest digital bank serving 40M+ small businesses.",
      features: ["3-minute loan application", "AI credit assessment", "No collateral required"],
      ctaText: "Learn More",
      url: "https://www.antgroup.com/en",
      sourceAuthority: "Ant Group",
      active: "true",
    },
    {
      name: "M-Pesa Business (Africa)",
      category: "intl-alternative",
      iconType: "dollar",
      description: "Africa's leading mobile money platform with business lending and payments.",
      features: ["Mobile-first business payments", "Micro-lending via mobile", "50M+ users across Africa"],
      ctaText: "Learn More",
      url: "https://www.safaricom.co.ke/m-pesa",
      sourceAuthority: "Safaricom M-Pesa",
      active: "true",
    },
    {
      name: "Grab Financial (Southeast Asia)",
      category: "intl-alternative",
      iconType: "dollar",
      description: "Digital lending and payments for SMEs across Southeast Asia.",
      features: ["Working capital loans", "Digital payments ecosystem", "Integrated with Grab platform"],
      ctaText: "Learn More",
      url: "https://www.grab.com/sg/business/",
      sourceAuthority: "Grab Financial",
      active: "true",
    },

    // --- Alternative Funding Backfill (5) ---
    {
      name: "Kiva U.S.",
      category: "alternative",
      iconType: "dollar",
      description: "0% interest crowdfunded microloans up to $15K for underserved entrepreneurs.",
      features: ["0% interest loans", "Crowdfunded by individuals", "No credit score minimum"],
      ctaText: "Apply Now",
      url: "https://www.kiva.org/borrow",
      sourceAuthority: "Kiva",
      active: "true",
    },
    {
      name: "Credibly",
      category: "alternative",
      iconType: "dollar",
      description: "Working capital and merchant cash advances for small businesses.",
      features: ["Same-day funding available", "$5K–$600K advances", "Short-term & flexible terms"],
      ctaText: "Get Started",
      url: "https://www.credibly.com/",
      sourceAuthority: "Credibly",
      active: "true",
    },
    {
      name: "Fundbox",
      category: "alternative",
      iconType: "dollar",
      description: "AI-powered line of credit and net-terms financing for small businesses.",
      features: ["Credit lines up to $150K", "Draw & repay flexibly", "AI-driven approval"],
      ctaText: "Check Your Rate",
      url: "https://fundbox.com/",
      sourceAuthority: "Fundbox",
      active: "true",
    },
    {
      name: "Bluevine",
      category: "alternative",
      iconType: "dollar",
      description: "Business line of credit up to $250K with fast online application.",
      features: ["Lines up to $250K", "Weekly or monthly repayment", "As fast as 24hr funding"],
      ctaText: "Check Eligibility",
      url: "https://www.bluevine.com/",
      sourceAuthority: "Bluevine",
      active: "true",
    },
    {
      name: "Biz2Credit",
      category: "alternative",
      iconType: "dollar",
      description: "Online marketplace matching businesses with term loans, SBA loans, and more.",
      features: ["Multiple loan products", "Fast pre-qualification", "$25K–$2M available"],
      ctaText: "Apply Now",
      url: "https://www.biz2credit.com/",
      sourceAuthority: "Biz2Credit",
      active: "true",
    },
  ];

  for (const option of NEW_OPTIONS) {
    const [existing] = await db.select({ id: fundingOptions.id, category: fundingOptions.category })
      .from(fundingOptions)
      .where(eq(fundingOptions.name, option.name))
      .limit(1);
    if (!existing) {
      await db.insert(fundingOptions).values(option).onConflictDoNothing();
      console.log(`Upserted missing funding option: ${option.name}`);
    } else if (existing.category !== option.category) {
      await db.update(fundingOptions).set({ category: option.category }).where(eq(fundingOptions.name, option.name));
      console.log(`Updated category for ${option.name}: ${existing.category} → ${option.category}`);
    }
  }
}

export async function seedFundingOptions(): Promise<void> {
  const existing = await db.select({ id: fundingOptions.id }).from(fundingOptions).limit(1);
  if (existing.length > 0) {
    await upsertMissingFundingOptions();
    return;
  }

  const seedData: Omit<typeof fundingOptions.$inferInsert, "id" | "createdAt" | "updatedAt">[] = [
    // --- Banking ---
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
      name: "Lili Business Banking",
      category: "banking",
      iconType: "landmark",
      description: "Banking built for small business owners with built-in tax tools.",
      features: ["No monthly fees", "Automatic tax savings bucket", "Expense tracking & invoicing"],
      ctaText: "Open Account",
      url: "https://prod.lili.co/welcome",
      sourceAuthority: "Lili",
      active: "true",
    },
    {
      name: "Novo Business Checking",
      category: "banking",
      iconType: "landmark",
      description: "Free business checking with built-in invoicing and integrations.",
      features: ["No monthly fees or minimums", "Free invoicing tools", "Integrates with Stripe, Shopify & more"],
      ctaText: "Open Account",
      url: "https://www.novo.co/",
      sourceAuthority: "Novo",
      active: "true",
    },
    {
      name: "Axos Basic Business Checking",
      category: "banking",
      iconType: "landmark",
      description: "Online business checking with unlimited domestic ATM fee refunds.",
      features: ["No monthly maintenance fee", "Unlimited ATM fee refunds", "Early direct deposit"],
      ctaText: "Open Account",
      url: "https://www.axosbank.com/business/business-checking",
      sourceAuthority: "Axos Bank",
      active: "true",
    },
    {
      name: "Grasshopper Business Checking",
      category: "banking",
      iconType: "landmark",
      description: "Digital-first business banking earning interest on checking.",
      features: ["Earn interest on checking", "No monthly fees", "FDIC insured"],
      ctaText: "Open Account",
      url: "https://www.grasshopper.bank/business-checking/",
      sourceAuthority: "Grasshopper",
      active: "true",
    },
    // --- Credit ---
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
      name: "Capital One Spark Cash Plus",
      category: "credit",
      iconType: "credit-card",
      description: "Unlimited 2% cash back on every business purchase.",
      features: ["Unlimited 2% cash back", "No preset spending limit", "$150 annual fee"],
      ctaText: "Apply Now",
      url: "https://www.capitalone.com/small-business/credit-cards/spark-cash-plus/",
      sourceAuthority: "Capital One",
      active: "true",
    },
    {
      name: "Chase Ink Business Unlimited",
      category: "credit",
      iconType: "credit-card",
      description: "Simple flat-rate cash back for everyday business spending.",
      features: ["1.5% cash back on all purchases", "0% intro APR for 12 months", "No annual fee"],
      ctaText: "Apply Now",
      url: "https://creditcards.chase.com/business-credit-cards/ink/unlimited",
      sourceAuthority: "Chase",
      active: "true",
    },
    {
      name: "American Express Blue Business Cash",
      category: "credit",
      iconType: "credit-card",
      description: "Earn cash back automatically with no annual fee.",
      features: ["2% cash back on first $50K/year", "0% intro APR for 12 months", "No annual fee"],
      ctaText: "Apply Now",
      url: "https://www.americanexpress.com/us/credit-cards/business/business-credit-cards/american-express-blue-business-cash-credit-card-amex/",
      sourceAuthority: "American Express",
      active: "true",
    },
    {
      name: "Divvy by Bill.com",
      category: "credit",
      iconType: "credit-card",
      description: "Free expense management with corporate credit cards.",
      features: ["Real-time budget controls", "Automated receipt matching", "No fees or interest"],
      ctaText: "Apply Now",
      url: "https://www.bill.com/product/spend-and-expense",
      sourceAuthority: "Bill.com",
      active: "true",
    },
    // --- Loans ---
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
      name: "SBA 7(a) Loans",
      category: "loans",
      iconType: "pie-chart",
      description: "The SBA's primary lending program for small businesses up to $5M.",
      features: ["Loans up to $5 million", "Competitive interest rates", "Longer repayment terms"],
      ctaText: "Learn More",
      url: "https://www.sba.gov/funding-programs/loans/7a-loans",
      sourceAuthority: "SBA",
      active: "true",
    },
    {
      name: "Accion Opportunity Fund",
      category: "loans",
      iconType: "pie-chart",
      description: "Community lending for underserved small business owners.",
      features: ["Loans from $5K to $250K", "Flexible credit requirements", "Bilingual support available"],
      ctaText: "Apply Now",
      url: "https://www.accionopportunityfund.org/",
      sourceAuthority: "Accion",
      active: "true",
    },
    {
      name: "Fundbox Line of Credit",
      category: "loans",
      iconType: "pie-chart",
      description: "Revolving line of credit up to $150K for cash flow gaps.",
      features: ["Draw funds as needed", "Repay over 12 or 24 weeks", "No impact to credit to check offers"],
      ctaText: "Check Your Rate",
      url: "https://fundbox.com/line-of-credit/",
      sourceAuthority: "Fundbox",
      active: "true",
    },
    {
      name: "OnDeck Business Loans",
      category: "loans",
      iconType: "pie-chart",
      description: "Short-term loans and lines of credit for established businesses.",
      features: ["Term loans up to $250K", "Lines of credit up to $100K", "Fast approval and funding"],
      ctaText: "Apply Now",
      url: "https://www.ondeck.com/",
      sourceAuthority: "OnDeck",
      active: "true",
    },
    {
      name: "LendingClub Business Loans",
      category: "loans",
      iconType: "pie-chart",
      description: "Fixed-rate business loans with no prepayment penalties.",
      features: ["Loans from $5K to $500K", "Fixed monthly payments", "No prepayment penalty"],
      ctaText: "Check Your Rate",
      url: "https://www.lendingclub.com/business/",
      sourceAuthority: "LendingClub",
      active: "true",
    },
    {
      name: "Kabbage by American Express",
      category: "loans",
      iconType: "pie-chart",
      description: "Flexible line of credit for small businesses up to $250K.",
      features: ["Lines of credit up to $250K", "Automated application process", "Funds available same day"],
      ctaText: "Apply Now",
      url: "https://www.kabbage.com/",
      sourceAuthority: "American Express",
      active: "true",
    },
    {
      name: "CDC Small Business Finance",
      category: "loans",
      iconType: "pie-chart",
      description: "SBA-backed loans from the nation's top community lender.",
      features: ["SBA 504 and 7(a) loans", "Low down payments", "Supports underserved communities"],
      ctaText: "Learn More",
      url: "https://cdcloans.com/",
      sourceAuthority: "CDC Small Business Finance",
      active: "true",
    },
    // --- Grants ---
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
      name: "Hello Alice Small Business Grants",
      category: "grants",
      iconType: "dollar",
      description: "Curated grants and resources for diverse small business owners.",
      features: ["Regularly updated grant listings", "Free business resource tools", "Focus on underrepresented founders"],
      ctaText: "Explore Grants",
      url: "https://helloalice.com/grants/",
      sourceAuthority: "Hello Alice",
      active: "true",
    },
    {
      name: "SCORE Free Mentorship",
      category: "grants",
      iconType: "dollar",
      description: "Free SBA-backed mentorship and small business workshops.",
      features: ["Free one-on-one mentoring", "Workshops and webinars", "10,000+ volunteer mentors"],
      ctaText: "Find a Mentor",
      url: "https://www.score.org/",
      sourceAuthority: "SCORE",
      active: "true",
    },
    {
      name: "SBA SBIR/STTR Grants",
      category: "grants",
      iconType: "dollar",
      description: "Federal R&D grants for innovative small tech businesses.",
      features: ["Non-dilutive funding", "Phase I up to $275K", "No repayment required"],
      ctaText: "Learn More",
      url: "https://www.sbir.gov/",
      sourceAuthority: "SBA",
      active: "true",
    },
    {
      name: "Amber Grant for Women",
      category: "grants",
      iconType: "dollar",
      description: "Monthly $10,000 grant awarded to women-owned businesses.",
      features: ["$10,000 monthly award", "$25,000 annual grand prize", "Simple application process"],
      ctaText: "Apply Now",
      url: "https://ambergrantsforwomen.com/",
      sourceAuthority: "WomensNet",
      active: "true",
    },
    {
      name: "FedEx Small Business Grant",
      category: "grants",
      iconType: "dollar",
      description: "Annual grant contest awarding up to $50,000 to small businesses.",
      features: ["Grand prize of $50,000", "Additional prizes available", "Nationwide competition"],
      ctaText: "Learn More",
      url: "https://www.fedex.com/en-us/small-business/grant-contest.html",
      sourceAuthority: "FedEx",
      active: "true",
    },
    {
      name: "IFundWomen",
      category: "grants",
      iconType: "dollar",
      description: "Grants, coaching, and crowdfunding for women entrepreneurs.",
      features: ["Universal grant database", "Business coaching included", "Crowdfunding platform"],
      ctaText: "Explore Grants",
      url: "https://ifundwomen.com/grants",
      sourceAuthority: "IFundWomen",
      active: "true",
    },
    {
      name: "NASE Growth Grants",
      category: "grants",
      iconType: "dollar",
      description: "Up to $4,000 grants for self-employed and micro-businesses.",
      features: ["Up to $4,000 per grant", "For self-employed individuals", "Quarterly awards"],
      ctaText: "Apply Now",
      url: "https://www.nase.org/become-a-member/grants",
      sourceAuthority: "NASE",
      active: "true",
    },
    // --- Fintech ---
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
    {
      name: "Stripe Capital",
      category: "fintech",
      iconType: "dollar",
      description: "Revenue-based financing for businesses that use Stripe.",
      features: ["No application needed — offers are automatic", "Repay as a % of daily sales", "No compounding interest"],
      ctaText: "Learn More",
      url: "https://stripe.com/capital",
      sourceAuthority: "Stripe",
      active: "true",
    },
    {
      name: "Square Loans",
      category: "fintech",
      iconType: "dollar",
      description: "Business loans for Square sellers based on sales history.",
      features: ["Automatic daily repayment", "No interest — one fixed fee", "Offers based on sales data"],
      ctaText: "Learn More",
      url: "https://squareup.com/us/en/banking/loans",
      sourceAuthority: "Square",
      active: "true",
    },
    {
      name: "PayPal Working Capital",
      category: "fintech",
      iconType: "dollar",
      description: "Business loans for PayPal sellers — repay from sales.",
      features: ["One fixed fee, no interest", "Repay automatically from sales", "No credit check"],
      ctaText: "Learn More",
      url: "https://www.paypal.com/us/webapps/mpp/paypal-business-loan",
      sourceAuthority: "PayPal",
      active: "true",
    },
    {
      name: "Shopify Capital",
      category: "fintech",
      iconType: "dollar",
      description: "Funding for Shopify merchants based on store performance.",
      features: ["Loans or merchant cash advances", "Repay through future sales", "No credit check required"],
      ctaText: "Learn More",
      url: "https://www.shopify.com/capital",
      sourceAuthority: "Shopify",
      active: "true",
    },
    // --- Alternative ---
    {
      name: "WeFunder",
      category: "alternative",
      iconType: "dollar",
      description: "Raise investment from your community and the public.",
      features: ["Raise up to $5M per year", "Keep full control of company", "Open to non-accredited investors"],
      ctaText: "Start Raising",
      url: "https://wefunder.com/",
      sourceAuthority: "WeFunder",
      active: "true",
    },
    {
      name: "Republic",
      category: "alternative",
      iconType: "dollar",
      description: "Equity crowdfunding platform for startups and real estate.",
      features: ["Invest as little as $50", "SEC-regulated offerings", "Community-driven fundraising"],
      ctaText: "Learn More",
      url: "https://republic.com/",
      sourceAuthority: "Republic",
      active: "true",
    },
    {
      name: "StartEngine",
      category: "alternative",
      iconType: "dollar",
      description: "Equity crowdfunding to raise capital from everyday investors.",
      features: ["Raise from anyone, not just VCs", "Reg CF and Reg A+ offerings", "Built-in investor community"],
      ctaText: "Start Raising",
      url: "https://www.startengine.com/",
      sourceAuthority: "StartEngine",
      active: "true",
    },
    {
      name: "Kickstarter",
      category: "alternative",
      iconType: "dollar",
      description: "Rewards-based crowdfunding for creative and product businesses.",
      features: ["All-or-nothing funding model", "Global backer community", "No equity given up"],
      ctaText: "Start a Project",
      url: "https://www.kickstarter.com/",
      sourceAuthority: "Kickstarter",
      active: "true",
    },
    {
      name: "Indiegogo",
      category: "alternative",
      iconType: "dollar",
      description: "Flexible crowdfunding for entrepreneurs and innovators.",
      features: ["Flexible or fixed funding", "InDemand for ongoing sales", "Global reach"],
      ctaText: "Start a Campaign",
      url: "https://www.indiegogo.com/",
      sourceAuthority: "Indiegogo",
      active: "true",
    },
    {
      name: "Clearco Revenue-Based Financing",
      category: "alternative",
      iconType: "dollar",
      description: "Non-dilutive capital for e-commerce and SaaS businesses.",
      features: ["No equity or personal guarantee", "Fund marketing and inventory", "Repay as a % of revenue"],
      ctaText: "Get Funded",
      url: "https://clear.co/",
      sourceAuthority: "Clearco",
      active: "true",
    },
    {
      name: "Honeycomb Credit",
      category: "alternative",
      iconType: "dollar",
      description: "Community-funded loans so your customers can invest in you.",
      features: ["Raise $50K to $500K", "Your community lends to you", "Fixed interest rate"],
      ctaText: "Learn More",
      url: "https://www.honeycombcredit.com/",
      sourceAuthority: "Honeycomb Credit",
      active: "true",
    },
    {
      name: "Mainvest",
      category: "alternative",
      iconType: "dollar",
      description: "Revenue-sharing investment from local community supporters.",
      features: ["Community-backed funding", "Revenue-sharing repayment", "Built for Main Street businesses"],
      ctaText: "Start Raising",
      url: "https://mainvest.com/",
      sourceAuthority: "Mainvest",
      active: "true",
    },
    {
      name: "Kiva U.S.",
      category: "alternative",
      iconType: "dollar",
      description: "0% interest crowdfunded microloans up to $15K for underserved entrepreneurs.",
      features: ["0% interest loans", "Crowdfunded by individuals", "No credit score minimum"],
      ctaText: "Apply Now",
      url: "https://www.kiva.org/borrow",
      sourceAuthority: "Kiva",
      active: "true",
    },
    {
      name: "Credibly",
      category: "alternative",
      iconType: "dollar",
      description: "Working capital and merchant cash advances for small businesses.",
      features: ["Same-day funding available", "$5K–$600K advances", "Short-term & flexible terms"],
      ctaText: "Get Started",
      url: "https://www.credibly.com/",
      sourceAuthority: "Credibly",
      active: "true",
    },
    {
      name: "Fundbox",
      category: "alternative",
      iconType: "dollar",
      description: "AI-powered line of credit and net-terms financing for small businesses.",
      features: ["Credit lines up to $150K", "Draw & repay flexibly", "AI-driven approval"],
      ctaText: "Check Your Rate",
      url: "https://fundbox.com/",
      sourceAuthority: "Fundbox",
      active: "true",
    },
    {
      name: "Bluevine",
      category: "alternative",
      iconType: "dollar",
      description: "Business line of credit up to $250K with fast online application.",
      features: ["Lines up to $250K", "Weekly or monthly repayment", "As fast as 24hr funding"],
      ctaText: "Check Eligibility",
      url: "https://www.bluevine.com/",
      sourceAuthority: "Bluevine",
      active: "true",
    },
    {
      name: "Biz2Credit",
      category: "alternative",
      iconType: "dollar",
      description: "Online marketplace matching businesses with term loans, SBA loans, and more.",
      features: ["Multiple loan products", "Fast pre-qualification", "$25K–$2M available"],
      ctaText: "Apply Now",
      url: "https://www.biz2credit.com/",
      sourceAuthority: "Biz2Credit",
      active: "true",
    },
  ];

  for (const option of seedData) {
    await db.insert(fundingOptions).values(option);
  }

  console.log(`Seeded ${seedData.length} funding options`);

  await upsertMissingFundingOptions();
}
