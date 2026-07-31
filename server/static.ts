import express, { type Express } from "express";
import fs from "fs";
import path from "path";

interface RouteMetaBase {
  title: string;
  description: string;
  ogTitle?: string;
  /** Absolute canonical URL for the route; omitted for the 404 fallback. */
  canonical?: string;
  h1: string;
  body: string;
}

export interface RouteMeta extends RouteMetaBase {
  canonical?: string;
}

type PublicRouteMeta = RouteMetaBase & { canonical: string };

const SITE_URL = "https://ventureguide.com";

const ROUTE_META_INPUT: Record<string, RouteMetaBase> = {
  "/": {
    canonical: "https://ventureguide.com/",
    title: "VentureGuide | Launch Your Business with Confidence",
    description:
      "A comprehensive guide to starting your business in any US state. Step-by-step formation, compliance, and funding resources.",
    h1: "Launch Your Business with Confidence",
    body: "VentureGuide walks entrepreneurs through every step of starting a business: choosing a structure, selecting a state, preparing compliance requirements, setting up an online presence, and connecting with funding. Start for free — no credit card required.",
  },
  "/features": {
    canonical: "https://ventureguide.com/features",
    title: "Features | VentureGuide",
    description:
      "Explore VentureGuide's full feature set: guided business formation wizard, AI name generator, document templates, compliance calendars, funding directory, and AI-powered assistant.",
    h1: "Everything You Need to Launch Your Business",
    body: "VentureGuide offers a 10-step formation wizard, AI business name generator, 15+ document templates, state-specific compliance calendars, 100+ funding options, and an AI chatbot — all in one platform for U.S. entrepreneurs.",
  },
  "/pricing": {
    canonical: "https://ventureguide.com/pricing",
    title: "Pricing | VentureGuide",
    description:
      "VentureGuide is free to start. Upgrade to Pro for $9/month to unlock the full formation wizard, funding directory, all document templates, unlimited name generation, and advanced compliance tools.",
    h1: "Simple, Transparent Pricing",
    body: "Start for free with core formation guidance, a business name generator, compliance information, and basic document templates. Upgrade to VentureGuide Pro for $9/month to unlock the 10-step formation wizard, 100+ funding options, the full document library, unlimited AI name generation, and advanced checklist items.",
  },
  "/resources": {
    canonical: "https://ventureguide.com/resources",
    title: "Business Resources | VentureGuide",
    description:
      "Curated business resources, guides, and educational content for entrepreneurs starting and running a business in the United States.",
    h1: "Business Resources for Entrepreneurs",
    body: "Explore our curated library of business resources covering entity formation, tax basics, licensing, hiring, marketing, and more. Whether you're just starting out or looking to grow, VentureGuide's resource directory connects you with authoritative guides and tools.",
  },
  "/compliance": {
    canonical: "https://ventureguide.com/compliance",
    title: "Business Compliance | VentureGuide",
    description:
      "State-specific compliance information, filing fees, annual report deadlines, and regulatory requirements for all 50 US states.",
    h1: "Business Compliance by State",
    body: "Stay compliant with state-specific filing requirements, annual report deadlines, registered agent rules, and licensing obligations. VentureGuide covers all 50 US states with up-to-date fee data and compliance calendars so your business stays in good standing.",
  },
  "/documents": {
    canonical: "https://ventureguide.com/documents",
    title: "Business Document Templates | VentureGuide",
    description:
      "15+ ready-to-use business document templates covering formation, contracts, operations, and finance. Free templates available; full library with Pro.",
    h1: "Business Document Templates",
    body: "Download professionally structured business document templates including operating agreements, non-disclosure agreements, client contracts, invoices, and more. Basic templates are free. Upgrade to Pro for access to the full library of 15+ formation, contract, operations, and finance documents.",
  },
  "/tools/name-generator": {
    canonical: "https://ventureguide.com/tools/name-generator",
    title: "AI Business Name Generator | VentureGuide",
    description:
      "Generate creative, available business names using AI. Free daily suggestions; unlimited name generation with VentureGuide Pro.",
    h1: "AI Business Name Generator",
    body: "Find the perfect name for your business with our AI-powered name generator. Enter keywords, your industry, or a description of your business and get a list of creative, brandable name suggestions. Free users get daily suggestions; Pro users enjoy unlimited generation.",
  },
  "/checklist": {
    canonical: "https://ventureguide.com/checklist",
    title: "Post-Formation Checklist | VentureGuide",
    description:
      "A structured post-formation checklist covering legal, financial, and growth tasks every new business should complete after formation.",
    h1: "Post-Formation Business Checklist",
    body: "Don't miss a step after forming your business. VentureGuide's post-formation checklist guides you through opening a business bank account, obtaining an EIN, registering for state taxes, setting up accounting, purchasing business insurance, and building your online presence.",
  },
  "/partners": {
    canonical: "https://ventureguide.com/partners",
    title: "Business Service Partners | VentureGuide",
    description:
      "Recommended business service partners for domain registration, email, web hosting, banking, and more — curated for new business owners.",
    h1: "Recommended Business Service Partners",
    body: "VentureGuide partners with trusted service providers to help you set up every aspect of your new business. Find recommended providers for domain registration, business email, web hosting, business banking, payroll, and more — all vetted for small business needs.",
  },
  "/login": {
    canonical: "https://ventureguide.com/login",
    title: "Sign In | VentureGuide",
    description: "Sign in to your VentureGuide account to access your saved business formation progress, documents, and dashboard.",
    h1: "Sign In to VentureGuide",
    body: "Sign in to your VentureGuide account to continue your business formation, access saved documents, view your post-formation checklist, and manage your Pro subscription.",
  },
  "/register": {
    canonical: "https://ventureguide.com/register",
    title: "Create an Account | VentureGuide",
    description: "Create a free VentureGuide account to save your business formation progress, access document templates, and track compliance.",
    h1: "Create Your Free Account",
    body: "Join VentureGuide to save your business formation progress across sessions, access document templates, track your compliance calendar, and upgrade to Pro when you're ready for the full formation experience.",
  },
  "/forgot-password": {
    canonical: "https://ventureguide.com/forgot-password",
    title: "Reset Password | VentureGuide",
    description: "Reset your VentureGuide account password.",
    h1: "Reset Your Password",
    body: "Enter your account email address and we will send you a link to reset your VentureGuide password.",
  },
  "/reset-password": {
    canonical: "https://ventureguide.com/reset-password",
    title: "Set New Password | VentureGuide",
    description: "Set a new password for your VentureGuide account.",
    h1: "Set a New Password",
    body: "Enter a new password for your VentureGuide account.",
  },
  "/privacy": {
    canonical: "https://ventureguide.com/privacy",
    title: "Privacy Policy | VentureGuide",
    description: "Read VentureGuide's privacy policy to learn how we collect, use, and protect your personal information.",
    h1: "Privacy Policy",
    body: "This Privacy Policy describes how VentureGuide collects, uses, and shares information about you when you use our website and services.",
  },
  "/terms": {
    canonical: "https://ventureguide.com/terms",
    title: "Terms of Service | VentureGuide",
    description: "Read VentureGuide's terms of service governing your use of the platform.",
    h1: "Terms of Service",
    body: "These Terms of Service govern your access to and use of VentureGuide's website and services. By using VentureGuide, you agree to these terms.",
  },
  "/acceptable-use": {
    canonical: "https://ventureguide.com/acceptable-use",
    title: "Acceptable Use Policy | VentureGuide",
    description: "Read VentureGuide's acceptable use policy outlining prohibited activities and responsible use of the platform.",
    h1: "Acceptable Use Policy",
    body: "This Acceptable Use Policy describes the activities that are prohibited when using VentureGuide's website and services.",
  },
  "/guide": {
    canonical: "https://ventureguide.com/guide",
    title: "Business Formation Wizard | VentureGuide Pro",
    description:
      "The VentureGuide 10-step formation wizard guides Pro users through naming, state selection, compliance preparation, email, web presence, directory setup, and banking.",
    h1: "Business Formation Wizard",
    body: "The VentureGuide formation wizard is a 10-step guided experience for Pro subscribers that walks you through every decision needed to form and launch your business — from choosing a legal structure and state to setting up banking and online presence.",
  },
  "/formation": {
    canonical: "https://ventureguide.com/formation",
    title: "Business Formation Wizard | VentureGuide Pro",
    description:
      "The VentureGuide 10-step formation wizard guides Pro users through naming, state selection, compliance preparation, email, web presence, directory setup, and banking.",
    h1: "Business Formation Wizard",
    body: "The VentureGuide formation wizard is a 10-step guided experience for Pro subscribers that walks you through every decision needed to form and launch your business — from choosing a legal structure and state to setting up banking and online presence.",
  },
  "/funding": {
    canonical: "https://ventureguide.com/funding",
    title: "Funding Directory | VentureGuide Pro",
    description:
      "Browse 100+ funding options including grants, loans, investors, and SBDC resources curated for new and growing businesses. Available with VentureGuide Pro.",
    h1: "Business Funding Directory",
    body: "VentureGuide Pro includes access to 100+ curated funding options: small business grants, SBA loans, angel investors, SBDC resources, and banking partners. Filter by funding type, industry, and state to find the right capital source for your business.",
  },
  "/dashboard": {
    canonical: "https://ventureguide.com/dashboard",
    title: "Dashboard | VentureGuide",
    description: "Your VentureGuide dashboard — view saved formation progress, documents, and account settings.",
    h1: "Your Dashboard",
    body: "Access your saved business formation progress, generated documents, compliance calendar, and account settings from your VentureGuide dashboard.",
  },
  "/admin": {
    canonical: "https://ventureguide.com/admin",
    title: "Admin | VentureGuide",
    description: "VentureGuide administration panel.",
    h1: "Administration",
    body: "VentureGuide administration panel. Restricted to authorized users.",
  },
  "/ui-kit": {
    canonical: "https://ventureguide.com/ui-kit",
    title: "UI Kit | VentureGuide",
    description: "VentureGuide UI component reference.",
    h1: "UI Kit",
    body: "VentureGuide design system and UI component library reference.",
  },
};

