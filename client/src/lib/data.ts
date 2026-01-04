export const US_STATES = [
  { name: "Alabama", abbr: "AL" },
  { name: "Alaska", abbr: "AK" },
  { name: "Arizona", abbr: "AZ" },
  { name: "Arkansas", abbr: "AR" },
  { name: "California", abbr: "CA" },
  { name: "Colorado", abbr: "CO" },
  { name: "Connecticut", abbr: "CT" },
  { name: "Delaware", abbr: "DE" },
  { name: "Florida", abbr: "FL" },
  { name: "Georgia", abbr: "GA" },
  { name: "Hawaii", abbr: "HI" },
  { name: "Idaho", abbr: "ID" },
  { name: "Illinois", abbr: "IL" },
  { name: "Indiana", abbr: "IN" },
  { name: "Iowa", abbr: "IA" },
  { name: "Kansas", abbr: "KS" },
  { name: "Kentucky", abbr: "KY" },
  { name: "Louisiana", abbr: "LA" },
  { name: "Maine", abbr: "ME" },
  { name: "Maryland", abbr: "MD" },
  { name: "Massachusetts", abbr: "MA" },
  { name: "Michigan", abbr: "MI" },
  { name: "Minnesota", abbr: "MN" },
  { name: "Mississippi", abbr: "MS" },
  { name: "Missouri", abbr: "MO" },
  { name: "Montana", abbr: "MT" },
  { name: "Nebraska", abbr: "NE" },
  { name: "Nevada", abbr: "NV" },
  { name: "New Hampshire", abbr: "NH" },
  { name: "New Jersey", abbr: "NJ" },
  { name: "New Mexico", abbr: "NM" },
  { name: "New York", abbr: "NY" },
  { name: "North Carolina", abbr: "NC" },
  { name: "North Dakota", abbr: "ND" },
  { name: "Ohio", abbr: "OH" },
  { name: "Oklahoma", abbr: "OK" },
  { name: "Oregon", abbr: "OR" },
  { name: "Pennsylvania", abbr: "PA" },
  { name: "Rhode Island", abbr: "RI" },
  { name: "South Carolina", abbr: "SC" },
  { name: "South Dakota", abbr: "SD" },
  { name: "Tennessee", abbr: "TN" },
  { name: "Texas", abbr: "TX" },
  { name: "Utah", abbr: "UT" },
  { name: "Vermont", abbr: "VT" },
  { name: "Virginia", abbr: "VA" },
  { name: "Washington", abbr: "WA" },
  { name: "West Virginia", abbr: "WV" },
  { name: "Wisconsin", abbr: "WI" },
  { name: "Wyoming", abbr: "WY" },
];

export const COMPETITORS = [
  {
    id: "legalzoom",
    name: "LegalZoom",
    logo: "LZ",
    founded: "2001",
    companiesFormed: "4.8M+",
    basicPrice: "$0",
    proPrice: "$249",
    premiumPrice: "$349+",
    registeredAgent: "$249/yr",
    processingTime: "5-14 days",
    rating: "4.6/5",
    pros: ["Longest track record", "30-min attorney consultations", "150+ legal documents"],
    cons: ["Most expensive registered agent", "Higher rush fees", "Complex upsells"],
    bestFor: "Businesses needing comprehensive legal services and attorney access"
  },
  {
    id: "zenbusiness",
    name: "ZenBusiness",
    logo: "ZB",
    founded: "2015",
    companiesFormed: "850K+",
    basicPrice: "$0",
    proPrice: "$199/yr",
    premiumPrice: "$299/yr",
    registeredAgent: "$199/yr",
    processingTime: "7-10 days",
    rating: "4.8/5",
    pros: ["Highest rated", "1-day rush filing", "Logo builder", "Mobile app"],
    cons: ["Worry-Free Compliance renews at $199/yr", "Registered agent not included free"],
    bestFor: "Small businesses wanting modern tools and fast processing"
  },
  {
    id: "bizee",
    name: "Bizee (Incfile)",
    logo: "BZ",
    founded: "2004",
    companiesFormed: "1M+",
    basicPrice: "$0",
    proPrice: "$199",
    premiumPrice: "$299",
    registeredAgent: "$119/yr",
    processingTime: "3-4 weeks",
    rating: "4.7/5",
    pros: ["Free registered agent year 1", "Cheapest ongoing agent ($119/yr)", "No subscriptions"],
    cons: ["Slower processing", "Lots of upsells", "Weekday support only"],
    bestFor: "Budget-conscious entrepreneurs prioritizing low costs"
  },
  {
    id: "northwest",
    name: "Northwest Registered Agent",
    logo: "NW",
    founded: "1998",
    companiesFormed: "3M+",
    basicPrice: "$39",
    proPrice: "$225 (bundle)",
    premiumPrice: "N/A",
    registeredAgent: "$125/yr (free year 1)",
    processingTime: "3-5 days",
    rating: "4.9/5",
    pros: ["Strong privacy protection", "Personal Corporate Guides", "Free year 1 agent"],
    cons: ["Less feature-rich than competitors", "Higher base price"],
    bestFor: "Privacy-conscious founders wanting personalized support"
  },
  {
    id: "rocketlawyer",
    name: "Rocket Lawyer",
    logo: "RL",
    founded: "2008",
    companiesFormed: "500K+",
    basicPrice: "$99.99",
    proPrice: "$39.99/mo membership",
    premiumPrice: "$19.99/mo (annual)",
    registeredAgent: "$149.99/yr",
    processingTime: "7-14 days",
    rating: "4.5/5",
    pros: ["Attorney access via email/phone/chat", "Unlimited legal docs for members", "Document review"],
    cons: ["Subscription model", "Higher initial cost", "Complex pricing"],
    bestFor: "Businesses needing ongoing legal assistance beyond formation"
  },
  {
    id: "swyft",
    name: "Swyft Filings",
    logo: "SF",
    founded: "2012",
    companiesFormed: "500K+",
    basicPrice: "$0",
    proPrice: "$199",
    premiumPrice: "$299",
    registeredAgent: "$149/yr",
    processingTime: "Same-day (premium)",
    rating: "4.6/5",
    pros: ["Same-day filing available", "Free business website (premium)", "Fast turnaround"],
    cons: ["Limited features in basic plan", "Upsells during checkout"],
    bestFor: "Entrepreneurs who need speed and quick document processing"
  }
];

