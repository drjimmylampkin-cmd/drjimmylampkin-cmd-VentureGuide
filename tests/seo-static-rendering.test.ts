import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  getRouteMeta,
  injectRouteMeta,
  normalizeRoutePath,
  ROUTE_META,
} from "../server/static";

const repositoryRoot = process.cwd();
const indexHtml = readFileSync(
  path.join(repositoryRoot, "client/index.html"),
  "utf-8",
);
const sitemapXml = readFileSync(
  path.join(repositoryRoot, "client/public/sitemap.xml"),
  "utf-8",
);
const mainSource = readFileSync(
  path.join(repositoryRoot, "client/src/main.tsx"),
  "utf-8",
);
const pageMetaSource = readFileSync(
  path.join(repositoryRoot, "client/src/hooks/use-page-meta.ts"),
  "utf-8",
);

describe("accessible HTML shell", () => {
  it("allows browser zoom for WCAG 2.2 resize text support", () => {
    const viewport = indexHtml.match(/<meta name="viewport"[^>]*>/)?.[0];

    expect(viewport).toBeDefined();
    expect(viewport).toContain(
      'content="width=device-width, initial-scale=1.0"',
    );
    expect(viewport).not.toMatch(/maximum-scale|user-scalable/);
  });

  it("loads Google Fonts without render-blocking or CSP-unsafe handlers", () => {
    expect(indexHtml).toContain('<link rel="preload" as="style"');
    expect(indexHtml).toContain('id="google-font-stylesheet"');
    expect(indexHtml).toContain('media="print"');
    expect(indexHtml).toContain("<noscript><link rel=\"stylesheet\"");
    expect(indexHtml).not.toContain("onload=");
    expect(indexHtml).not.toContain("Inter:wght@300");
    expect(mainSource).toContain('stylesheet.media = "all"');
    expect(mainSource).toContain(
      'stylesheet.addEventListener("load", activate, { once: true })',
    );
  });
});

describe("server-rendered public route metadata", () => {
  it("serves the sitemap-listed features route with canonical metadata", () => {
    const features = ROUTE_META["/features"];

    expect(features).toMatchObject({
      title: "Features | VentureGuide",
      canonical: "https://ventureguide.com/features",
      h1: "Everything You Need to Launch Your Business",
    });
    expect(getRouteMeta("/features")).toBe(features);
    expect(getRouteMeta("/features/")).toBe(features);
  });

  it("keeps every sitemap URL backed by server route metadata", () => {
    const sitemapUrls = Array.from(
      sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g),
      (match) => match[1],
    );

    expect(sitemapUrls.length).toBeGreaterThan(0);

    for (const sitemapUrl of sitemapUrls) {
      const pathname = new URL(sitemapUrl).pathname;
      expect(ROUTE_META[pathname], sitemapUrl).toBeDefined();
      expect(ROUTE_META[pathname].canonical).toBe(sitemapUrl);
    }
  });

  it("injects one canonical and matching Open Graph URL", () => {
    const rendered = injectRouteMeta(indexHtml, ROUTE_META["/pricing"]);

    expect(rendered.match(/rel="canonical"/g)).toHaveLength(1);
    expect(rendered).toContain(
      '<link rel="canonical" href="https://ventureguide.com/pricing" />',
    );
    expect(rendered).toContain(
      '<meta property="og:url" content="https://ventureguide.com/pricing" />',
    );
    expect(rendered).toContain(
      '<meta property="og:site_name" content="VentureGuide" />',
    );
  });

  it("renders crawlable fallback content visibly inside the React root", () => {
    const rendered = injectRouteMeta(indexHtml, ROUTE_META["/features"]);

    expect(rendered).toContain(
      '<div id="root"><section id="prerender-content"',
    );
    expect(rendered).toContain(
      "<h1 style=\"margin:0;font-size:clamp(2.25rem,5vw,4.5rem);",
    );
    expect(rendered).not.toContain('aria-hidden="true"');
    expect(rendered).not.toContain("left:-9999px");
    expect(rendered).not.toContain("top:-9999px");
  });

  it("normalizes trailing slashes to the canonical route", () => {
    expect(normalizeRoutePath("/")).toBe("/");
    expect(normalizeRoutePath("/features/")).toBe("/features");
    expect(normalizeRoutePath("/pricing///")).toBe("/pricing");
  });

  it("keeps canonical and Open Graph URLs synchronized after SPA navigation", () => {
    expect(pageMetaSource).toContain("setCanonical(meta.canonical)");
    expect(pageMetaSource).toContain(
      'setMetaTag("og:url", meta.canonical, true)',
    );
  });
});
