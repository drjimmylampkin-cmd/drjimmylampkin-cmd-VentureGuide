export interface DirectoryEntry {
  name: string;
  url: string;
  description: string;
  cost: "Free" | "Freemium" | "Paid";
  category: string;
}

export const DIRECTORY_CATEGORIES = [
  "All",
  "Essential",
  "Search & Maps",
  "Reviews & Ratings",
  "Social & Professional",
  "Industry & B2B",
  "Government & Compliance",
  "Data Aggregators",
  "Global",
] as const;

export const BUSINESS_DIRECTORIES: DirectoryEntry[] = [
  // === Essential ===
  { name: "Google Business Profile", url: "https://www.google.com/business/", description: "Appear in Google Search and Maps. The #1 most important listing for any local business.", cost: "Free", category: "Essential" },
  { name: "Dun & Bradstreet (DUNS Number)", url: "https://www.dnb.com/en-us/smb/duns/get-a-duns.html", description: "Get a unique DUNS number used by lenders, suppliers, and government agencies to verify your business.", cost: "Free", category: "Essential" },
  { name: "Better Business Bureau (BBB)", url: "https://www.bbb.org/get-accredited", description: "BBB accreditation signals trust and helps resolve customer disputes professionally.", cost: "Paid", category: "Essential" },
  { name: "IRS EIN Registration", url: "https://www.irs.gov/businesses/small-businesses-self-employed/apply-for-an-employer-identification-number-ein-online", description: "Your Employer Identification Number is your business's tax ID — required for banking and hiring.", cost: "Free", category: "Essential" },
  { name: "Secretary of State Filing", url: "https://www.usa.gov/state-business", description: "Your official state business registration. Verify your listing after formation is complete.", cost: "Paid", category: "Essential" },
  { name: "SAM.gov (System for Award Management)", url: "https://sam.gov/", description: "Register to do business with the US federal government and access government contracts.", cost: "Free", category: "Essential" },

  // === Search & Maps ===
  { name: "Apple Business Connect", url: "https://businessconnect.apple.com/", description: "Manage how your business appears across Apple Maps, Siri, Wallet, and Safari.", cost: "Free", category: "Search & Maps" },
  { name: "Bing Places for Business", url: "https://www.bingplaces.com/", description: "Get listed on Bing search and Microsoft Maps for additional search visibility.", cost: "Free", category: "Search & Maps" },
  { name: "MapQuest Business Listing", url: "https://www.mapquest.com/", description: "Add your business to MapQuest for navigation and local discovery.", cost: "Free", category: "Search & Maps" },
  { name: "HERE WeGo Business", url: "https://wego.here.com/", description: "List on HERE maps, used by many car navigation systems and enterprise mapping tools.", cost: "Free", category: "Search & Maps" },
  { name: "Waze for Business", url: "https://www.waze.com/business", description: "Appear on Waze navigation with location-based advertising to drivers.", cost: "Freemium", category: "Search & Maps" },

  // === Reviews & Ratings ===
  { name: "Yelp for Business", url: "https://business.yelp.com/", description: "Claim your Yelp page to manage reviews and build social proof with potential customers.", cost: "Free", category: "Reviews & Ratings" },
  { name: "Trustpilot", url: "https://business.trustpilot.com/", description: "Collect and display verified customer reviews that build trust and improve conversion rates.", cost: "Freemium", category: "Reviews & Ratings" },
  { name: "Angi (formerly Angie's List)", url: "https://www.angi.com/for-business", description: "Get listed for home services, contracting, and local professional services.", cost: "Freemium", category: "Reviews & Ratings" },
  { name: "Glassdoor for Employers", url: "https://www.glassdoor.com/employers/", description: "Manage your employer brand and respond to employee reviews to attract talent.", cost: "Freemium", category: "Reviews & Ratings" },
  { name: "TripAdvisor for Business", url: "https://www.tripadvisor.com/Owners", description: "Essential for hospitality, restaurants, and tourism businesses worldwide.", cost: "Free", category: "Reviews & Ratings" },
  { name: "ConsumerAffairs for Brands", url: "https://www.consumeraffairs.com/for-brands/", description: "Verified reviews platform that helps build credibility in competitive markets.", cost: "Paid", category: "Reviews & Ratings" },
  { name: "Sitejabber", url: "https://www.sitejabber.com/for-businesses", description: "Online business review platform focused on e-commerce and online services.", cost: "Freemium", category: "Reviews & Ratings" },

  // === Social & Professional ===
  { name: "LinkedIn Company Page", url: "https://www.linkedin.com/company/setup/new/", description: "Create a professional presence on the world's largest professional network.", cost: "Free", category: "Social & Professional" },
  { name: "Facebook Business Page", url: "https://www.facebook.com/pages/create", description: "Reach billions of users with a free business page on Facebook.", cost: "Free", category: "Social & Professional" },
  { name: "Instagram Business Account", url: "https://business.instagram.com/", description: "Showcase products and services visually with Instagram's business tools.", cost: "Free", category: "Social & Professional" },
  { name: "Pinterest for Business", url: "https://business.pinterest.com/", description: "Drive traffic and sales through visual discovery — great for retail and creative businesses.", cost: "Free", category: "Social & Professional" },
  { name: "X (Twitter) Business Profile", url: "https://business.x.com/", description: "Engage with customers and industry in real time on X.", cost: "Free", category: "Social & Professional" },
  { name: "YouTube Brand Channel", url: "https://www.youtube.com/account", description: "Create video content to build authority and reach the world's largest video audience.", cost: "Free", category: "Social & Professional" },
  { name: "TikTok for Business", url: "https://www.tiktok.com/business/", description: "Reach younger audiences with short-form video content and viral marketing.", cost: "Free", category: "Social & Professional" },
  { name: "Nextdoor Business Page", url: "https://business.nextdoor.com/", description: "Connect with customers in your local neighborhood — great for service businesses.", cost: "Free", category: "Social & Professional" },

  // === Industry & B2B ===
  { name: "Crunchbase", url: "https://www.crunchbase.com/", description: "Essential for startups and tech companies seeking investors and partnerships.", cost: "Freemium", category: "Industry & B2B" },
  { name: "Houzz Pro", url: "https://www.houzz.com/pro/", description: "Leading directory for home renovation, architecture, and interior design professionals.", cost: "Freemium", category: "Industry & B2B" },
  { name: "Thumbtack", url: "https://www.thumbtack.com/pro/", description: "Get matched with local customers looking for professional services.", cost: "Paid", category: "Industry & B2B" },
  { name: "Alignable", url: "https://www.alignable.com/", description: "Network with other small business owners and get referrals in your local area.", cost: "Free", category: "Industry & B2B" },
  { name: "Clutch.co", url: "https://clutch.co/", description: "B2B ratings and reviews platform for IT, marketing, and business services firms.", cost: "Free", category: "Industry & B2B" },
  { name: "Manta", url: "https://www.manta.com/claim", description: "Small business directory focused on US companies with millions of monthly visitors.", cost: "Free", category: "Industry & B2B" },
  { name: "ThomasNet", url: "https://www.thomasnet.com/", description: "Industrial and manufacturing supplier directory used for B2B sourcing.", cost: "Free", category: "Industry & B2B" },
  { name: "Kompass", url: "https://www.kompass.com/", description: "Global B2B directory with 60M+ companies across 60 countries.", cost: "Freemium", category: "Industry & B2B" },

  // === Government & Compliance ===
  { name: "SBA.gov (Small Business Administration)", url: "https://www.sba.gov/", description: "Register with the SBA to access federal loans, grants, counseling, and contracting opportunities.", cost: "Free", category: "Government & Compliance" },
  { name: "SCORE Mentorship", url: "https://www.score.org/", description: "Free mentoring and education from experienced business professionals, backed by the SBA.", cost: "Free", category: "Government & Compliance" },
  { name: "Minority Business Development Agency", url: "https://www.mbda.gov/", description: "Federal agency supporting minority-owned businesses with access to capital and contracts.", cost: "Free", category: "Government & Compliance" },
  { name: "Women-Owned Small Business (WOSB) Certification", url: "https://www.sba.gov/federal-contracting/contracting-assistance-programs/women-owned-small-business-federal-contracting-program", description: "Federal certification for women-owned businesses to access set-aside government contracts.", cost: "Free", category: "Government & Compliance" },
  { name: "8(a) Business Development Program", url: "https://www.sba.gov/federal-contracting/contracting-assistance-programs/8a-business-development-program", description: "SBA program helping disadvantaged small businesses compete for federal contracts.", cost: "Free", category: "Government & Compliance" },
  { name: "HUBZone Certification", url: "https://www.sba.gov/federal-contracting/contracting-assistance-programs/hubzone-program", description: "Preference in federal contracting for businesses in Historically Underutilized Business Zones.", cost: "Free", category: "Government & Compliance" },

  // === Data Aggregators ===
  { name: "Infogroup / Data.com", url: "https://www.data.com/", description: "Major data aggregator that feeds business info to hundreds of directories and databases.", cost: "Free", category: "Data Aggregators" },
  { name: "Neustar Localeze", url: "https://www.neustarlocaleze.biz/", description: "Data aggregator powering business listings across search engines, apps, and GPS devices.", cost: "Paid", category: "Data Aggregators" },
  { name: "Foursquare for Business", url: "https://foursquare.com/products/places/", description: "Location data platform that powers business listings across thousands of apps and services.", cost: "Free", category: "Data Aggregators" },
  { name: "Factual (by Foursquare)", url: "https://foursquare.com/products/places/", description: "Location data intelligence used by major apps to display accurate business information.", cost: "Free", category: "Data Aggregators" },
  { name: "Yext", url: "https://www.yext.com/", description: "Centralized listing management that syncs your business info across 200+ directories.", cost: "Paid", category: "Data Aggregators" },

  // === Global ===
  { name: "Europa Pages (Europe)", url: "https://www.europages.co.uk/", description: "European B2B directory connecting buyers and suppliers across 30+ countries.", cost: "Freemium", category: "Global" },
  { name: "Alibaba (Global/Asia)", url: "https://seller.alibaba.com/", description: "World's largest B2B e-commerce platform for manufacturers and wholesalers.", cost: "Freemium", category: "Global" },
  { name: "TradeIndia (India)", url: "https://www.tradeindia.com/", description: "India's largest B2B marketplace connecting manufacturers, suppliers, and exporters.", cost: "Freemium", category: "Global" },
  { name: "Hotfrog (Global)", url: "https://www.hotfrog.com/", description: "International business directory present in 38 countries with local search presence.", cost: "Free", category: "Global" },
  { name: "Cylex (Global)", url: "https://www.cylex.us.com/", description: "Global business directory with presence in over 30 countries, with local SEO benefits.", cost: "Free", category: "Global" },
  { name: "Yell (UK)", url: "https://www.yell.com/", description: "The UK's leading online business directory — the digital Yellow Pages for Britain.", cost: "Freemium", category: "Global" },
  { name: "Yellow Pages (Canada)", url: "https://www.yellowpages.ca/", description: "Canada's most recognized business directory for local search and advertising.", cost: "Freemium", category: "Global" },
  { name: "True Local (Australia)", url: "https://www.truelocal.com.au/", description: "Australia's local business directory with reviews, ratings, and maps.", cost: "Free", category: "Global" },
  { name: "Justdial (India)", url: "https://www.justdial.com/", description: "India's #1 local search engine with 200M+ listings across categories.", cost: "Free", category: "Global" },
  { name: "Cybo (Global)", url: "https://www.cybo.com/", description: "Worldwide business directory with listings in 100+ countries and local SEO benefits.", cost: "Free", category: "Global" },
];
