export interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  category: "legal" | "financial" | "operations" | "growth";
  priority: "high" | "medium" | "low";
  estimatedTime: string;
  resourceLinks: { label: string; url: string }[];
  proOnly: boolean;
  aiTip?: string;
}

export const CHECKLIST_CATEGORIES = {
  legal: { label: "Legal & Compliance", color: "blue", icon: "Shield" },
  financial: { label: "Financial Setup", color: "emerald", icon: "DollarSign" },
  operations: { label: "Operations", color: "violet", icon: "Settings" },
  growth: { label: "Growth & Marketing", color: "amber", icon: "TrendingUp" },
} as const;

export const CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: "ein",
    title: "Apply for an EIN (Employer Identification Number)",
    description: "Your EIN is like a Social Security number for your business. You'll need it for taxes, banking, and hiring. It's free and takes about 10 minutes online.",
    category: "legal",
    priority: "high",
    estimatedTime: "15 min",
    resourceLinks: [
      { label: "IRS EIN Application", url: "https://www.irs.gov/businesses/small-businesses-self-employed/apply-for-an-employer-identification-number-ein-online" },
    ],
    proOnly: false,
    aiTip: "Apply for your EIN immediately after your state filing is approved. You can do it online through the IRS website and receive it instantly during business hours (7am-10pm ET, Mon-Fri).",
  },
  {
    id: "operating-agreement",
    title: "Draft an Operating Agreement",
    description: "Even if your state doesn't require one, an operating agreement defines ownership, roles, and how decisions are made. It's essential for multi-member LLCs and protects single-member LLCs too.",
    category: "legal",
    priority: "high",
    estimatedTime: "1-2 hours",
    resourceLinks: [
      { label: "VentureGuide Document Generator", url: "/documents" },
    ],
    proOnly: false,
    aiTip: "Use VentureGuide's Document Generator to create a customized operating agreement. Focus on management structure, profit distribution, and member exit procedures.",
  },
  {
    id: "business-insurance",
    title: "Get Business Insurance",
    description: "Protect your business with general liability insurance at minimum. Depending on your industry, you may also need professional liability (E&O), workers' comp, or commercial property insurance.",
    category: "legal",
    priority: "high",
    estimatedTime: "1-2 hours",
    resourceLinks: [
      { label: "SBA Insurance Guide", url: "https://www.sba.gov/business-guide/launch-your-business/get-business-insurance" },
      { label: "Next Insurance", url: "https://www.nextinsurance.com" },
    ],
    proOnly: false,
    aiTip: "Start with general liability insurance ($500K-$1M coverage). For consulting/professional services, add E&O insurance. Get quotes from at least 3 providers.",
  },
  {
    id: "registered-agent",
    title: "Confirm Your Registered Agent",
    description: "Your registered agent receives legal documents on behalf of your business. Make sure your agent is set up and active in your formation state.",
    category: "legal",
    priority: "high",
    estimatedTime: "30 min",
    resourceLinks: [
      { label: "Northwest Registered Agent", url: "https://www.northwestregisteredagent.com" },
    ],
    proOnly: false,
  },
  {
    id: "business-licenses",
    title: "Research Required Business Licenses",
    description: "Depending on your location and industry, you may need federal, state, county, or city licenses and permits to operate legally.",
    category: "legal",
    priority: "high",
    estimatedTime: "1-2 hours",
    resourceLinks: [
      { label: "SBA License & Permit Tool", url: "https://www.sba.gov/business-guide/launch-your-business/apply-licenses-permits" },
    ],
    proOnly: false,
    aiTip: "Check your city and county clerk websites for local business license requirements. Some industries (food, healthcare, construction) have additional state-level licensing.",
  },
  {
    id: "bookkeeping",
    title: "Set Up Bookkeeping & Accounting",
    description: "Track income, expenses, and receipts from day one. Choose accounting software and establish a system for organizing financial records.",
    category: "financial",
    priority: "high",
    estimatedTime: "1-2 hours",
    resourceLinks: [
      { label: "QuickBooks", url: "https://quickbooks.intuit.com" },
      { label: "Wave (Free)", url: "https://www.waveapps.com" },
    ],
    proOnly: false,
    aiTip: "Wave is free and great for solo entrepreneurs. QuickBooks is better as you grow. Either way, connect your business bank account for automatic transaction tracking.",
  },
  {
    id: "invoicing",
    title: "Set Up Invoicing System",
    description: "Create professional invoices with your business name, EIN, and payment terms. Many accounting tools include invoicing features.",
    category: "financial",
    priority: "medium",
    estimatedTime: "30 min",
    resourceLinks: [
      { label: "Square Invoices", url: "https://squareup.com/invoices" },
      { label: "PayPal Business", url: "https://www.paypal.com/business" },
    ],
    proOnly: false,
  },
  {
    id: "tax-setup",
    title: "Understand Your Tax Obligations",
    description: "Learn about quarterly estimated taxes, self-employment tax, and your LLC's tax classification options (sole proprietorship, partnership, S-Corp election).",
    category: "financial",
    priority: "high",
    estimatedTime: "1 hour",
    resourceLinks: [
      { label: "IRS Small Business Taxes", url: "https://www.irs.gov/businesses/small-businesses-self-employed" },
      { label: "SCORE Tax Guide", url: "https://www.score.org/resource/business-taxes" },
    ],
    proOnly: false,
    aiTip: "Most new LLCs should file as a sole proprietorship (default) for the first year. Consider S-Corp election once your net income consistently exceeds $40K/year to save on self-employment tax.",
  },
  {
    id: "payment-processing",
    title: "Set Up Payment Processing",
    description: "Accept credit cards and online payments from customers. Choose a merchant services provider that fits your business model.",
    category: "financial",
    priority: "medium",
    estimatedTime: "1 hour",
    resourceLinks: [
      { label: "Stripe", url: "https://stripe.com" },
      { label: "Square", url: "https://squareup.com" },
    ],
    proOnly: false,
  },
  {
    id: "separate-finances",
    title: "Separate Personal & Business Finances Completely",
    description: "Never mix personal and business money. Use your business bank account and credit card exclusively for business expenses to maintain your LLC's liability protection.",
    category: "financial",
    priority: "high",
    estimatedTime: "Ongoing",
    resourceLinks: [
      { label: "Ramp Business Credit", url: "https://ramp.com" },
      { label: "Brex", url: "https://www.brex.com" },
    ],
    proOnly: false,
  },
  {
    id: "website",
    title: "Build Your Business Website",
    description: "Create a professional online presence with your business name, services, and contact information. Even a simple one-page site builds credibility.",
    category: "operations",
    priority: "medium",
    estimatedTime: "2-4 hours",
    resourceLinks: [
      { label: "Squarespace", url: "https://www.squarespace.com" },
      { label: "Carrd (Simple Sites)", url: "https://carrd.co" },
    ],
    proOnly: false,
    aiTip: "Start with a simple one-page site: hero section with your value proposition, services offered, an about section, and a contact form. You can always expand later.",
  },
  {
    id: "google-business",
    title: "Create a Google Business Profile",
    description: "Get your business on Google Maps and local search results. This is free and one of the most impactful things you can do for visibility.",
    category: "operations",
    priority: "medium",
    estimatedTime: "30 min",
    resourceLinks: [
      { label: "Google Business Profile", url: "https://business.google.com" },
    ],
    proOnly: false,
  },
  {
    id: "contracts",
    title: "Create Standard Client Contracts",
    description: "Protect your business with clear contracts for client work. Include scope of work, payment terms, liability limitations, and termination clauses.",
    category: "legal",
    priority: "medium",
    estimatedTime: "1-2 hours",
    resourceLinks: [
      { label: "VentureGuide Document Generator", url: "/documents" },
    ],
    proOnly: true,
    aiTip: "Use VentureGuide's Document Generator to create Independent Contractor Agreements and NDAs. Customize them for each client relationship.",
  },
  {
    id: "email-marketing",
    title: "Set Up Email Marketing",
    description: "Build an email list from day one. Email marketing has the highest ROI of any marketing channel and helps you stay connected with prospects and clients.",
    category: "growth",
    priority: "medium",
    estimatedTime: "1 hour",
    resourceLinks: [
      { label: "Mailchimp (Free Plan)", url: "https://mailchimp.com" },
      { label: "ConvertKit", url: "https://convertkit.com" },
    ],
    proOnly: true,
    aiTip: "Start collecting emails immediately with a simple lead magnet (free guide, checklist, or consultation). Mailchimp's free plan supports up to 500 contacts.",
  },
  {
    id: "social-media",
    title: "Set Up Business Social Media Profiles",
    description: "Claim your business name on key platforms. Focus on 1-2 platforms where your target customers spend time rather than trying to be everywhere.",
    category: "growth",
    priority: "low",
    estimatedTime: "1 hour",
    resourceLinks: [
      { label: "LinkedIn Business Pages", url: "https://www.linkedin.com/company/setup/new/" },
    ],
    proOnly: true,
    aiTip: "For B2B: focus on LinkedIn. For B2C: Instagram or Facebook. For local services: Google Business Profile and Nextdoor. Don't spread yourself thin.",
  },
  {
    id: "first-clients",
    title: "Land Your First 3 Clients",
    description: "Focus on getting your first paying clients through your personal network, referrals, and local outreach. Your first clients will come from people who already know and trust you.",
    category: "growth",
    priority: "high",
    estimatedTime: "Ongoing",
    resourceLinks: [
      { label: "SCORE Mentorship", url: "https://www.score.org/find-mentor" },
    ],
    proOnly: true,
    aiTip: "Start by telling everyone in your network about your new business. Offer a launch discount or introductory rate. Ask satisfied clients for referrals and testimonials.",
  },
  {
    id: "networking",
    title: "Join Business Networking Groups",
    description: "Connect with other entrepreneurs, find mentors, and discover partnership opportunities through local and online business communities.",
    category: "growth",
    priority: "low",
    estimatedTime: "Ongoing",
    resourceLinks: [
      { label: "SCORE", url: "https://www.score.org" },
      { label: "Local Chamber of Commerce", url: "https://www.uschamber.com/co/chambers" },
    ],
    proOnly: true,
    aiTip: "Join your local Chamber of Commerce and attend at least one networking event per month. SCORE offers free business mentorship from experienced entrepreneurs.",
  },
  {
    id: "annual-report",
    title: "Set Reminders for Annual Compliance",
    description: "Most states require annual reports and fees. Set calendar reminders to avoid late fees and keep your business in good standing.",
    category: "legal",
    priority: "medium",
    estimatedTime: "15 min",
    resourceLinks: [
      { label: "VentureGuide Compliance Calendar", url: "/compliance" },
    ],
    proOnly: true,
    aiTip: "Check VentureGuide's Compliance Calendar for your state's exact deadlines. Set reminders 30 days before each due date to avoid late fees.",
  },
];

export const FREE_ITEM_COUNT = 10;
