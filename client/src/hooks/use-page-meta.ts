import { useEffect } from "react";

interface PageMeta {
  title?: string;
  description?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  canonical?: string;
}

const BASE_TITLE = "VentureGuide";

function setMetaTag(property: string, content: string, isOg = false): void {
  const attr = isOg ? "property" : "name";
  let el = document.querySelector(`meta[${attr}="${property}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, property);
    document.head.appendChild(el);
  }
  el.content = content;
}

function setCanonical(href: string): void {
  let el = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement("link");
    el.rel = "canonical";
    document.head.appendChild(el);
  }
  el.href = href;
}

export function usePageMeta(meta: PageMeta): void {
  useEffect(() => {
    const prevTitle = document.title;

    if (meta.title) {
      document.title = `${meta.title} | ${BASE_TITLE}`;
    }

    if (meta.description) {
      setMetaTag("description", meta.description);
    }

    if (meta.ogTitle ?? meta.title) {
      setMetaTag("og:title", (meta.ogTitle ?? meta.title)!, true);
      setMetaTag("twitter:title", (meta.ogTitle ?? meta.title)!);
    }

    if (meta.ogDescription ?? meta.description) {
      setMetaTag("og:description", (meta.ogDescription ?? meta.description)!, true);
      setMetaTag("twitter:description", (meta.ogDescription ?? meta.description)!);
    }

    if (meta.ogImage) {
      setMetaTag("og:image", meta.ogImage, true);
      setMetaTag("twitter:image", meta.ogImage);
    }

    if (meta.canonical) {
      setCanonical(meta.canonical);
      setMetaTag("og:url", meta.canonical, true);
    }

    return () => {
      document.title = prevTitle;
    };
  }, [meta.title, meta.description, meta.ogTitle, meta.ogDescription, meta.ogImage, meta.canonical]);
}
