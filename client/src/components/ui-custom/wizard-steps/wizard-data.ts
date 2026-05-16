/**
 * Static data tables consumed by the formation wizard.
 * Extracted from formation-wizard.tsx to keep that file focused on flow logic.
 */

export interface WizardPartner {
  id: number;
  name: string;
  category: string;
  description: string;
  recommended: string;
  recommendedReason: string | null;
  features: string[] | null;
}

export interface NameSuggestion {
  name: string;
  risk: "low" | "medium";
  explanation: string;
}

export interface WizardStateRef {
  name: string;
  abbr: string;
}

export interface WizardStepMeta {
  num: number;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  desc: string;
}

export const WIZARD_SUFFIXES = [
  "Management",
  "Consulting",
  "Logistics",
  "Enterprises",
  "Solutions",
  "Group",
  "Partners",
  "Holdings",
  "LLC",
] as const;

export const NAICS_CODES = [
  { code: "541611", name: "Administrative Management Consulting" },
  { code: "541618", name: "Other Management Consulting" },
  { code: "541990", name: "Professional Services" },
  { code: "484110", name: "General Freight Trucking, Local" },
  { code: "484121", name: "General Freight Trucking, Long-Distance" },
  { code: "561499", name: "All Other Business Support Services" },
  { code: "541511", name: "Custom Computer Programming Services" },
  { code: "531110", name: "Lessors of Residential Buildings" },
  { code: "454110", name: "Electronic Shopping (E-Commerce)" },
  { code: "561720", name: "Janitorial Services" },
  { code: "551112", name: "Offices of Other Holding Companies" },
  { code: "523999", name: "Miscellaneous Financial Investment Activities" },
  { code: "531390", name: "Other Activities Related to Real Estate" },
];

export const VIRTUAL_OFFICE_PROVIDERS = [
  { name: "Alliance Virtual Offices", url: "https://www.alliancevirtualoffices.com", price: "From $49/mo", description: "1,400+ locations with mail forwarding, live receptionist, and meeting rooms." },
  { name: "Regus", url: "https://www.regus.com", price: "From $50/mo", description: "Global network of 3,000+ locations with flexible office and virtual address plans." },
  { name: "Davinci Virtual", url: "https://www.davincivirtual.com", price: "From $49/mo", description: "Virtual addresses with mail handling, live answering, and meeting space in 1,500+ cities." },
  { name: "iPostal1", url: "https://ipostal1.com", price: "From $9.99/mo", description: "Digital mailbox with real street address, mail scanning, and package forwarding." },
  { name: "Opus Virtual Offices", url: "https://www.opusvirtualoffices.com", price: "From $99/mo", description: "Full-service virtual office with dedicated phone number, mail, and meeting rooms." },
  { name: "LiquidSpace", url: "https://liquidspace.com", price: "Varies", description: "On-demand workspace marketplace for meeting rooms, desks, and private offices." },
  { name: "WeWork All Access", url: "https://www.wework.com", price: "From $299/mo", description: "Premium coworking with virtual address options and global workspace access." },
  { name: "Servcorp", url: "https://www.servcorp.com", price: "From $95/mo", description: "Premium virtual offices in 150+ locations with dedicated receptionist, IT support, and boardrooms." },
  { name: "Pacific Business Centers", url: "https://www.pacificbusinesscenters.com", price: "From $75/mo", description: "Virtual office with professional address, mail handling, phone answering, and day office access." },
  { name: "Intelligent Office", url: "https://www.intelligentoffice.com", price: "From $95/mo", description: "Virtual offices with live receptionist, dedicated phone, and day offices." },
];