export const VENTUREGUIDE_FEATURES = [
  { feature: "Step-by-step guided wizard", ventureguide: true, competitors: "Limited" },
  { feature: "Low-risk business name strategy", ventureguide: true, competitors: "No" },
  { feature: "411 Directory setup guidance", ventureguide: true, competitors: "No" },
  { feature: "Professional email setup tips", ventureguide: true, competitors: "Add-on ($50+)" },
  { feature: "Bank account selection guide", ventureguide: true, competitors: "No" },
  { feature: "NAICS code selection help", ventureguide: true, competitors: "Limited" },
  { feature: "Address best practices", ventureguide: true, competitors: "No" },
  { feature: "State comparison tool", ventureguide: true, competitors: "Limited" },
  { feature: "AI-powered chat assistant", ventureguide: true, competitors: "$199+/yr" },
  { feature: "Completely free to use", ventureguide: true, competitors: "$0-349+" },
];

export type BusinessStage = "idea" | "formation" | "launched" | "growing" | "scaling";
export type BusinessGoal = "revenue" | "funding" | "team" | "automation" | "expansion";

export interface GrowthRecommendation {
  id: string;
  title: string;
  description: string;
  category: "marketing" | "operations" | "finance" | "legal" | "team" | "technology";
  priority: "high" | "medium" | "low";
  timeframe: string;
  stages: BusinessStage[];
  goals: BusinessGoal[];
  actionItems: string[];
  resources: { name: string; url: string }[];
}

