import type { Express, Request, Response } from "express";
import { db } from "../db";
import { partners, partnerClicks, auditLogs } from "@shared/schema";
import { eq, and, sql } from "drizzle-orm";
import { PAGINATION_CONFIG } from "../config/constants";
import { structuredLog } from "../index";

async function upsertMissingPartners() {
  const expectedPartners: { name: string; data: typeof partners.$inferInsert }[] = [
    {
      name: "Alliance Virtual Offices",
      data: {
        name: "Alliance Virtual Offices",
        category: "Virtual Offices",
        description: "Professional business addresses in 1,400+ locations worldwide. Get a prestigious address, mail handling, and optional meeting rooms without renting office space.",
        affiliateUrl: "https://alliancevirtualoffices.referralrock.com/l/JIMMYLAMPK66/",
        regularUrl: "https://www.alliancevirtualoffices.com",
        commissionType: "referral",
        recommended: true,
        recommendedReason: "Most popular virtual office provider with 1,400+ locations, starting at $49/month — ideal for new LLCs that need a professional address.",
        wizardSteps: [4],
        features: ["Professional business address", "Mail handling & forwarding", "1,400+ locations nationwide", "Optional meeting rooms"],
        active: true,
      },
    },
    {
      name: "Lili",
      data: {
        name: "Lili",
        category: "Banking",
        description: "Business banking built for small business owners with automatic tax savings, expense tracking, and invoicing — all in one app.",
        affiliateUrl: "https://prod.lili.co/welcome",
        regularUrl: "https://www.lili.co",
        commissionType: "referral",
        recommended: false,
        wizardSteps: [10],
        features: ["No monthly fees", "Automatic tax savings bucket", "Built-in invoicing", "Expense tracking"],
        active: true,
      },
    },
    {
      name: "Dun & Bradstreet",
      data: {
        name: "Dun & Bradstreet",
        category: "Business Credit",
        description: "Get your free D-U-N-S Number — the universal standard for identifying and verifying businesses. Essential for building business credit, applying for contracts, and establishing credibility.",
        affiliateUrl: "https://www.dnb.com/en-us/smb/duns/get-a-duns.html",
        regularUrl: "https://www.dnb.com/en-us/smb/duns/get-a-duns.html",
        commissionType: "none",
        recommended: true,
        recommendedReason: "A D-U-N-S Number is free and essential — it's the first step to building business credit and is required for many government contracts.",
        wizardSteps: [],
        features: ["Free D-U-N-S Number", "Business credit profile", "Required for government contracts", "Establishes business credibility"],
        active: true,
      },
    },
    {
      name: "Mercury",
      data: {
        name: "Mercury",
        category: "Banking",
        description: "Modern banking built for startups. No monthly fees, FDIC insured, free wires.",
        affiliateUrl: "https://mercury.com",
        regularUrl: "https://mercury.com",
        commissionType: "referral",
        recommended: true,
        recommendedReason: "Best online business bank for startups with no fees, fast account opening, and excellent integrations.",
        wizardSteps: [10],
        features: ["No monthly fees or minimums", "FDIC insured up to $5M", "Free domestic wires", "API and integrations"],
        active: true,
      },
    },
    {
      name: "Relay",
      data: {
        name: "Relay",
        category: "Banking",
        description: "Free business banking with up to 20 checking accounts and profit-first budgeting.",
        affiliateUrl: "https://www.relayfi.com",
        regularUrl: "https://www.relayfi.com",
        commissionType: "referral",
        recommended: true,
        recommendedReason: "Great for profit-first budgeting with multiple free checking accounts and no hidden fees.",
        wizardSteps: [10],
        features: ["No monthly fees", "Up to 20 checking accounts", "Profit-first budgeting", "Automatic savings rules"],
        active: true,
      },
    },
    {
      name: "Bluevine",
      data: {
        name: "Bluevine",
        category: "Banking",
        description: "High-yield business checking with 2.0% APY and no monthly fees.",
        affiliateUrl: "https://www.bluevine.com",
        regularUrl: "https://www.bluevine.com",
        commissionType: "referral",
        recommended: false,
        wizardSteps: [10],
        features: ["2.0% APY on balances up to $250K", "No monthly fees", "No minimum balance", "Free standard checkbooks"],
        active: true,
      },
    },
  ];

  for (const entry of expectedPartners) {
    const [existing] = await db.select({ id: partners.id, wizardSteps: partners.wizardSteps })
      .from(partners)
      .where(eq(partners.name, entry.name))
      .limit(1);
    if (!existing) {
      await db.insert(partners).values(entry.data);
      structuredLog({ level: "info", source: "partners", message: `Upserted missing partner: ${entry.name}` });
    } else if (entry.data.wizardSteps && JSON.stringify(existing.wizardSteps) !== JSON.stringify(entry.data.wizardSteps)) {
      await db.update(partners).set({ wizardSteps: entry.data.wizardSteps }).where(eq(partners.name, entry.name));
      structuredLog({ level: "info", source: "partners", message: `Updated wizardSteps for partner: ${entry.name}` });
    }
  }
}

