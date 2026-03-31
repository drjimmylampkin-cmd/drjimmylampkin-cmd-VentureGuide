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
  ];

  for (const option of seedData) {
    await db.insert(fundingOptions).values(option);
  }

  console.log(`Seeded ${seedData.length} funding options`);
}
