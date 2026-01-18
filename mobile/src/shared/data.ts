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

export const FORMATION_STEPS = [
  {
    id: 1,
    title: "Business Name",
    description: "Choose a low-risk, generic name",
    tips: ["Use suffixes: Management, Consulting, Logistics, Enterprises"],
  },
  {
    id: 2,
    title: "Name Search",
    description: "Check if name is taken or trademarked",
    tips: ["Search state database", "Check USPTO trademark database"],
  },
  {
    id: 3,
    title: "Pick a State",
    description: "Choose the state you live in (easiest starting point)",
    tips: ["Wyoming, Delaware, Nevada for holding companies"],
  },
  {
    id: 4,
    title: "Business Address",
    description: "No PO Boxes, no residential addresses",
    tips: ["Use virtual office or registered agent address"],
  },
  {
    id: 5,
    title: "NAICS Code",
    description: "Select industry classification code",
    tips: ["Generic codes: 551112, 523920, 541611"],
  },
  {
    id: 6,
    title: "Professional Email",
    description: "Get business email from GoDaddy, Google Workspace, or Microsoft",
    tips: ["Use your business domain"],
  },
  {
    id: 7,
    title: "411 Directory",
    description: "List business in directory assistance for legitimacy",
    tips: ["Helps with business verification"],
  },
  {
    id: 8,
    title: "Bank Account",
    description: "Open dedicated business bank account",
    tips: ["Mercury, Relay, Bluevine for startups"],
  },
];