async function seedPartners() {
  const existing = await db.select({ id: partners.id }).from(partners).limit(1);
  if (existing.length > 0) {
    await upsertMissingPartners();
    return;
  }

  const partnerData = [
    {
      name: "Northwest Registered Agent",
      category: "Registered Agent",
      description: "Professional registered agent service in all 50 states. Includes a free year of registered agent service with LLC formation.",
      affiliateUrl: "https://www.northwestregisteredagent.com",
      regularUrl: "https://www.northwestregisteredagent.com",
      commissionType: "referral",
      recommended: true,
      recommendedReason: "Consistently top-rated for privacy, included free year with formation, and excellent customer support.",
      wizardSteps: [4],
      features: ["Free registered agent for 1 year with formation", "Privacy protection included", "Same-day document scanning", "All 50 states available"],
      active: true,
    },
    {
      name: "Bizee (formerly Incfile)",
      category: "Registered Agent",
      description: "Affordable business formation and registered agent services. Free basic LLC formation (pay only state fees).",
      affiliateUrl: "https://www.bizee.com",
      regularUrl: "https://www.bizee.com",
      commissionType: "referral",
      recommended: false,
      wizardSteps: [4],
      features: ["Free basic LLC formation", "Registered agent from $119/year", "Operating agreement included", "EIN filing assistance"],
      active: true,
    },
    {
      name: "Mercury",
      category: "Banking",
      description: "Modern business banking built for startups and e-commerce. No monthly fees, no minimum balances.",
      affiliateUrl: "https://mercury.com",
      regularUrl: "https://mercury.com",
      commissionType: "referral",
      recommended: true,
      recommendedReason: "Best online business bank for startups with no fees, fast account opening, and excellent integrations.",
      wizardSteps: [10],
      features: ["No monthly fees or minimums", "FDIC insured up to $5M", "Free domestic wires", "API and integrations"],
      active: true,
    },
    {
      name: "Relay",
      category: "Banking",
      description: "No-fee business banking with smart budgeting tools. Create up to 20 checking accounts for free.",
      affiliateUrl: "https://relayfi.com",
      regularUrl: "https://relayfi.com",
      commissionType: "referral",
      recommended: true,
      recommendedReason: "Great for profit-first budgeting with multiple free checking accounts and no hidden fees.",
      wizardSteps: [10],
      features: ["No monthly fees", "Up to 20 checking accounts", "Profit-first budgeting", "Automatic savings rules"],
      active: true,
    },
    {
      name: "Bluevine",
      category: "Banking",
      description: "Business checking that earns interest. High-yield business checking account with no monthly fees.",
      affiliateUrl: "https://www.bluevine.com",
      regularUrl: "https://www.bluevine.com",
      commissionType: "referral",
      recommended: false,
      wizardSteps: [10],
      features: ["2.0% APY on balances up to $250K", "No monthly fees", "No minimum balance", "Free standard checkbooks"],
      active: true,
    },
    {
      name: "Ramp",
      category: "Business Credit",
      description: "Corporate cards with built-in spend management. Save an average of 5% on expenses with automated controls.",
      affiliateUrl: "https://ramp.com",
      regularUrl: "https://ramp.com",
      commissionType: "referral",
      recommended: true,
      recommendedReason: "Best corporate card for new businesses with unlimited 1.5% cashback and automated expense management.",
      wizardSteps: [],
      features: ["Unlimited 1.5% cashback", "Automated expense management", "No personal guarantee needed", "Real-time spend controls"],
      active: true,
    },
    {
      name: "Brex",
      category: "Business Credit",
      description: "All-in-one financial stack for growing businesses. Corporate cards, expense management, and bill pay.",
      affiliateUrl: "https://www.brex.com",
      regularUrl: "https://www.brex.com",
      commissionType: "referral",
      recommended: false,
      wizardSteps: [],
      features: ["No personal guarantee", "Integrated expense management", "Global card support", "Automated receipt matching"],
      active: true,
    },
    {
      name: "Next Insurance",
      category: "Insurance",
      description: "Affordable business insurance tailored for small businesses. Get a quote in minutes, coverage in seconds.",
      affiliateUrl: "https://www.nextinsurance.com",
      regularUrl: "https://www.nextinsurance.com",
      commissionType: "referral",
      recommended: true,
      recommendedReason: "Most affordable and easiest business insurance for new LLCs with instant certificates of insurance.",
      wizardSteps: [],
      features: ["General liability from $25/month", "Instant certificates of insurance", "Tailored by industry", "No brokers needed"],
      active: true,
    },
    {
      name: "Hiscox",
      category: "Insurance",
      description: "Small business insurance from a trusted provider. General liability, professional liability, and more.",
      affiliateUrl: "https://www.hiscox.com",
      regularUrl: "https://www.hiscox.com",
      commissionType: "referral",
      recommended: false,
      wizardSteps: [],
      features: ["Professional liability coverage", "General liability coverage", "A+ rated insurer", "Customizable policies"],
      active: true,
    },
    {
      name: "Wave",
      category: "Accounting",
      description: "Free accounting and invoicing software for small businesses. No subscription required for core features.",
      affiliateUrl: "https://www.waveapps.com",
      regularUrl: "https://www.waveapps.com",
      commissionType: "referral",
      recommended: true,
      recommendedReason: "Best free accounting solution for new businesses — no subscription needed for invoicing and accounting.",
      wizardSteps: [],
      features: ["Free invoicing", "Free accounting", "Receipt scanning", "Financial reporting"],
      active: true,
    },
    {
      name: "QuickBooks",
      category: "Accounting",
      description: "Industry-leading accounting software for small businesses. Comprehensive bookkeeping, invoicing, and tax prep.",
      affiliateUrl: "https://quickbooks.intuit.com",
      regularUrl: "https://quickbooks.intuit.com",
      commissionType: "referral",
      recommended: false,
      wizardSteps: [],
      features: ["Automated bookkeeping", "Tax deduction tracking", "Invoicing and payments", "Payroll add-on available"],
      active: true,
    },
    {
      name: "SBA Microloans",
      category: "Funding",
      description: "Small Business Administration microloan program. Loans up to $50,000 for startups and small businesses.",
      affiliateUrl: "https://www.sba.gov/funding-programs/loans/microloans",
      regularUrl: "https://www.sba.gov/funding-programs/loans/microloans",
      commissionType: "none",
      recommended: true,
      recommendedReason: "Government-backed microloans with favorable terms specifically designed for new businesses.",
      wizardSteps: [],
      features: ["Loans up to $50,000", "Lower interest rates", "Technical assistance included", "For startups and small businesses"],
      active: true,
    },
    {
      name: "Kiva",
      category: "Funding",
      description: "0% interest crowdfunded loans for entrepreneurs. Build credit and fund your business with community support.",
      affiliateUrl: "https://www.kiva.org/borrow",
      regularUrl: "https://www.kiva.org/borrow",
      commissionType: "none",
      recommended: false,
      wizardSteps: [],
      features: ["0% interest loans", "Up to $15,000", "No credit score minimum", "Community-funded"],
      active: true,
    },
    {
      name: "Lili",
      category: "Banking",
      description: "Business banking built for small business owners with automatic tax savings, expense tracking, and invoicing — all in one app.",
      affiliateUrl: "https://prod.lili.co/welcome",
      regularUrl: "https://www.lili.co",
      commissionType: "referral",
      recommended: false,
      wizardSteps: [10],
      features: ["No monthly fees", "Automatic tax savings bucket", "Built-in invoicing", "Expense tracking"],
      active: true,
    },
    {
      name: "Alliance Virtual Offices",
      category: "Virtual Offices",
      description: "Professional business addresses in 1,400+ locations worldwide. Get a prestigious address, mail handling, and optional meeting rooms without renting office space.",
      affiliateUrl: "https://alliancevirtualoffices.referralrock.com/l/JIMMYLAMPK66/",
      regularUrl: "https://www.alliancevirtualoffices.com",
      commissionType: "referral",
      recommended: true,
      recommendedReason: "Most popular virtual office provider with 1,400+ locations, starting at $49/month — ideal for new LLCs that need a professional address.",
      wizardSteps: [4],
      features: ["Professional business address", "Mail handling & forwarding", "1,400+ locations nationwide", "Optional meeting rooms"],
      active: true,
    },
    {
      name: "Dun & Bradstreet",
      category: "Business Credit",
      description: "Get your free D-U-N-S Number — the universal standard for identifying and verifying businesses. Essential for building business credit, applying for contracts, and establishing credibility.",
      affiliateUrl: "https://www.dnb.com/en-us/smb/duns/get-a-duns.html",
      regularUrl: "https://www.dnb.com/en-us/smb/duns/get-a-duns.html",
      commissionType: "none",
      recommended: true,
      recommendedReason: "A D-U-N-S Number is free and essential — it's the first step to building business credit and is required for many government contracts.",
      wizardSteps: [],
      features: ["Free D-U-N-S Number", "Business credit profile", "Required for government contracts", "Establishes business credibility"],
      active: true,
    },
  ];

  await db.insert(partners).values(partnerData);
  structuredLog({ level: "info", source: "partners", message: `Seeded ${partnerData.length} partner recommendations` });
}

