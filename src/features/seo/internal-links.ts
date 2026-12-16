import type { NavItem, PageSectionBlock, SiteSettings } from "@/types/content";

/**
 * Phase 44 (C5 + C6) — internal links, read from the content itself (no crawl):
 * header menu, footer, header buttons, page sections, article Markdown, plus the
 * links every template adds on its own (list pages link their items, detail
 * pages link back to their list through the breadcrumb).
 *
 * Pure and dependency-free: used by the SEO inspector (orphan pages) and by the
 * editor quality warnings ("no internal links").
 */

const NON_PAGE_PREFIX = /^\/(admin|api|_next|og|og-render|page-preview|uploads)(\/|$)/i;
const FILE_EXT = /\.[a-z0-9]{2,5}$/i;
const IMAGE_KEY = /(image|img|icon|logo|avatar|video|photo|media|poster|src|favicon|background|bg)/i;
const LINK_KEY = /(href|link|url|path|cta|target|destination|to)$/i;

function hostKey(host: string): string {
  return host.toLowerCase().replace(/^www\./, "");
}

/** "/about/", "https://www.montolab.com/about?x#y" -> "/about"; null for external, files and admin. */
export function normalizeInternalPath(href: unknown, siteOrigin: string): string | null {
  if (typeof href !== "string") return null;
  const raw = href.trim();
  if (!raw || raw.startsWith("#") || /^(mailto|tel|javascript|data|sms):/i.test(raw)) return null;
  let pathname: string;
  if (/^https?:\/\//i.test(raw)) {
    try {
      const u = new URL(raw);
      const site = new URL(siteOrigin);
      if (hostKey(u.host) !== hostKey(site.host)) return null;
      pathname = u.pathname;
    } catch {
      return null;
    }
  } else if (raw.startsWith("/") && !raw.startsWith("//")) {
    pathname = raw.split(/[?#]/)[0] || "/";
  } else {
    return null;
  }
  if (/\s/.test(pathname)) return null;
  try {
    pathname = decodeURI(pathname);
  } catch {
    // keep as-is
  }
  pathname = pathname.length > 1 ? pathname.replace(/\/+$/, "") || "/" : "/";
  if (NON_PAGE_PREFIX.test(pathname) || FILE_EXT.test(pathname)) return null;
  return pathname;
}

/** Links inside Markdown / HTML text: [label](/path), <a href="/path">. */
export function textInternalLinks(text: string, siteOrigin: string): string[] {
  const out: string[] = [];
  const s = String(text || "");
  for (const m of s.matchAll(/(?<!!)\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) {
    const p = normalizeInternalPath(m[1], siteOrigin);
    if (p) out.push(p);
  }
  for (const m of s.matchAll(/href\s*=\s*["']([^"']+)["']/gi)) {
    const p = normalizeInternalPath(m[1], siteOrigin);
    if (p) out.push(p);
  }
  return out;
}

/** Deep walk of a section config: link fields plus links inside long text. */
export function valueInternalLinks(value: unknown, siteOrigin: string, key = "", depth = 0, out: string[] = []): string[] {
  if (depth > 8 || value == null) return out;
  if (typeof value === "string") {
    if (IMAGE_KEY.test(key)) return out;
    if (LINK_KEY.test(key)) {
      const p = normalizeInternalPath(value, siteOrigin);
      if (p) out.push(p);
    } else if (value.length > 3 && /\]\(|href=/i.test(value)) {
      out.push(...textInternalLinks(value, siteOrigin));
    }
    return out;
  }
  if (Array.isArray(value)) {
    for (const v of value) valueInternalLinks(v, siteOrigin, key, depth + 1, out);
    return out;
  }
  if (typeof value === "object") {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) valueInternalLinks(v, siteOrigin, k, depth + 1, out);
  }
  return out;
}

/** Visible sections only (hidden / removed sections link nowhere). */
export function sectionsInternalLinks(sections: readonly PageSectionBlock[] | null | undefined, siteOrigin: string): string[] {
  const out: string[] = [];
  for (const s of sections ?? []) {
    if (!s || s.isVisible === false || (s.config as { removed?: unknown } | undefined)?.removed === true) continue;
    valueInternalLinks(s.config ?? {}, siteOrigin, "", 0, out);
  }
  return out;
}

function navHrefs(items: readonly NavItem[] | undefined, out: string[] = []): string[] {
  for (const item of items ?? []) {
    if (!item || item.isVisible === false) continue;
    if (item.href) out.push(item.href);
    navHrefs(item.children, out);
  }
  return out;
}

export interface LinkGraphInput {
  siteOrigin: string;
  settings: Pick<SiteSettings, "navigation" | "footerLinks" | "primaryCtaHref" | "secondaryCtaHref">;
  /** Live pages (home, built-in, created pages) with their live sections. */
  pages: { path: string; sections: readonly PageSectionBlock[] }[];
  blogPosts: { path: string; markdown: string }[];
  services: { path: string; ctaHref?: string | null }[];
  caseStudies: { path: string; relatedServiceSlugs?: readonly string[] }[];
}

/** Inbound links per public path: target -> set of source labels ("Header menu", "/about", …). */
export function buildInboundLinkMap(input: LinkGraphInput): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  const add = (target: unknown, source: string, sourcePath?: string) => {
    const p = normalizeInternalPath(target, input.siteOrigin);
    if (!p || (sourcePath && p === sourcePath)) return;
    const set = map.get(p) ?? new Set<string>();
    set.add(source);
    map.set(p, set);
  };
  const { settings } = input;
  for (const h of navHrefs(settings.navigation)) add(h, "Header menu");
  for (const col of ["services", "company", "legal"] as const) for (const h of navHrefs(settings.footerLinks?.[col])) add(h, "Footer");
  add(settings.primaryCtaHref, "Header button");
  add(settings.secondaryCtaHref, "Header button");
  add("/contact", "Header button"); // the header always shows the contact button
  for (const page of input.pages) for (const h of sectionsInternalLinks(page.sections, input.siteOrigin)) add(h, page.path, page.path);
  for (const post of input.blogPosts) {
    for (const h of textInternalLinks(post.markdown, input.siteOrigin)) add(h, post.path, post.path);
    add("/blog", `${post.path} (breadcrumb)`, post.path);
    add(post.path, "/blog (list)");
  }
  for (const svc of input.services) {
    add(svc.ctaHref, svc.path, svc.path);
    add("/services", `${svc.path} (breadcrumb)`, svc.path);
    add(svc.path, "/services (list)");
  }
  for (const cs of input.caseStudies) {
    for (const slug of cs.relatedServiceSlugs ?? []) add(`/services/${slug}`, cs.path, cs.path);
    add("/case-studies", `${cs.path} (breadcrumb)`, cs.path);
    add(cs.path, "/case-studies (list)");
  }
  return map;
}
