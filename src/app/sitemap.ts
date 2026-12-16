import type { MetadataRoute } from "next";
import { getCanonicalSiteUrl } from "@/features/seo/json-ld";
import {
  getCachedPages,
  getCachedPublishedBlogPosts,
  getCachedPublishedCaseStudies,
  getCachedPublishedFaqs,
  getCachedPublishedServices,
  getCachedPublishedTeamMembers,
} from "@/lib/cache/public-cache";
import { isCustomPageSlug } from "@/features/pages/custom-pages";
import { isPageDocumentLive } from "@/lib/pages/page-publication";
import { pageSitemapDate } from "@/lib/pages/page-live-stamp";

/**
 * One-day cache (Phase 38). Every Admin publish/unpublish revalidates
 * /sitemap.xml at once, and getCachedPages() shortens this period to the next
 * scheduled page's time (Phase 38 wake), so scheduled pages appear on time.
 */
export const revalidate = 86400;

/**
 * Phase 43 (C2): built-in index pages that are only worth listing when they show
 * real items (an empty list page is thin content). /team is a 404 without members.
 */
export const LIST_ROUTE_NEEDS: Readonly<Record<string, "services" | "caseStudies" | "blogPosts" | "faqs" | "team">> = Object.freeze({
  "/services": "services",
  "/case-studies": "caseStudies",
  "/blog": "blogPosts",
  "/faq": "faqs",
  "/team": "team",
});

const STATIC_PUBLIC_ROUTES: {
  path: string;
  priority: number;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
}[] = [
  { path: "/", priority: 1.0, changeFrequency: "weekly" },
  { path: "/services", priority: 0.9, changeFrequency: "weekly" },
  { path: "/pricing", priority: 0.85, changeFrequency: "monthly" },
  { path: "/solutions", priority: 0.85, changeFrequency: "weekly" },
  { path: "/how-it-works", priority: 0.85, changeFrequency: "monthly" },
  { path: "/demos", priority: 0.9, changeFrequency: "weekly" },
  { path: "/case-studies", priority: 0.85, changeFrequency: "weekly" },
  { path: "/blog", priority: 0.8, changeFrequency: "weekly" },
  { path: "/about", priority: 0.75, changeFrequency: "monthly" },
  { path: "/team", priority: 0.7, changeFrequency: "monthly" },
  { path: "/faq", priority: 0.75, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.9, changeFrequency: "monthly" },
  { path: "/privacy-policy", priority: 0.3, changeFrequency: "yearly" },
  { path: "/terms-of-service", priority: 0.3, changeFrequency: "yearly" },
  { path: "/cookie-policy", priority: 0.3, changeFrequency: "yearly" },
];

/** Only list the page's own URL. Alternate/external canonicals require manual review. */
function isSelfCanonical(override: string | null | undefined, url: string, baseUrl: string): boolean {
  if (!override?.trim()) return true;
  try {
    const parsed = new URL(override.trim(), `${baseUrl}/`);
    const expected = new URL(url);
    if (!["https:", "http:"].includes(parsed.protocol) || parsed.username || parsed.password || parsed.search || parsed.hash) return false;
    const path = (value: string) => value.replace(/\/+$/, "") || "/";
    return parsed.origin === expected.origin && path(parsed.pathname) === path(expected.pathname);
  } catch { return false; }
}

function validDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed : undefined;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getCanonicalSiteUrl();

  const [pages, services, caseStudies, blogPosts, teamMembers, faqs] = await Promise.all([
    getCachedPages(),
    getCachedPublishedServices(),
    getCachedPublishedCaseStudies(),
    getCachedPublishedBlogPosts(),
    getCachedPublishedTeamMembers(),
    getCachedPublishedFaqs().catch(() => [] as unknown[]),
  ]);
  // Phase 40 (A8) + Phase 43 (C2): list pages need real items.
  const counts = {
    services: Array.isArray(services) ? services.length : 0,
    caseStudies: Array.isArray(caseStudies) ? caseStudies.length : 0,
    blogPosts: Array.isArray(blogPosts) ? blogPosts.length : 0,
    faqs: Array.isArray(faqs) ? faqs.length : 0,
    team: Array.isArray(teamMembers) ? teamMembers.length : 0,
  };

  const pagesBySlug = new Map<string, (typeof pages)[number]>();
  for (const page of pages) {
    const key = page.slug.toLowerCase();
    if (!pagesBySlug.has(key)) pagesBySlug.set(key, page);
  }
  const entries: MetadataRoute.Sitemap = [];
  const seen = new Set<string>();
  const add = (url: string, canonical: string | null | undefined, updatedAt: string | undefined,
               changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"], priority: number) => {
    if (seen.has(url) || !isSelfCanonical(canonical, url, baseUrl)) return;
    seen.add(url);
    const lastModified = validDate(updatedAt);
    entries.push({ url, ...(lastModified ? { lastModified } : {}), changeFrequency, priority });
  };

  for (const route of STATIC_PUBLIC_ROUTES) {
    const slug = route.path === "/" ? "home" : route.path.slice(1);
    const page = pagesBySlug.get(slug.toLowerCase());
    // Built-in pages are always online (Phase 35): the LIVE document decides noindex/canonical.
    if (page?.seo?.noIndex) continue;
    const need = LIST_ROUTE_NEEDS[route.path];
    if (need && counts[need] === 0) continue;
    const url = `${baseUrl}${route.path === "/" ? "" : route.path}`;
    add(url, page?.seo?.canonicalUrl, pageSitemapDate(page), route.changeFrequency, route.priority);
  }
  // Owner-created pages (Theme editor → New page), e.g. /projects.
  for (const page of pages) {
    if (!isCustomPageSlug(page.slug) || !isPageDocumentLive(page) || page.seo?.noIndex) continue;
    if (!page.sections?.length) continue;
    add(`${baseUrl}/${page.slug}`, page.seo?.canonicalUrl, pageSitemapDate(page), "monthly", 0.8);
  }
  const serviceSlugs = new Set<string>();
  for (const svc of services) {
    if (!svc.slug?.trim() || serviceSlugs.has(svc.slug.toLowerCase())) continue;
    serviceSlugs.add(svc.slug.toLowerCase());
    if (svc.seo?.noIndex) continue;
    add(`${baseUrl}/services/${encodeURIComponent(svc.slug)}`, svc.seo?.canonicalUrl, svc.updatedAt, "monthly", svc.isFlagshipPriority ? 0.88 : 0.78);
  }
  const studySlugs = new Set<string>();
  for (const cs of caseStudies) {
    if (!cs.slug?.trim() || studySlugs.has(cs.slug.toLowerCase())) continue;
    studySlugs.add(cs.slug.toLowerCase());
    if (cs.seo?.noIndex) continue;
    add(`${baseUrl}/case-studies/${encodeURIComponent(cs.slug)}`, cs.seo?.canonicalUrl, cs.updatedAt, "monthly", 0.8);
  }
  const postSlugs = new Set<string>();
  for (const post of blogPosts) {
    if (!post.slug?.trim() || postSlugs.has(post.slug.toLowerCase())) continue;
    postSlugs.add(post.slug.toLowerCase());
    if (post.seo?.noIndex) continue;
    add(`${baseUrl}/blog/${encodeURIComponent(post.slug)}`, post.seo?.canonicalUrl, post.updatedAt, "monthly", 0.76);
  }

  return entries;
}