export const REGISTERED_AGENT_SERVICES = [
  { name: "Northwest Registered Agent", url: "https://www.northwestregisteredagent.com", price: "From $125/yr", description: "Privacy-focused with free mail forwarding, compliance alerts, and a local address in all 50 states." },
  { name: "ZenBusiness", url: "https://www.zenbusiness.com", price: "From $199/yr", description: "Registered agent bundled with LLC formation, annual report filing, and compliance tools." },
  { name: "Incfile", url: "https://www.incfile.com", price: "Free (1st year)", description: "Free first-year registered agent with LLC formation; includes compliance calendar." },
  { name: "LegalZoom", url: "https://www.legalzoom.com", price: "From $299/yr", description: "Full-service legal platform with registered agent, document templates, and attorney access." },
  { name: "Rocket Lawyer", url: "https://www.rocketlawyer.com", price: "From $149.99/yr", description: "Registered agent with on-call attorney consultations and document review." },
  { name: "Harbor Compliance", url: "https://www.harborcompliance.com", price: "From $99/yr", description: "Compliance-focused with registered agent, annual reports, and state filings." },
  { name: "Swyft Filings", url: "https://www.swyftfilings.com", price: "From $149/yr", description: "Fast LLC formation with registered agent, EIN filing, and operating agreement." },
  { name: "MyCompanyWorks", url: "https://www.mycompanyworks.com", price: "From $99/yr", description: "Registered agent in all 50 states with annual report reminders and document storage." },
  { name: "CSC Global", url: "https://www.cscglobal.com", price: "Custom pricing", description: "Enterprise registered agent for multi-state compliance, UCC filings, and corporate governance." },
  { name: "CT Corporation", url: "https://www.ctcorporation.com", price: "Custom pricing", description: "Trusted by Fortune 500 companies for registered agent, compliance, and entity management." },
];

export const BUSINESS_PHONE_PROVIDERS = [
  { name: "iPlum", url: "https://my.iplum.com/getnumber", price: "From $8.99/mo", description: "Second phone line for business with call recording, auto-attendant, and HIPAA compliance." },
  { name: "Google Voice", url: "https://voice.google.com", price: "Free / From $10/mo", description: "Free personal number or paid business plans with call forwarding, voicemail transcription, and Google Workspace integration." },
  { name: "Grasshopper", url: "https://grasshopper.com", price: "From $14/mo", description: "Virtual phone system with custom greetings, extensions, call forwarding, and business texting." },
  { name: "OpenPhone", url: "https://www.openphone.com", price: "From $15/mo", description: "Modern business phone with shared numbers, CRM integrations, and team messaging." },
  { name: "RingCentral", url: "https://www.ringcentral.com", price: "From $20/mo", description: "All-in-one business communications with voice, video, messaging, and fax." },
  { name: "Dialpad", url: "https://www.dialpad.com", price: "From $15/mo", description: "AI-powered business phone with real-time transcription, coaching, and analytics." },
  { name: "Vonage Business", url: "https://www.vonage.com/business", price: "From $13.99/mo", description: "Cloud communications with unlimited calls, SMS, video meetings, and 50+ integrations." },
  { name: "Nextiva", url: "https://www.nextiva.com", price: "From $18.95/mo", description: "Business VoIP with auto-attendant, CRM, analytics, and 99.999% uptime guarantee." },
  { name: "Phone.com", url: "https://www.phone.com", price: "From $12.74/mo", description: "Affordable business phone with video conferencing, texting, and vanity numbers." },
  { name: "Sideline", url: "https://www.sideline.com", price: "From $9.99/mo", description: "Second phone number app with auto-reply, business hours, and team numbers." },
];

export const WIZARD_TOTAL_STEPS = 10;

export const WIZARD_NEXT_BUTTON_LABELS: Record<number, string> = {
  1: "Continue to Name Search",
  2: "Continue to State Selection",
  3: "Continue to Business Address",
  4: "Continue to NAICS Code",
  5: "Continue to EIN Application",
  6: "Continue to Professional Email",
  7: "Continue to Business Website",
  8: "Continue to 411 Directory",
  9: "Continue to Bank Account",
  10: "Complete Formation Guide",
};