export const GROWTH_RECOMMENDATIONS: GrowthRecommendation[] = [
  {
    id: "validate-idea",
    title: "Validate Your Business Idea",
    description: "Before investing time and money, test if there's real demand for your product or service.",
    category: "marketing",
    priority: "high",
    timeframe: "1-2 weeks",
    stages: ["idea"],
    goals: ["revenue"],
    actionItems: [
      "Talk to 10-20 potential customers about their problems",
      "Research competitors and market size",
      "Create a simple landing page to gauge interest",
      "Test pricing with surveys or pre-orders"
    ],
    resources: [
      { name: "Google Trends", url: "https://trends.google.com" },
      { name: "Carrd (Landing Pages)", url: "https://carrd.co" }
    ]
  },
  {
    id: "business-plan",
    title: "Create a Simple Business Plan",
    description: "Outline your value proposition, target market, and basic financial projections.",
    category: "operations",
    priority: "high",
    timeframe: "1-2 weeks",
    stages: ["idea"],
    goals: ["revenue", "funding"],
    actionItems: [
      "Define your unique value proposition",
      "Identify your target customer persona",
      "Estimate startup costs and pricing",
      "Project first-year revenue and expenses"
    ],
    resources: [
      { name: "SCORE Business Plan Templates", url: "https://score.org/resource/business-plan-template" },
      { name: "LivePlan", url: "https://liveplan.com" }
    ]
  },
  {
    id: "choose-structure",
    title: "Choose Your Business Structure",
    description: "Decide between LLC, Corporation, or Sole Proprietorship based on your needs.",
    category: "legal",
    priority: "high",
    timeframe: "1 week",
    stages: ["idea"],
    goals: ["revenue", "funding", "expansion"],
    actionItems: [
      "Research LLC vs S-Corp vs C-Corp differences",
      "Consider liability protection needs",
      "Think about future funding and tax implications",
      "Consult with an accountant if needed"
    ],
    resources: [
      { name: "IRS Business Structures", url: "https://irs.gov/businesses/small-businesses-self-employed/business-structures" },
      { name: "VentureGuide Formation Wizard", url: "/guide" }
    ]
  },
  {
    id: "build-online-presence",
    title: "Build Your Online Presence",
    description: "Create a professional website and social media profiles to establish credibility and reach customers.",
    category: "marketing",
    priority: "high",
    timeframe: "1-2 weeks",
    stages: ["formation", "launched"],
    goals: ["revenue"],
    actionItems: [
      "Register a domain name matching your business",
      "Create a simple website with your services and contact info",
      "Set up Google Business Profile for local visibility",
      "Create LinkedIn company page"
    ],
    resources: [
      { name: "Squarespace", url: "https://squarespace.com" },
      { name: "Google Business Profile", url: "https://business.google.com" }
    ]
  },
  {
    id: "bookkeeping-system",
    title: "Set Up Bookkeeping System",
    description: "Track income, expenses, and invoices from day one to stay organized and tax-ready.",
    category: "finance",
    priority: "high",
    timeframe: "1 week",
    stages: ["formation", "launched"],
    goals: ["revenue", "automation"],
    actionItems: [
      "Choose accounting software (QuickBooks, Wave, or FreshBooks)",
      "Connect your business bank account",
      "Set up invoice templates",
      "Create expense categories for tax deductions"
    ],
    resources: [
      { name: "QuickBooks", url: "https://quickbooks.intuit.com" },
      { name: "Wave (Free)", url: "https://waveapps.com" }
    ]
  },
  {
    id: "legal-protection",
    title: "Protect Your Business Legally",
    description: "Get essential contracts and insurance to protect your business and personal assets.",
    category: "legal",
    priority: "high",
    timeframe: "2-4 weeks",
    stages: ["formation", "launched", "growing"],
    goals: ["revenue", "team"],
    actionItems: [
      "Draft client service agreements",
      "Get general liability insurance",
      "Create terms of service and privacy policy",
      "Consider professional liability (E&O) insurance"
    ],
    resources: [
      { name: "Next Insurance", url: "https://nextinsurance.com" },
      { name: "Rocket Lawyer", url: "https://rocketlawyer.com" }
    ]
  },
  {
    id: "first-customers",
    title: "Get Your First 10 Customers",
    description: "Focus on personal outreach and referrals to land your first paying customers quickly.",
    category: "marketing",
    priority: "high",
    timeframe: "2-4 weeks",
    stages: ["launched"],
    goals: ["revenue"],
    actionItems: [
      "Make a list of 50 people in your network",
      "Reach out personally to announce your business",
      "Offer an introductory discount or bonus",
      "Ask satisfied customers for referrals"
    ],
    resources: [
      { name: "HubSpot CRM (Free)", url: "https://hubspot.com/crm" }
    ]
  },
  {
    id: "build-credit",
    title: "Build Business Credit",
    description: "Establish business credit separate from personal credit for better financing options.",
    category: "finance",
    priority: "medium",
    timeframe: "3-6 months",
    stages: ["launched", "growing"],
    goals: ["funding"],
    actionItems: [
      "Get a DUNS number from Dun & Bradstreet",
      "Open net-30 accounts with vendors",
      "Get a secured business credit card",
      "Pay all bills on time to build credit history"
    ],
    resources: [
      { name: "Dun & Bradstreet", url: "https://dnb.com" },
      { name: "Nav", url: "https://nav.com" }
    ]
  },
  {
    id: "automate-operations",
    title: "Automate Repetitive Tasks",
    description: "Use tools to automate scheduling, email, invoicing, and other time-consuming tasks.",
    category: "technology",
    priority: "medium",
    timeframe: "2-4 weeks",
    stages: ["growing", "scaling"],
    goals: ["automation", "revenue"],
    actionItems: [
      "Set up automated email responses",
      "Use scheduling tools like Calendly",
      "Automate invoice reminders",
      "Create email templates for common responses"
    ],
    resources: [
      { name: "Zapier", url: "https://zapier.com" },
      { name: "Calendly", url: "https://calendly.com" }
    ]
  },
  {
    id: "hire-first-employee",
    title: "Hire Your First Team Member",
    description: "Bring on help to scale beyond what you can do alone, starting with contractors or part-time help.",
    category: "team",
    priority: "medium",
    timeframe: "1-2 months",
    stages: ["growing", "scaling"],
    goals: ["team", "expansion"],
    actionItems: [
      "Identify your biggest time drains",
      "Write a clear job description",
      "Start with contractors or part-time",
      "Set up payroll (Gusto, ADP)"
    ],
    resources: [
      { name: "Upwork", url: "https://upwork.com" },
      { name: "Gusto Payroll", url: "https://gusto.com" }
    ]
  },
  {
    id: "expand-offerings",
    title: "Expand Your Product/Service Line",
    description: "Add complementary offerings to increase revenue per customer and attract new segments.",
    category: "operations",
    priority: "medium",
    timeframe: "1-3 months",
    stages: ["growing", "scaling"],
    goals: ["revenue", "expansion"],
    actionItems: [
      "Survey existing customers for needs",
      "Identify complementary services",
      "Test new offerings with a pilot group",
      "Create packages or bundles"
    ],
    resources: [
      { name: "Typeform", url: "https://typeform.com" }
    ]
  },
  {
    id: "seek-funding",
    title: "Explore Funding Options",
    description: "Research and apply for business loans, grants, or investor funding to accelerate growth.",
    category: "finance",
    priority: "medium",
    timeframe: "1-3 months",
    stages: ["growing", "scaling"],
    goals: ["funding", "expansion"],
    actionItems: [
      "Calculate how much capital you need",
      "Research SBA loans and microloans",
      "Look for industry-specific grants",
      "Prepare financial projections"
    ],
    resources: [
      { name: "SBA Loans", url: "https://sba.gov/funding-programs/loans" },
      { name: "Grants.gov", url: "https://grants.gov" }
    ]
  },
  {
    id: "multi-state-expansion",
    title: "Expand to Other States",
    description: "Register your business as a foreign entity in new states to serve customers nationwide.",
    category: "legal",
    priority: "low",
    timeframe: "2-4 weeks per state",
    stages: ["scaling"],
    goals: ["expansion"],
    actionItems: [
      "Identify target states for expansion",
      "File for foreign qualification in each state",
      "Get registered agent in new states",
      "Understand nexus and tax obligations"
    ],
    resources: [
      { name: "Northwest Registered Agent", url: "https://northwestregisteredagent.com" }
    ]
  },
  {
    id: "holding-company-structure",
    title: "Consider a Holding Company Structure",
    description: "Protect assets and separate liability by creating a parent holding company for your operating businesses.",
    category: "legal",
    priority: "medium",
    timeframe: "2-4 weeks",
    stages: ["growing", "scaling"],
    goals: ["expansion", "funding"],
    actionItems: [
      "Evaluate if holding structure fits your goals",
      "Form holding LLC in favorable state (Wyoming, Delaware, Nevada)",
      "Transfer ownership of operating companies to holding company",
      "Set up proper intercompany agreements"
    ],
    resources: [
      { name: "Wyoming Secretary of State", url: "https://sos.wyo.gov" },
      { name: "Delaware Division of Corporations", url: "https://corp.delaware.gov" }
    ]
  },
  {
    id: "holding-asset-protection",
    title: "Maximize Asset Protection",
    description: "Use your holding company to shield valuable assets like real estate, IP, and investments from operating business risks.",
    category: "legal",
    priority: "high",
    timeframe: "1-2 months",
    stages: ["growing", "scaling"],
    goals: ["expansion"],
    actionItems: [
      "Identify high-value assets to protect",
      "Transfer real estate to separate LLC under holding company",
      "Move intellectual property to dedicated entity",
      "Establish charging order protection in favorable states"
    ],
    resources: [
      { name: "Asset Protection Society", url: "https://assetprotectionsociety.org" }
    ]
  },
  {
    id: "holding-tax-planning",
    title: "Optimize Tax Strategy for Multi-Entity Structure",
    description: "Work with a CPA to leverage tax benefits of holding company structures including pass-through elections and deductions.",
    category: "finance",
    priority: "high",
    timeframe: "Ongoing",
    stages: ["growing", "scaling"],
    goals: ["revenue", "automation"],
    actionItems: [
      "Consult with CPA familiar with multi-entity structures",
      "Evaluate S-Corp election for eligible entities",
      "Set up management fee arrangements between entities",
      "Document all intercompany transactions properly"
    ],
    resources: [
      { name: "Find a CPA", url: "https://aicpa.org/forthepublic/findacpa" }
    ]
  },
  {
    id: "holding-multiple-ventures",
    title: "Launch Multiple Ventures Under One Umbrella",
    description: "Use your holding company to efficiently start and manage multiple business ventures with shared resources.",
    category: "operations",
    priority: "medium",
    timeframe: "Ongoing",
    stages: ["scaling"],
    goals: ["expansion", "revenue"],
    actionItems: [
      "Create new subsidiary LLCs for each venture",
      "Establish shared services (accounting, HR, legal) at holding level",
      "Set up centralized banking and treasury management",
      "Create standardized operating agreements for subsidiaries"
    ],
    resources: [
      { name: "VentureGuide Formation Wizard", url: "/guide" }
    ]
  },
  {
    id: "holding-succession-planning",
    title: "Plan for Business Succession",
    description: "Structure your holding company for smooth generational transfer or eventual sale of your business empire.",
    category: "legal",
    priority: "low",
    timeframe: "3-6 months",
    stages: ["scaling"],
    goals: ["expansion", "funding"],
    actionItems: [
      "Work with estate planning attorney",
      "Consider family limited partnership or trust structure",
      "Document valuation methods for entities",
      "Create buy-sell agreements for business partners"
    ],
    resources: [
      { name: "NAEPC (Estate Planning)", url: "https://naepc.org" }
    ]
  }
];