function canonicalForPath(routePath: string): string {
  return routePath === "/" ? `${SITE_URL}/` : `${SITE_URL}${routePath}`;
}

export const ROUTE_META: Record<string, PublicRouteMeta> = Object.fromEntries(
  Object.entries(ROUTE_META_INPUT).map(([routePath, meta]) => [
    routePath,
    { ...meta, canonical: canonicalForPath(routePath) },
  ]),
);

const PUBLIC_ROUTES = new Set(Object.keys(ROUTE_META));

function buildStaticSection(meta: RouteMeta): string {
  return `<section id="prerender-content" style="box-sizing:border-box;max-width:72rem;margin:0 auto;padding:6rem 1.5rem 3rem;color:#0f172a;font-family:Inter,ui-sans-serif,system-ui,sans-serif">
    <h1 style="margin:0;font-size:clamp(2.25rem,5vw,4.5rem);line-height:1.05;letter-spacing:-0.035em">${escapeHtml(meta.h1)}</h1>
    <p style="max-width:48rem;margin:1.5rem 0 0;color:#475569;font-size:1.125rem;line-height:1.75">${escapeHtml(meta.body)}</p>
  </section>`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function injectRouteMeta(html: string, meta: RouteMeta): string {
  const ogTitle = meta.ogTitle ?? meta.title;

  let result = html
    .replace(
      /<title>[^<]*<\/title>/,
      `<title>${escapeHtml(meta.title)}</title>`,
    )
    .replace(
      /<meta name="description"[^>]*>/,
      `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    )
    .replace(
      /<meta property="og:title"[^>]*>/,
      `<meta property="og:title" content="${escapeHtml(ogTitle)}" />`,
    )
    .replace(
      /<meta property="og:description"[^>]*>/,
      `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    )
    .replace(
      /<meta name="twitter:title"[^>]*>/,
      `<meta name="twitter:title" content="${escapeHtml(ogTitle)}" />`,
    )
    .replace(
      /<meta name="twitter:description"[^>]*>/,
      `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    );

  if (meta.canonical) {
    result = result
      .replace(
        /<link rel="canonical"[^>]*>/,
        `<link rel="canonical" href="${escapeHtml(meta.canonical)}" />`,
      )
      .replace(
        /<meta property="og:url"[^>]*>/,
        `<meta property="og:url" content="${escapeHtml(meta.canonical)}" />`,
      );
  } else {
    // Routes without a canonical URL (for example the 404 response) must not
    // advertise one, so the tags are removed rather than re-inserted.
    result = result
      .replace(/\s*<link rel="canonical"[^>]*>/, "")
      .replace(/\s*<meta property="og:url"[^>]*>/, "");
  }

  result = result.replace(
    `<div id="root"></div>`,
    `<div id="root">${buildStaticSection(meta)}</div>`,
  );

  return result;
}

export const NOT_FOUND_META: RouteMeta = {
  title: "Page Not Found | VentureGuide",
  description: "The page you requested could not be found. Return to VentureGuide to explore business formation, compliance, funding, and document resources.",
  h1: "Page Not Found",
  body: "The page you requested could not be found. Return to the VentureGuide home page to explore business formation guidance, compliance tools, funding resources, and document templates.",
};

/** Renders the 404 shell: real HTML, no canonical URL, no og:url. */
export function renderNotFoundHtml(baseHtml: string): string {
  return injectRouteMeta(baseHtml, NOT_FOUND_META);
}

export function normalizeRoutePath(pathname: string): string {
  if (pathname === "/") return "/";

  const normalized = pathname.replace(/\/+$/, "");
  return normalized || "/";
}

export function getRouteMeta(pathname: string): RouteMeta | undefined {
  const normalizedPath = normalizeRoutePath(pathname);
  return PUBLIC_ROUTES.has(normalizedPath)
    ? ROUTE_META[normalizedPath]
    : undefined;
}

export function serveStatic(app: Express, distPathOverride?: string) {
  const distPath = distPathOverride ?? path.resolve(__dirname, "public");
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  const indexHtmlPath = path.resolve(distPath, "index.html");
  const baseHtml = fs.readFileSync(indexHtmlPath, "utf-8");

  app.use(express.static(distPath));

  app.use("*", (req, res) => {
    // Inside a wildcard mount `req.path` is always "/", so the requested route
    // has to be read from the original URL.
    const requestedPath = req.originalUrl.split("?")[0].split("#")[0];
    const meta = getRouteMeta(requestedPath);

    if (meta) {
      return res
        .status(200)
        .set("Content-Type", "text/html")
        .send(injectRouteMeta(baseHtml, meta));
    }

    res
      .status(404)
      .set("Content-Type", "text/html")
      .set("X-Robots-Tag", "noindex")
      .send(renderNotFoundHtml(baseHtml));
  });
}