export function registerPartnerRoutes(app: Express): void {
  seedPartners().catch(err =>
    structuredLog({ level: "error", source: "partners", message: "Error seeding partners", error: String(err) })
  );

  app.get("/api/partners", async (req: Request, res: Response) => {
    try {
      const category = req.query.category as string | undefined;
      const wizardStep = req.query.wizardStep ? parseInt(req.query.wizardStep as string) : undefined;
      const limit = Math.max(PAGINATION_CONFIG.MIN_LIMIT, Math.min(parseInt(req.query.limit as string) || 100, PAGINATION_CONFIG.MAX_LIMIT));
      const offset = Math.max(PAGINATION_CONFIG.MIN_OFFSET, parseInt(req.query.offset as string) || 0);

      let allPartners = await db.select().from(partners)
        .where(eq(partners.active, true))
        .orderBy(partners.category, partners.name)
        .limit(limit)
        .offset(offset);

      if (category) {
        allPartners = allPartners.filter(p => p.category === category);
      }
      if (wizardStep) {
        allPartners = allPartners.filter(p => p.wizardSteps && p.wizardSteps.includes(wizardStep));
      }

      const [countResult] = await db.select({ count: sql<number>`count(*)` })
        .from(partners)
        .where(eq(partners.active, true));

      res.json({ data: allPartners, total: Number(countResult.count) });
    } catch (error) {
      structuredLog({ level: "error", source: "partners", message: "Error fetching partners", error: String(error) });
      res.status(500).json({ error: "Failed to fetch partners" });
    }
  });

  app.get("/api/partners/:id/redirect", async (req: Request, res: Response) => {
    try {
      const partnerId = parseInt(req.params.id);
      if (isNaN(partnerId)) {
        return res.status(400).json({ error: "Invalid partner ID" });
      }

      const [partner] = await db.select().from(partners)
        .where(and(eq(partners.id, partnerId), eq(partners.active, true)))
        .limit(1);

      if (!partner) {
        return res.status(404).json({ error: "Partner not found" });
      }

      const referrer = (req.query.ref as string) || req.headers.referer || null;

      await db.insert(partnerClicks).values({
        partnerId: partner.id,
        referrerPage: referrer,
      });

      // Audit log for partner redirect clicks (L5)
      await db.insert(auditLogs).values({
        userId: null,
        action: "partner_redirect",
        resourceType: "partner",
        resourceId: String(partner.id),
        details: { partnerName: partner.name, category: partner.category, referrer },
        ipAddress: req.ip ?? null,
        userAgent: req.headers["user-agent"] ?? null,
      }).catch((e) => {
        structuredLog({ level: "warn", source: "partners", message: "Failed to write partner redirect audit log", error: String(e) });
      });

      res.redirect(302, partner.affiliateUrl);
    } catch (error) {
      structuredLog({ level: "error", source: "partners", message: "Error tracking partner click", error: String(error) });
      res.status(500).json({ error: "Failed to redirect" });
    }
  });
}