export function getPersonalizedRecommendations(
  stage: BusinessStage,
  goals: BusinessGoal[],
  limit: number = 5
): GrowthRecommendation[] {
  const stageOrder: BusinessStage[] = ["idea", "formation", "launched", "growing", "scaling"];
  const currentIndex = stageOrder.indexOf(stage);
  
  let results = GROWTH_RECOMMENDATIONS
    .filter(rec => 
      rec.stages.includes(stage) && 
      rec.goals.some(g => goals.includes(g))
    )
    .sort((a, b) => {
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });

  if (results.length < limit) {
    const nearbyStages = stageOrder.filter((s, i) => 
      Math.abs(i - currentIndex) === 1
    );
    
    const nearbyRecs = GROWTH_RECOMMENDATIONS
      .filter(rec => 
        nearbyStages.some(s => rec.stages.includes(s)) &&
        rec.goals.some(g => goals.includes(g)) &&
        !results.find(r => r.id === rec.id)
      )
      .sort((a, b) => {
        const priorityOrder = { high: 0, medium: 1, low: 2 };
        return priorityOrder[a.priority] - priorityOrder[b.priority];
      });
    
    results = [...results, ...nearbyRecs];
  }

  if (results.length < limit) {
    const stageOnlyRecs = GROWTH_RECOMMENDATIONS
      .filter(rec => 
        rec.stages.includes(stage) &&
        !results.find(r => r.id === rec.id)
      )
      .sort((a, b) => {
        const priorityOrder = { high: 0, medium: 1, low: 2 };
        return priorityOrder[a.priority] - priorityOrder[b.priority];
      });
    
    results = [...results, ...stageOnlyRecs];
  }

  return results.slice(0, limit);
}

