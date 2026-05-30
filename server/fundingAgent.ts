import OpenAI from "openai";
import { getOpenAIApiKey, getOpenAIBaseUrl } from "./env";
import { db } from "./db";
import { fundingOptions } from "@shared/schema";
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

const VALID_CATEGORIES = [
  "banking",
  "credit",
  "loans",
  "grants",
  "fintech",
  "alternative",
  "minority",
  "international",
  "intl-alternative",
] as const;
const VALID_ICON_TYPES = [
  "landmark",
  "credit-card",
  "pie-chart",
  "dollar",
] as const;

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

export async function runFundingAgent(): Promise<{
  added: number;
  errors: string[];
}> {
  const errors: string[] = [];

  const openai = getOpenAIClient();
  const response = await openai.chat.completions.create({
    model: "gpt-4.1",
    messages: [
      { role: "system", content: FUNDING_AGENT_PROMPT },
      {
        role: "user",
        content:
          "Generate the funding options list now. Return only the JSON array.",
      },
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
    const jsonStr = rawContent
      .replace(/```json\n?/g, "")
      .replace(/```\n?/g, "")
      .trim();
    parsed = JSON.parse(jsonStr);
  } catch (e) {
    throw new Error(
      `Failed to parse AI response as JSON: ${(e as Error).message}`,
    );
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
      errors.push(
        `Invalid entry skipped: ${JSON.stringify(item).substring(0, 80)} — ${result.error.issues[0]?.message}`,
      );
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

  const categoriesPresent = new Set(validOptions.map((o) => o.category));
  if (categoriesPresent.size < 3) {
    throw new Error(
      `Insufficient category diversity: only ${categoriesPresent.size} categories (need at least 3)`,
    );
  }

  if (validOptions.length < 12) {
    throw new Error(
      `Only ${validOptions.length} valid funding options produced — minimum 12 required`,
    );
  }

  // Independent URL verification before any DB write. Funding partner
  // URLs change often; refusing to publish a candidate the open web no
  // longer resolves prevents the catalog from filling with dead links.
  const { verifyPublicUrl } = await import("./providers/source-verifier");
  const verifiedOptions: typeof validOptions = [];
  for (const option of validOptions) {
    const verification = await verifyPublicUrl(option.url);
    if (verification.verificationStatus !== "verified") {
      const detail =
        verification.statusCode !== undefined
          ? `status=${verification.statusCode}`
          : verification.error ?? "unknown";
      errors.push(`Unverified funding URL skipped: ${option.url} (${detail})`);
      continue;
    }
    verifiedOptions.push(option);
  }

  if (verifiedOptions.length < 5) {
    throw new Error(
      `Only ${verifiedOptions.length} verified funding options after URL checks — refusing to refresh the live catalog with too few rows`,
    );
  }

  await db.transaction(async (tx) => {
    await tx.update(fundingOptions).set({ active: "false" });

    for (const option of verifiedOptions) {
      const existing = await tx
        .select({ id: fundingOptions.id })
        .from(fundingOptions)
        .where(eq(fundingOptions.name, option.name))
        .limit(1);

      if (existing.length > 0) {
        await tx
          .update(fundingOptions)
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

// ─── Curated 103 Funding Options ──────────────────────────────────────────────
// 9 categories: banking(12), credit(10), loans(14), grants(12), fintech(10),
// alternative(10), minority(12), international(12), intl-alternative(11) = 103
const ALL_FUNDING_OPTIONS: Omit<
  typeof fundingOptions.$inferInsert,
  "id" | "createdAt" | "updatedAt"
>[] = [
  // ── Banking (12) ────────────────────────────────────────────────────────────
  {
    name: "Mercury Business Banking",
    category: "banking",
    iconType: "landmark",
    description: "Modern banking built for startups with no hidden fees.",
    features: [
      "No monthly fees",
      "Integrated with accounting tools",
      "Virtual & physical cards",
    ],
    ctaText: "Open Account",
    url: "https://mercury.com/",
    sourceAuthority: "Mercury",
    active: "true",
  },
  {
    name: "Relay Business Banking",
    category: "banking",
    iconType: "landmark",
    description:
      "Fee-free business checking with profit-first budgeting tools.",
    features: [
      "No monthly fees",
      "Up to 20 checking accounts",
      "Automatic expense categorization",
    ],
    ctaText: "Open Account",
    url: "https://relayfi.com/",
    sourceAuthority: "Relay",
    active: "true",
  },
  {
    name: "Bluevine Business Checking",
    category: "banking",
    iconType: "landmark",
    description: "Earn high interest on your business checking balance.",
    features: [
      "2% APY on balances",
      "No monthly fees",
      "Send & receive ACH free",
    ],
    ctaText: "Open Account",
    url: "https://www.bluevine.com/",
    sourceAuthority: "Bluevine",
    active: "true",
  },
  {
    name: "Lili Business Banking",
    category: "banking",
    iconType: "landmark",
    description:
      "Banking built for small business owners with built-in tax tools.",
    features: [
      "No monthly fees",
      "Automatic tax savings bucket",
      "Expense tracking & invoicing",
    ],
    ctaText: "Open Account",
    url: "https://lili.co/",
    sourceAuthority: "Lili",
    active: "true",
  },
  {
    name: "Novo Business Checking",
    category: "banking",
    iconType: "landmark",
    description:
      "Free business checking with built-in invoicing and integrations.",
    features: [
      "No monthly fees or minimums",
      "Free invoicing tools",
      "Integrates with Stripe, Shopify & more",
    ],
    ctaText: "Open Account",
    url: "https://www.novo.co/",
    sourceAuthority: "Novo",
    active: "true",
  },
  {
    name: "Axos Basic Business Checking",
    category: "banking",
    iconType: "landmark",
    description:
      "Online business checking with unlimited domestic ATM fee refunds.",
    features: [
      "No monthly maintenance fee",
      "Unlimited ATM fee refunds",
      "Early direct deposit",
    ],
    ctaText: "Open Account",
    url: "https://www.axosbank.com/business/business-checking",
    sourceAuthority: "Axos Bank",
    active: "true",
  },
  {
    name: "Grasshopper Business Checking",
    category: "banking",
    iconType: "landmark",
    description:
      "Digital-first business banking earning interest on every dollar.",
    features: ["Earn interest on checking", "No monthly fees", "FDIC insured"],
    ctaText: "Open Account",
    url: "https://www.grasshopper.bank/business-checking/",
    sourceAuthority: "Grasshopper",
    active: "true",
  },
  {
    name: "Found Business Banking",
    category: "banking",
    iconType: "landmark",
    description:
      "All-in-one banking for self-employed with automatic tax tools.",
    features: [
      "Built-in tax withholding",
      "No monthly fees",
      "Instant business debit card",
    ],
    ctaText: "Open Account",
    url: "https://www.found.com/",
    sourceAuthority: "Found",
    active: "true",
  },
  {
    name: "Oxygen Business Banking",
    category: "banking",
    iconType: "landmark",
    description:
      "Mobile-first business banking with cashback on business purchases.",
    features: [
      "Cashback on purchases",
      "No monthly fees",
      "Instant virtual card",
    ],
    ctaText: "Open Account",
    url: "https://www.oxygen.us/",
    sourceAuthority: "Oxygen",
    active: "true",
  },
  {
    name: "NorthOne Business Banking",
    category: "banking",
    iconType: "landmark",
    description: "Simple business banking with sub-accounts for budgeting.",
    features: [
      "Envelopes for budget categories",
      "Connects to 150+ apps",
      "Same-day deposits",
    ],
    ctaText: "Open Account",
    url: "https://www.northone.com/",
    sourceAuthority: "NorthOne",
    active: "true",
  },
  {
    name: "Chase Business Complete Banking",
    category: "banking",
    iconType: "landmark",
    description: "Full-service business checking from America's largest bank.",
    features: [
      "4,700+ branch locations",
      "QuickAccept card processing included",
      "Built-in Chase Business Card access",
    ],
    ctaText: "Open Account",
    url: "https://www.chase.com/business/banking/checking",
    sourceAuthority: "Chase",
    active: "true",
  },
  {
    name: "Bank of America Business Advantage",
    category: "banking",
    iconType: "landmark",
    description: "Robust business checking with Preferred Rewards perks.",
    features: [
      "16,000+ ATMs",
      "Preferred Rewards perks tier",
      "Cash Flow Monitor dashboard",
    ],
    ctaText: "Open Account",
    url: "https://www.bankofamerica.com/smallbusiness/checking/",
    sourceAuthority: "Bank of America",
    active: "true",
  },

  // ── Credit Cards (10) ───────────────────────────────────────────────────────
  {
    name: "Ramp Corporate Card",
    category: "credit",
    iconType: "credit-card",
    description:
      "Spend management platform with corporate cards and auto-savings.",
    features: [
      "1.5% cashback on everything",
      "Automated expense reports",
      "No personal guarantee required",
    ],
    ctaText: "Apply Now",
    url: "https://ramp.com/",
    sourceAuthority: "Ramp",
    active: "true",
  },
  {
    name: "Brex Business Credit",
    category: "credit",
    iconType: "credit-card",
    description:
      "Corporate cards designed for high-growth companies, no personal guarantee.",
    features: [
      "High limits based on cash balance",
      "Rewards on SaaS & ads",
      "Integrated expense management",
    ],
    ctaText: "Apply Now",
    url: "https://www.brex.com/",
    sourceAuthority: "Brex",
    active: "true",
  },
  {
    name: "Capital One Spark Cash Plus",
    category: "credit",
    iconType: "credit-card",
    description:
      "Unlimited 2% cash back on every business purchase, no preset limit.",
    features: [
      "Unlimited 2% cash back",
      "No preset spending limit",
      "$150 annual fee",
    ],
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
    features: [
      "1.5% cash back on all purchases",
      "0% intro APR for 12 months",
      "No annual fee",
    ],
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
    features: [
      "2% cash back on first $50K/year",
      "0% intro APR for 12 months",
      "No annual fee",
    ],
    ctaText: "Apply Now",
    url: "https://www.americanexpress.com/us/credit-cards/business/business-credit-cards/american-express-blue-business-cash-credit-card-amex/",
    sourceAuthority: "American Express",
    active: "true",
  },
  {
    name: "Divvy by Bill.com",
    category: "credit",
    iconType: "credit-card",
    description:
      "Free corporate cards with real-time budget controls and expense management.",
    features: [
      "Real-time budget controls",
      "Automated receipt matching",
      "No fees when paying weekly",
    ],
    ctaText: "Apply Now",
    url: "https://www.bill.com/product/spend-and-expense",
    sourceAuthority: "Bill.com",
    active: "true",
  },
  {
    name: "Chase Ink Business Cash",
    category: "credit",
    iconType: "credit-card",
    description:
      "Earn 5% cash back on office supplies and internet/phone services.",
    features: [
      "5% back at office stores & on internet/phone",
      "2% back at gas & restaurants",
      "No annual fee",
    ],
    ctaText: "Apply Now",
    url: "https://creditcards.chase.com/business-credit-cards/ink/cash",
    sourceAuthority: "Chase",
    active: "true",
  },
  {
    name: "American Express Business Gold Card",
    category: "credit",
    iconType: "credit-card",
    description:
      "Earn 4x Membership Rewards on your top two spending categories.",
    features: [
      "4x points on top 2 categories",
      "No preset spending limit",
      "Travel & purchase protections",
    ],
    ctaText: "Apply Now",
    url: "https://www.americanexpress.com/us/credit-cards/business/business-credit-cards/american-express-business-gold-card-amex/",
    sourceAuthority: "American Express",
    active: "true",
  },
  {
    name: "U.S. Bank Business Triple Cash",
    category: "credit",
    iconType: "credit-card",
    description: "3% cash back at gas, office supply stores, and restaurants.",
    features: [
      "3% at gas, office & restaurants",
      "0% intro APR for 15 billing cycles",
      "No annual fee",
    ],
    ctaText: "Apply Now",
    url: "https://www.usbank.com/business/credit-cards/business-triple-cash-rewards-world-elite-mastercard.html",
    sourceAuthority: "U.S. Bank",
    active: "true",
  },
  {
    name: "Discover it Business Card",
    category: "credit",
    iconType: "credit-card",
    description: "No annual fee business card with unlimited 1.5% cash back.",
    features: [
      "Unlimited 1.5% cash back",
      "No annual fee",
      "Free employee cards",
    ],
    ctaText: "Apply Now",
    url: "https://www.discover.com/credit-cards/business/",
    sourceAuthority: "Discover",
    active: "true",
  },

  // ── Loans (14) ──────────────────────────────────────────────────────────────
  {
    name: "SBA Microloans",
    category: "loans",
    iconType: "pie-chart",
    description: "Government-backed loans up to $50,000 for small businesses.",
    features: [
      "Low interest rates",
      "Flexible terms up to 6 years",
      "Technical assistance included",
    ],
    ctaText: "Learn More",
    url: "https://www.sba.gov/funding-programs/loans/microloans",
    sourceAuthority: "SBA",
    active: "true",
  },
  {
    name: "SBA 7(a) Loans",
    category: "loans",
    iconType: "pie-chart",
    description:
      "The SBA's primary lending program for small businesses up to $5M.",
    features: [
      "Loans up to $5 million",
      "Competitive government-backed rates",
      "Longer repayment terms",
    ],
    ctaText: "Learn More",
    url: "https://www.sba.gov/funding-programs/loans/7a-loans",
    sourceAuthority: "SBA",
    active: "true",
  },
  {
    name: "SBA 504 Loans",
    category: "loans",
    iconType: "pie-chart",
    description:
      "Long-term, fixed-rate financing for major assets like real estate and equipment.",
    features: [
      "Up to $5.5M for eligible projects",
      "Fixed below-market rates",
      "10–25 year terms",
    ],
    ctaText: "Learn More",
    url: "https://www.sba.gov/funding-programs/loans/504-loans",
    sourceAuthority: "SBA",
    active: "true",
  },
  {
    name: "Kiva 0% Interest Loans",
    category: "loans",
    iconType: "pie-chart",
    description: "Crowdfunded microloans with 0% interest for entrepreneurs.",
    features: ["0% interest rate", "Up to $15,000", "No credit score minimum"],
    ctaText: "Apply Now",
    url: "https://www.kiva.org/borrow",
    sourceAuthority: "Kiva",
    active: "true",
  },
  {
    name: "Accion Opportunity Fund",
    category: "loans",
    iconType: "pie-chart",
    description:
      "Community lending for underserved small business owners nationwide.",
    features: [
      "Loans from $5K to $250K",
      "Flexible credit requirements",
      "Bilingual support available",
    ],
    ctaText: "Apply Now",
    url: "https://www.accionopportunityfund.org/",
    sourceAuthority: "Accion Opportunity Fund",
    active: "true",
  },
  {
    name: "Fundbox Line of Credit",
    category: "loans",
    iconType: "pie-chart",
    description: "Revolving line of credit up to $150K for cash flow gaps.",
    features: [
      "Draw funds as needed",
      "Repay over 12 or 24 weeks",
      "No impact to credit to check offers",
    ],
    ctaText: "Check Your Rate",
    url: "https://fundbox.com/line-of-credit/",
    sourceAuthority: "Fundbox",
    active: "true",
  },
  {
    name: "OnDeck Business Loans",
    category: "loans",
    iconType: "pie-chart",
    description:
      "Short-term loans and lines of credit for established businesses.",
    features: [
      "Term loans up to $250K",
      "Lines of credit up to $100K",
      "Fast approval and funding",
    ],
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
    features: [
      "Loans from $5K to $500K",
      "Fixed monthly payments",
      "No prepayment penalty",
    ],
    ctaText: "Check Your Rate",
    url: "https://www.lendingclub.com/business/",
    sourceAuthority: "LendingClub",
    active: "true",
  },
  {
    name: "Kabbage by American Express",
    category: "loans",
    iconType: "pie-chart",
    description: "Flexible line of credit up to $250K for small businesses.",
    features: [
      "Lines of credit up to $250K",
      "Automated application process",
      "Funds available same day",
    ],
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
    features: [
      "SBA 504 and 7(a) loans",
      "Low down payments",
      "Supports underserved communities",
    ],
    ctaText: "Learn More",
    url: "https://cdcloans.com/",
    sourceAuthority: "CDC Small Business Finance",
    active: "true",
  },
  {
    name: "Headway Capital",
    category: "loans",
    iconType: "pie-chart",
    description:
      "Flexible small business lines of credit with revolving access.",
    features: [
      "Lines of credit up to $100K",
      "Draw what you need, when you need it",
      "No prepayment penalty",
    ],
    ctaText: "Apply Now",
    url: "https://www.headwaycapital.com/",
    sourceAuthority: "Headway Capital",
    active: "true",
  },
  {
    name: "National Funding",
    category: "loans",
    iconType: "pie-chart",
    description:
      "Small business loans and equipment financing with fast approvals.",
    features: [
      "Loans from $10K to $500K",
      "Equipment financing available",
      "Approval in as little as 24 hours",
    ],
    ctaText: "Apply Now",
    url: "https://www.nationalfunding.com/",
    sourceAuthority: "National Funding",
    active: "true",
  },
  {
    name: "Rapid Finance",
    category: "loans",
    iconType: "pie-chart",
    description:
      "Working capital and merchant cash advances for businesses that need capital fast.",
    features: [
      "Merchant cash advances & term loans",
      "Funding as fast as 24 hours",
      "Flexible repayment options",
    ],
    ctaText: "Apply Now",
    url: "https://www.rapidfinance.com/",
    sourceAuthority: "Rapid Finance",
    active: "true",
  },
  {
    name: "Credibly Business Loans",
    category: "loans",
    iconType: "pie-chart",
    description:
      "Working capital loans and merchant cash advances up to $600K.",
    features: [
      "Same-day funding available",
      "$5K–$600K range",
      "Short-term & flexible terms",
    ],
    ctaText: "Get Started",
    url: "https://www.credibly.com/",
    sourceAuthority: "Credibly",
    active: "true",
  },

  // ── Grants & Mentorship (12) ─────────────────────────────────────────────────
  {
    name: "Grants.gov",
    category: "grants",
    iconType: "dollar",
    description:
      "Search all federal grants — the official US government grant portal.",
    features: [
      "No repayment required",
      "Thousands of programs",
      "Federal funding opportunities",
    ],
    ctaText: "Search Grants",
    url: "https://www.grants.gov/",
    sourceAuthority: "Grants.gov",
    active: "true",
  },
  {
    name: "Hello Alice Small Business Grants",
    category: "grants",
    iconType: "dollar",
    description:
      "Curated grants and resources for diverse small business owners.",
    features: [
      "Regularly updated grant listings",
      "Free business resource tools",
      "Focus on underrepresented founders",
    ],
    ctaText: "Explore Grants",
    url: "https://helloalice.com/grants/",
    sourceAuthority: "Hello Alice",
    active: "true",
  },
  {
    name: "SCORE Free Mentorship",
    category: "grants",
    iconType: "dollar",
    description:
      "Free SBA-backed mentorship and small business workshops nationwide.",
    features: [
      "Free one-on-one mentoring",
      "Workshops and webinars",
      "10,000+ volunteer mentors",
    ],
    ctaText: "Find a Mentor",
    url: "https://www.score.org/",
    sourceAuthority: "SCORE",
    active: "true",
  },
  {
    name: "SBA SBIR/STTR Grants",
    category: "grants",
    iconType: "dollar",
    description:
      "Federal R&D grants up to $275K for innovative small tech businesses.",
    features: [
      "Non-dilutive funding",
      "Phase I up to $275K",
      "No repayment required",
    ],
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
    features: [
      "$10,000 monthly award",
      "$25,000 annual grand prize",
      "Simple application process",
    ],
    ctaText: "Apply Now",
    url: "https://ambergrantsforwomen.com/",
    sourceAuthority: "WomensNet",
    active: "true",
  },
  {
    name: "FedEx Small Business Grant",
    category: "grants",
    iconType: "dollar",
    description:
      "Annual grant contest awarding up to $50,000 to small businesses.",
    features: [
      "Grand prize of $50,000",
      "Additional prizes available",
      "Nationwide competition",
    ],
    ctaText: "Learn More",
    url: "https://www.fedex.com/en-us/small-business/grant-contest.html",
    sourceAuthority: "FedEx",
    active: "true",
  },
  {
    name: "IFundWomen Grants",
    category: "grants",
    iconType: "dollar",
    description: "Grants, coaching, and crowdfunding for women entrepreneurs.",
    features: [
      "Universal grant database",
      "Business coaching included",
      "Crowdfunding platform",
    ],
    ctaText: "Explore Grants",
    url: "https://ifundwomen.com/grants",
    sourceAuthority: "IFundWomen",
    active: "true",
  },
  {
    name: "NASE Growth Grants",
    category: "grants",
    iconType: "dollar",
    description:
      "Up to $4,000 quarterly grants for self-employed and micro-businesses.",
    features: [
      "Up to $4,000 per grant",
      "For self-employed individuals",
      "Quarterly awards",
    ],
    ctaText: "Apply Now",
    url: "https://www.nase.org/become-a-member/grants",
    sourceAuthority: "NASE",
    active: "true",
  },
  {
    name: "Comcast RISE Grant",
    category: "grants",
    iconType: "dollar",
    description:
      "Grants and marketing resources for small businesses owned by minorities.",
    features: [
      "Cash grants available",
      "TV & digital marketing support",
      "Technology makeovers",
    ],
    ctaText: "Apply Now",
    url: "https://www.comcastrise.com/",
    sourceAuthority: "Comcast",
    active: "true",
  },
  {
    name: "Minority Business Development Agency",
    category: "grants",
    iconType: "dollar",
    description:
      "Federal agency connecting minority entrepreneurs to grants and capital.",
    features: [
      "Federal grant access",
      "Business center network",
      "Procurement contracting support",
    ],
    ctaText: "Find Resources",
    url: "https://www.mbda.gov/",
    sourceAuthority: "MBDA",
    active: "true",
  },
  {
    name: "Cartier Women's Initiative",
    category: "grants",
    iconType: "dollar",
    description:
      "Global grant program for women-led impact businesses — up to $100K.",
    features: [
      "Up to $100,000 in funding",
      "Global mentorship network",
      "Open to women worldwide",
    ],
    ctaText: "Apply Now",
    url: "https://www.cartierwomensinitiative.com/",
    sourceAuthority: "Cartier",
    active: "true",
  },
  {
    name: "SBA Community Advantage Loans",
    category: "grants",
    iconType: "dollar",
    description:
      "Mission-lender SBA loans for underserved communities up to $350K.",
    features: [
      "Up to $350K per loan",
      "For underserved markets",
      "Below-market interest rates",
    ],
    ctaText: "Learn More",
    url: "https://www.sba.gov/funding-programs/loans/community-advantage-loans",
    sourceAuthority: "SBA",
    active: "true",
  },

  // ── Fintech (10) ─────────────────────────────────────────────────────────────
  {
    name: "Nav Business Financing",
    category: "fintech",
    iconType: "dollar",
    description:
      "Compare and match business loan offers based on your real credit profile.",
    features: [
      "Free business credit monitoring",
      "Personalized loan matches",
      "Multiple lender options",
    ],
    ctaText: "Get Matched",
    url: "https://www.nav.com/",
    sourceAuthority: "Nav",
    active: "true",
  },
  {
    name: "Stripe Capital",
    category: "fintech",
    iconType: "dollar",
    description:
      "Revenue-based financing for Stripe users — automatic offers, no application.",
    features: [
      "No application needed",
      "Repay as a % of daily sales",
      "No compounding interest",
    ],
    ctaText: "Learn More",
    url: "https://stripe.com/capital",
    sourceAuthority: "Stripe",
    active: "true",
  },
  {
    name: "Square Loans",
    category: "fintech",
    iconType: "dollar",
    description:
      "Business loans for Square sellers based on real sales history.",
    features: [
      "Automatic daily repayment from sales",
      "One fixed fee, no interest",
      "Offers based on live data",
    ],
    ctaText: "Learn More",
    url: "https://squareup.com/us/en/banking/loans",
    sourceAuthority: "Square",
    active: "true",
  },
  {
    name: "PayPal Working Capital",
    category: "fintech",
    iconType: "dollar",
    description:
      "Business loans for PayPal sellers — repay automatically from sales.",
    features: [
      "One fixed fee, no interest",
      "No credit check required",
      "Repay from PayPal sales",
    ],
    ctaText: "Learn More",
    url: "https://www.paypal.com/us/webapps/mpp/paypal-business-loan",
    sourceAuthority: "PayPal",
    active: "true",
  },
  {
    name: "Shopify Capital",
    category: "fintech",
    iconType: "dollar",
    description:
      "Funding for Shopify merchants based on your store's performance.",
    features: [
      "Merchant cash advances & loans",
      "Repay through future sales",
      "No credit check required",
    ],
    ctaText: "Learn More",
    url: "https://www.shopify.com/capital",
    sourceAuthority: "Shopify",
    active: "true",
  },
  {
    name: "Intuit QuickBooks Capital",
    category: "fintech",
    iconType: "dollar",
    description:
      "Business financing for QuickBooks users based on your bookkeeping data.",
    features: [
      "No new paperwork — uses your QB data",
      "Term loans up to $150K",
      "Same-day funding possible",
    ],
    ctaText: "Learn More",
    url: "https://quickbooks.intuit.com/capital/",
    sourceAuthority: "Intuit",
    active: "true",
  },
  {
    name: "Amazon Lending",
    category: "fintech",
    iconType: "dollar",
    description:
      "Invitation-only term loans for Amazon sellers to grow inventory.",
    features: [
      "For Amazon marketplace sellers",
      "Fixed interest, no prepayment fee",
      "Upfront capital for inventory",
    ],
    ctaText: "Learn More",
    url: "https://sell.amazon.com/services/amazon-lending",
    sourceAuthority: "Amazon",
    active: "true",
  },
  {
    name: "Lendio Marketplace",
    category: "fintech",
    iconType: "dollar",
    description:
      "Marketplace matching your business with 75+ lenders for the best terms.",
    features: [
      "Compare multiple lender offers",
      "SBA, term, & line of credit options",
      "Free to apply",
    ],
    ctaText: "Find a Loan",
    url: "https://www.lendio.com/",
    sourceAuthority: "Lendio",
    active: "true",
  },
  {
    name: "Biz2Credit",
    category: "fintech",
    iconType: "dollar",
    description:
      "Online marketplace for term loans, SBA loans, and merchant cash advances.",
    features: [
      "Multiple loan products",
      "Fast pre-qualification",
      "$25K–$2M available",
    ],
    ctaText: "Apply Now",
    url: "https://www.biz2credit.com/",
    sourceAuthority: "Biz2Credit",
    active: "true",
  },
  {
    name: "Fundera by NerdWallet",
    category: "fintech",
    iconType: "dollar",
    description:
      "Small business loan marketplace with expert guidance and rate comparisons.",
    features: [
      "Personalized loan recommendations",
      "Expert advisor support",
      "No impact to credit to check rates",
    ],
    ctaText: "Compare Loans",
    url: "https://www.fundera.com/",
    sourceAuthority: "Fundera",
    active: "true",
  },

  // ── Alternative Funding (10) ─────────────────────────────────────────────────
  {
    name: "WeFunder",
    category: "alternative",
    iconType: "dollar",
    description:
      "Raise investment from your community — up to $5M per year under Reg CF.",
    features: [
      "Raise up to $5M per year",
      "Open to non-accredited investors",
      "Keep full control of company",
    ],
    ctaText: "Start Raising",
    url: "https://wefunder.com/",
    sourceAuthority: "WeFunder",
    active: "true",
  },
  {
    name: "Republic",
    category: "alternative",
    iconType: "dollar",
    description:
      "Equity crowdfunding for startups and real estate with Reg CF & Reg A+.",
    features: [
      "Invest as little as $50",
      "SEC-regulated offerings",
      "Community-driven fundraising",
    ],
    ctaText: "Start Raising",
    url: "https://republic.com/",
    sourceAuthority: "Republic",
    active: "true",
  },
  {
    name: "StartEngine",
    category: "alternative",
    iconType: "dollar",
    description:
      "Equity crowdfunding to raise capital from everyday investors.",
    features: [
      "Raise from anyone, not just VCs",
      "Reg CF and Reg A+ offerings",
      "Secondary trading market",
    ],
    ctaText: "Start Raising",
    url: "https://www.startengine.com/",
    sourceAuthority: "StartEngine",
    active: "true",
  },
  {
    name: "Kickstarter",
    category: "alternative",
    iconType: "dollar",
    description:
      "Rewards-based crowdfunding for creative and product businesses worldwide.",
    features: [
      "All-or-nothing funding model",
      "Global backer community",
      "No equity given up",
    ],
    ctaText: "Start a Project",
    url: "https://www.kickstarter.com/",
    sourceAuthority: "Kickstarter",
    active: "true",
  },
  {
    name: "Indiegogo",
    category: "alternative",
    iconType: "dollar",
    description:
      "Flexible crowdfunding for entrepreneurs and innovators in 200+ countries.",
    features: [
      "Flexible or fixed funding",
      "InDemand for ongoing sales",
      "Global reach in 200+ countries",
    ],
    ctaText: "Start Campaign",
    url: "https://www.indiegogo.com/",
    sourceAuthority: "Indiegogo",
    active: "true",
  },
  {
    name: "Honeycomb Credit",
    category: "alternative",
    iconType: "dollar",
    description:
      "Community-funded small business loans — your customers invest in you.",
    features: [
      "Raise $50K to $500K",
      "Your community lends to you",
      "Fixed interest rate",
    ],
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
    features: [
      "Community-backed funding",
      "Revenue-sharing repayment",
      "Built for Main Street businesses",
    ],
    ctaText: "Start Raising",
    url: "https://mainvest.com/",
    sourceAuthority: "Mainvest",
    active: "true",
  },
  {
    name: "AngelList Raise",
    category: "alternative",
    iconType: "dollar",
    description:
      "Raise a priced round or SAFE from angel investors on AngelList.",
    features: [
      "Built-in accredited investor network",
      "Automated cap table management",
      "SPV & rolling fund options",
    ],
    ctaText: "Start Raising",
    url: "https://www.angellist.com/raise",
    sourceAuthority: "AngelList",
    active: "true",
  },
  {
    name: "Lighter Capital",
    category: "alternative",
    iconType: "dollar",
    description:
      "Revenue-based financing for tech companies — up to $4M, no equity.",
    features: [
      "Up to $4M non-dilutive funding",
      "No board seats or equity",
      "Flexible repayment from revenue",
    ],
    ctaText: "Apply Now",
    url: "https://www.lightercapital.com/",
    sourceAuthority: "Lighter Capital",
    active: "true",
  },
  {
    name: "Clearco Revenue-Based Financing",
    category: "alternative",
    iconType: "dollar",
    description: "Non-dilutive capital for e-commerce and SaaS businesses.",
    features: [
      "No equity or personal guarantee",
      "Fund marketing and inventory",
      "Repay as a % of revenue",
    ],
    ctaText: "Get Funded",
    url: "https://clear.co/",
    sourceAuthority: "Clearco",
    active: "true",
  },

  // ── Minority-Owned Banks (12) ────────────────────────────────────────────────
  {
    name: "OneUnited Bank",
    category: "minority",
    iconType: "landmark",
    description:
      "Largest Black-owned bank in the US with nationwide digital banking.",
    features: [
      "FDIC insured",
      "Community-focused lending",
      "Digital banking platform",
    ],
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
    features: [
      "CDFI certified",
      "Small business loans",
      "Community investment focus",
    ],
    ctaText: "Open Account",
    url: "https://www.carverbank.com/",
    sourceAuthority: "Carver Federal Savings Bank",
    active: "true",
  },
  {
    name: "Liberty Bank & Trust",
    category: "minority",
    iconType: "landmark",
    description:
      "Largest Black-owned bank in the South with full business services.",
    features: [
      "Business loans & lines of credit",
      "Commercial real estate lending",
      "Treasury management",
    ],
    ctaText: "Open Account",
    url: "https://www.libertybank.net/",
    sourceAuthority: "Liberty Bank & Trust",
    active: "true",
  },
  {
    name: "City First Bank",
    category: "minority",
    iconType: "landmark",
    description:
      "Largest Black-led CDFI bank in the US, mission-driven lending.",
    features: [
      "CDFI certified",
      "Impact-focused business loans",
      "Affordable housing finance",
    ],
    ctaText: "Open Account",
    url: "https://www.cityfirstbank.com/",
    sourceAuthority: "City First Bank",
    active: "true",
  },
  {
    name: "M&F Bank (Mechanics & Farmers)",
    category: "minority",
    iconType: "landmark",
    description:
      "One of the oldest Black-owned banks in America, founded in 1907.",
    features: [
      "Business checking accounts",
      "SBA lending partner",
      "Community development focus",
    ],
    ctaText: "Open Account",
    url: "https://www.mfrbank.com/",
    sourceAuthority: "M&F Bank",
    active: "true",
  },
  {
    name: "Hope Credit Union",
    category: "minority",
    iconType: "landmark",
    description:
      "Black-led CDFI credit union serving the Deep South with business services.",
    features: [
      "Business loans & accounts",
      "CDFI certified",
      "Financial coaching programs",
    ],
    ctaText: "Join Now",
    url: "https://hopecu.org/",
    sourceAuthority: "Hope Credit Union",
    active: "true",
  },
  {
    name: "East West Bank",
    category: "minority",
    iconType: "landmark",
    description:
      "Largest independent minority-owned bank focused on US-Asia commerce.",
    features: [
      "Cross-border banking",
      "Business loans & lines of credit",
      "Trade finance",
    ],
    ctaText: "Open Account",
    url: "https://www.eastwestbank.com/",
    sourceAuthority: "East West Bank",
    active: "true",
  },
  {
    name: "Cathay Bank",
    category: "minority",
    iconType: "landmark",
    description:
      "Asian American-focused bank with full business banking in 9 states.",
    features: [
      "Business checking & savings",
      "SBA preferred lender",
      "International banking services",
    ],
    ctaText: "Open Account",
    url: "https://www.cathaybank.com/",
    sourceAuthority: "Cathay Bank",
    active: "true",
  },
  {
    name: "International Bank of Commerce",
    category: "minority",
    iconType: "landmark",
    description:
      "Hispanic-owned bank, one of the largest on the US-Mexico border.",
    features: [
      "Business checking & savings",
      "Commercial loans",
      "International wire transfers",
    ],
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
    features: [
      "CDFI certified",
      "Tribal enterprise lending",
      "Small business loans",
    ],
    ctaText: "Open Account",
    url: "https://www.nabna.com/",
    sourceAuthority: "Native American Bank",
    active: "true",
  },
  {
    name: "Ponce Bank",
    category: "minority",
    iconType: "landmark",
    description:
      "Minority-led CDFI bank serving diverse communities in the Bronx and beyond.",
    features: [
      "CDFI & MDI certified",
      "Small business loans",
      "Affordable mortgage programs",
    ],
    ctaText: "Open Account",
    url: "https://www.poncebank.com/",
    sourceAuthority: "Ponce Bank",
    active: "true",
  },
  {
    name: "National Bankers Association",
    category: "minority",
    iconType: "landmark",
    description:
      "Find a minority-owned bank near you — directory of 150+ institutions.",
    features: [
      "Directory of minority banks",
      "Advocacy for diverse banking",
      "Financial inclusion resources",
    ],
    ctaText: "Find a Bank",
    url: "https://www.nationalbankers.org/",
    sourceAuthority: "National Bankers Association",
    active: "true",
  },

  // ── International Banks (12) ─────────────────────────────────────────────────
  {
    name: "HSBC Business Banking",
    category: "international",
    iconType: "landmark",
    description:
      "Global bank with business accounts in 60+ countries for cross-border trade.",
    features: [
      "Global business accounts",
      "International payments in 130+ currencies",
      "Trade finance solutions",
    ],
    ctaText: "Open Account",
    url: "https://www.hsbc.com/business",
    sourceAuthority: "HSBC",
    active: "true",
  },
  {
    name: "Barclays Business Banking",
    category: "international",
    iconType: "landmark",
    description:
      "UK-based global bank with comprehensive international business banking.",
    features: [
      "International payments",
      "Multi-currency accounts",
      "Trade & working capital solutions",
    ],
    ctaText: "Open Account",
    url: "https://www.barclays.co.uk/business-banking/",
    sourceAuthority: "Barclays",
    active: "true",
  },
  {
    name: "Deutsche Bank Business",
    category: "international",
    iconType: "landmark",
    description:
      "German global bank with corporate and commercial banking worldwide.",
    features: [
      "Global transaction banking",
      "Trade finance",
      "FX & risk management",
    ],
    ctaText: "Learn More",
    url: "https://www.db.com/what-we-do/focus-topics/small-and-medium-enterprises",
    sourceAuthority: "Deutsche Bank",
    active: "true",
  },
  {
    name: "Standard Chartered Business",
    category: "international",
    iconType: "landmark",
    description: "Specializes in Asia, Africa & Middle East business banking.",
    features: [
      "Emerging market expertise",
      "Trade finance",
      "Cross-border payments",
    ],
    ctaText: "Learn More",
    url: "https://www.sc.com/en/banking/business-banking/",
    sourceAuthority: "Standard Chartered",
    active: "true",
  },
  {
    name: "BNP Paribas Business",
    category: "international",
    iconType: "landmark",
    description:
      "Europe's largest bank with global corporate and commercial banking.",
    features: [
      "Global trade solutions",
      "Cash management",
      "Sustainable finance options",
    ],
    ctaText: "Learn More",
    url: "https://group.bnpparibas/en/",
    sourceAuthority: "BNP Paribas",
    active: "true",
  },
  {
    name: "Santander Business Banking",
    category: "international",
    iconType: "landmark",
    description:
      "Spanish global bank with strong US, UK, and Latin American presence.",
    features: [
      "Multi-country business accounts",
      "International trade support",
      "FX services",
    ],
    ctaText: "Open Account",
    url: "https://www.santander.com/en/businesses",
    sourceAuthority: "Santander",
    active: "true",
  },
  {
    name: "Wise Business",
    category: "international",
    iconType: "landmark",
    description:
      "Hold and convert 40+ currencies at the real mid-market exchange rate.",
    features: [
      "Multi-currency accounts",
      "Low-cost international transfers",
      "Local account details in 10+ countries",
    ],
    ctaText: "Open Account",
    url: "https://wise.com/business/",
    sourceAuthority: "Wise",
    active: "true",
  },
  {
    name: "Payoneer Business",
    category: "international",
    iconType: "landmark",
    description:
      "Global payment platform for freelancers and businesses in 190+ countries.",
    features: [
      "Receive payments in multiple currencies",
      "Global payout network",
      "Mass payout capabilities",
    ],
    ctaText: "Sign Up",
    url: "https://www.payoneer.com/",
    sourceAuthority: "Payoneer",
    active: "true",
  },
  {
    name: "Revolut Business",
    category: "international",
    iconType: "landmark",
    description:
      "Digital-first business banking with multi-currency support in 30+ currencies.",
    features: [
      "Multi-currency accounts",
      "No hidden FX fees on weekdays",
      "Team expense cards",
    ],
    ctaText: "Open Account",
    url: "https://www.revolut.com/business/",
    sourceAuthority: "Revolut",
    active: "true",
  },
  {
    name: "Airwallex",
    category: "international",
    iconType: "landmark",
    description:
      "Global payment infrastructure with multi-currency accounts in 60+ currencies.",
    features: [
      "Multi-currency accounts",
      "Low FX conversion rates",
      "API-driven cross-border payments",
    ],
    ctaText: "Open Account",
    url: "https://www.airwallex.com/",
    sourceAuthority: "Airwallex",
    active: "true",
  },
  {
    name: "DBS Bank Business",
    category: "international",
    iconType: "landmark",
    description:
      "Southeast Asia's largest bank, named world's best digital bank.",
    features: [
      "Digital business accounts",
      "Trade finance",
      "Asia-focused trade corridors",
    ],
    ctaText: "Learn More",
    url: "https://www.dbs.com/sme/default.page",
    sourceAuthority: "DBS Bank",
    active: "true",
  },
  {
    name: "Emirates NBD Business",
    category: "international",
    iconType: "landmark",
    description:
      "Leading Middle Eastern bank providing SME and international trade finance.",
    features: [
      "SME business accounts",
      "Islamic banking options available",
      "Trade finance solutions",
    ],
    ctaText: "Learn More",
    url: "https://www.emiratesnbd.com/en/business-banking",
    sourceAuthority: "Emirates NBD",
    active: "true",
  },

  // ── International Alternative Funding (11) ───────────────────────────────────
  {
    name: "Seedrs",
    category: "intl-alternative",
    iconType: "dollar",
    description: "Europe's leading equity crowdfunding platform for startups.",
    features: [
      "Equity crowdfunding",
      "Secondary market for shares",
      "FCA regulated (UK/EU)",
    ],
    ctaText: "Raise Capital",
    url: "https://www.seedrs.com/",
    sourceAuthority: "Seedrs",
    active: "true",
  },
  {
    name: "Crowdcube",
    category: "intl-alternative",
    iconType: "dollar",
    description:
      "UK-based equity crowdfunding with £1B+ invested in 1,300+ businesses.",
    features: [
      "Equity & bond offerings",
      "Large global investor community",
      "FCA regulated",
    ],
    ctaText: "Raise Funding",
    url: "https://www.crowdcube.com/",
    sourceAuthority: "Crowdcube",
    active: "true",
  },
  {
    name: "OurCrowd",
    category: "intl-alternative",
    iconType: "dollar",
    description:
      "Israel-based global venture investing platform with $2B+ deployed.",
    features: [
      "Venture capital access",
      "Due-diligence screened deals",
      "Portfolio diversification",
    ],
    ctaText: "Apply for Funding",
    url: "https://www.ourcrowd.com/",
    sourceAuthority: "OurCrowd",
    active: "true",
  },
  {
    name: "Pipe",
    category: "intl-alternative",
    iconType: "dollar",
    description:
      "Turn annual recurring revenue into upfront capital without giving up equity.",
    features: [
      "Non-dilutive funding",
      "Revenue-based advances",
      "Instant access to capital",
    ],
    ctaText: "Get Started",
    url: "https://pipe.com/",
    sourceAuthority: "Pipe",
    active: "true",
  },
  {
    name: "Capchase",
    category: "intl-alternative",
    iconType: "dollar",
    description:
      "Non-dilutive financing for SaaS companies based on annual recurring revenue.",
    features: [
      "Draw down annual contracts upfront",
      "No warrants or equity",
      "Fast approval process",
    ],
    ctaText: "Apply Now",
    url: "https://www.capchase.com/",
    sourceAuthority: "Capchase",
    active: "true",
  },
  {
    name: "Funding Circle",
    category: "intl-alternative",
    iconType: "dollar",
    description:
      "Global SME lending platform with $15B+ lent across US, UK, and Europe.",
    features: [
      "Term loans up to $500K",
      "Competitive rates",
      "Fast online application",
    ],
    ctaText: "Check Your Rate",
    url: "https://www.fundingcircle.com/",
    sourceAuthority: "Funding Circle",
    active: "true",
  },
  {
    name: "iwoca",
    category: "intl-alternative",
    iconType: "dollar",
    description:
      "Flexible business credit lines for UK and European small businesses.",
    features: [
      "Credit lines up to £500K",
      "5-minute application",
      "Draw down what you need",
    ],
    ctaText: "Apply Now",
    url: "https://www.iwoca.co.uk/",
    sourceAuthority: "iwoca",
    active: "true",
  },
  {
    name: "Beehive",
    category: "intl-alternative",
    iconType: "dollar",
    description:
      "First regulated P2P lending platform in the UAE and Middle East.",
    features: [
      "Shariah-compliant options",
      "SME financing in MENA region",
      "DFSA regulated",
    ],
    ctaText: "Apply for Funding",
    url: "https://www.beehive.ae/",
    sourceAuthority: "Beehive",
    active: "true",
  },
  {
    name: "M-Pesa Business",
    category: "intl-alternative",
    iconType: "dollar",
    description:
      "Africa's leading mobile money platform enabling business lending and payments.",
    features: [
      "Mobile-first business payments",
      "Micro-lending via mobile",
      "50M+ users across Africa",
    ],
    ctaText: "Learn More",
    url: "https://www.safaricom.co.ke/m-pesa",
    sourceAuthority: "Safaricom M-Pesa",
    active: "true",
  },
  {
    name: "Grab Financial",
    category: "intl-alternative",
    iconType: "dollar",
    description: "Digital lending and payments for SMEs across Southeast Asia.",
    features: [
      "Working capital loans",
      "Digital payments ecosystem",
      "Integrated with Grab platform",
    ],
    ctaText: "Learn More",
    url: "https://www.grab.com/sg/business/",
    sourceAuthority: "Grab Financial",
    active: "true",
  },
  {
    name: "WorldFirst Business",
    category: "intl-alternative",
    iconType: "dollar",
    description:
      "International payment specialist for e-commerce and marketplace sellers.",
    features: [
      "Collect in 100+ marketplaces",
      "Hold 15+ currencies",
      "Low-cost FX transfers",
    ],
    ctaText: "Sign Up",
    url: "https://www.worldfirst.com/",
    sourceAuthority: "WorldFirst",
    active: "true",
  },
];

export async function seedFundingOptions(): Promise<void> {
  try {
    const existing = await db
      .select({ name: fundingOptions.name, category: fundingOptions.category })
      .from(fundingOptions);

    const existingMap = new Map(existing.map((e) => [e.name.toLowerCase(), e]));

    const toInsert = ALL_FUNDING_OPTIONS.filter(
      (o) => !existingMap.has(o.name.toLowerCase()),
    );
    const toUpdate = ALL_FUNDING_OPTIONS.filter((o) => {
      const ex = existingMap.get(o.name.toLowerCase());
      return ex && ex.category !== o.category;
    });

    if (toInsert.length > 0) {
      await db.insert(fundingOptions).values(toInsert).onConflictDoNothing();
    }

    for (const option of toUpdate) {
      await db
        .update(fundingOptions)
        .set({
          category: option.category,
          active: "true",
          updatedAt: sql`CURRENT_TIMESTAMP`,
        })
        .where(eq(fundingOptions.name, option.name));
    }

    const total = ALL_FUNDING_OPTIONS.length;
    console.log(
      `Funding options: ${toInsert.length} inserted, ${toUpdate.length} updated — ${total} total curated options`,
    );
  } catch (err) {
    console.error("Error seeding funding options:", err);
    throw err;
  }
}