export const BUSINESS_TYPES = [
  {
    id: "llc",
    name: "LLC",
    fullName: "Limited Liability Company",
    description: "The most popular choice. Protects personal assets while keeping taxes simple.",
    recommendedFor: ["Small Businesses", "Startups", "Real Estate"],
  },
  {
    id: "sole-prop",
    name: "Sole Proprietorship",
    fullName: "Sole Proprietorship",
    description: "Simplest to start, but offers no personal liability protection.",
    recommendedFor: ["Freelancers", "Consultants", "Low Risk"],
  },
  {
    id: "c-corp",
    name: "C-Corp",
    fullName: "C Corporation",
    description: "Best for raising venture capital and going public. Double taxation applies.",
    recommendedFor: ["High Growth Startups", "Tech Companies"],
  },
  {
    id: "s-corp",
    name: "S-Corp",
    fullName: "S Corporation",
    description: "Tax status for corps/LLCs to save on self-employment taxes.",
    recommendedFor: ["Profitable Small Businesses"],
  },
  {
    id: "non-profit",
    name: "Non-profit",
    fullName: "Non-profit Corporation",
    description: "For charitable, educational, or religious organizations.",
    recommendedFor: ["Charities", "Foundations"],
  },
  {
    id: "holding",
    name: "Holding Company",
    fullName: "Holding Company",
    description: "Owns assets or other companies but doesn't conduct active business.",
    recommendedFor: ["Asset Protection", "Multi-Entity Structures"],
  },
];
