import { cache } from "react";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import type { BrandAssetConfig } from "@/types/brand";
import type {
  BlogPost,
  CaseStudyItem,
  FaqItem,
  PageDocument,
  RedirectRule,
  ServiceCategoryPillar,
  ServiceItem,
  SiteSettings,
  TeamMember,
  TestimonialItem,
} from "@/types/content";
import type { ThemeConfiguration } from "@/types/theme";
import { db } from "@/lib/database";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";
import { applyOwnerValues } from "@/lib/owner-config";
import { toPublicSiteSettings } from "@/lib/site/public-settings";
import { isProductionEnvironment } from "@/lib/env";
import { isPageDocumentLive } from "@/lib/pages/page-publication";
import { invalidateEdgeRedirectCache } from "@/lib/security/edge-redirect-cache";
import { pathVariants, scheduleCdnPurge } from "@/lib/cache/cdn-revalidate";
import { resolvePricingConfig } from "@/features/pricing/default-pricing";

export { isPageDocumentLive };

/**
 * Phase 38 — public pages and their data stay cached for one day. Every Admin
 * save/publish already clears them at once (revalidateTag / revalidatePath +
 * Netlify CDN purge), so the time limit is only a safety net. Scheduled pages
 * shorten it on their own (see wakeForScheduledPages).
 * Keep in sync with the literal `export const revalidate = 86400` in the routes.
 */
export const PUBLIC_ISR_REVALIDATE_SECONDS = 86400;

export const CACHE_TAGS = {
  settings: "settings",
  theme: "theme",
  brand: "brand",
  cardMotion: "cardMotion",
  pages: "pages",
  services: "services",
  caseStudies: "caseStudies",
  blog: "blog",
  faqs: "faqs",
  team: "team",
  testimonials: "testimonials",
  redirects: "redirects",
} as const;

export type PublicCacheTag = (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS];

const lastKnownGood = new Map<string, unknown>();

/**
 * Build-scoped namespace for the Next data cache (`.next/cache/fetch-cache`
 * locally, the Data Cache on Vercel). Entries survive across builds, and a
 * stale entry is served once (stale-while-revalidate) — so without this an
 * old build's content could leak into a new build: the sitemap listing slugs
 * that the freshly rendered pages 404 on. Inlined per build by next.config.ts.
 */
export const PUBLIC_CACHE_EPOCH = process.env.MONTOLAB_CACHE_EPOCH || "dev";

function isTestRuntime(): boolean {
  return Boolean(process.env.VITEST) || process.env.NODE_ENV === "test";
}

/**
 * Phase 30 — what a public read may fall back to when the database fails.
 *  "outside-production": the bundled seed/template content is only used in local
 *    development, tests and `next build`. In production the error propagates, so
 *    Next.js keeps serving the last good (build-time) page instead of caching
 *    template services, case studies and blog posts for a whole cache period and listing
 *    them in the sitemap.
 *  "always": harmless design defaults (theme, brand, card motion) or empty lists.
 */
export type SeedPolicy = "outside-production" | "always";

/** Marks an error that readWithLastKnownGood already handled (no second DB attempt). */
export class PublicReadError extends Error {
  constructor(readonly key: string, readonly original: unknown) {
    super(`Public content read failed: ${key}`);
    this.name = "PublicReadError";
  }
}

const lastFailureLogAt = new Map<string, number>();

/** One-line, credential-free description for Workers Logs / server logs. */
export function describePublicReadError(err: unknown): string {
  const parts: string[] = [];
  let current: unknown = err;
  for (let depth = 0; current && depth < 3; depth += 1) {
    const e = current as { code?: unknown; message?: unknown; cause?: unknown };
    const code = e.code ? `${String(e.code)}: ` : "";
    parts.push(`${code}${String(e.message ?? current)}`);
    current = e.cause;
  }
  return parts
    .join(" <- ")
    .replace(/postgres(ql)?:\/\/[^\s"']+/gi, "postgresql://***")
    .slice(0, 400);
}

function logPublicReadFailure(key: string, err: unknown): void {
  const now = Date.now();
  if (now - (lastFailureLogAt.get(key) ?? 0) < 60_000) return;
  lastFailureLogAt.set(key, now);
  console.error(`[montolab:public-read] ${key} failed: ${describePublicReadError(err)}`);
}

async function readWithLastKnownGood<T>(
  key: string,
  loader: () => Promise<T>,
  seedFallback: () => T,
  policy: SeedPolicy = "outside-production"
): Promise<T> {
  try {
    const fresh = await loader();
    lastKnownGood.set(key, fresh);
    return fresh;
  } catch (err) {
    if (isTestRuntime()) {
      throw err;
    }
    logPublicReadFailure(key, err);
    return fallbackAfterPublicReadFailure(key, err, seedFallback, policy);
  }
}

/** Exported for tests: last good value, else seed (outside production), else rethrow. */
export function fallbackAfterPublicReadFailure<T>(
  key: string,
  err: unknown,
  seedFallback: () => T,
  policy: SeedPolicy = "outside-production"
): T {
  if (lastKnownGood.has(key)) {
    return lastKnownGood.get(key) as T;
  }
  if (policy === "outside-production" && isProductionEnvironment()) {
    throw new PublicReadError(key, err);
  }
  return seedFallback();
}

function createTaggedCachedReader<T>(
  cacheKey: string,
  tags: PublicCacheTag[],
  loader: () => Promise<T>,
  seedFallback: () => T,
  policy: SeedPolicy = "outside-production"
): () => Promise<T> {
  const nextCached = unstable_cache(
    () => readWithLastKnownGood(cacheKey, loader, seedFallback, policy),
    ["montolab-public-v5", PUBLIC_CACHE_EPOCH, cacheKey],
    {
      revalidate: PUBLIC_ISR_REVALIDATE_SECONDS,
      tags,
    }
  );

  return cache(async () => {
    if (isTestRuntime()) {
      return loader();
    }
    try {
      const value = await nextCached();
      lastKnownGood.set(cacheKey, value);
      return value;
    } catch (err) {
      // Already handled (and logged) inside: do not hit the database a second time.
      if (err instanceof PublicReadError) throw err;
      // The data cache itself failed: read directly.
      return readWithLastKnownGood(cacheKey, loader, seedFallback, policy);
    }
  });
}

const getCachedRawSiteSettings = createTaggedCachedReader<SiteSettings>(
  "site-settings",
  [CACHE_TAGS.settings],
  () => db.getSiteSettings(),
  () => createInitialSeedSnapshot().siteSettings
);

export const getCachedThemeConfig = createTaggedCachedReader<ThemeConfiguration>(
  "theme-config",
  [CACHE_TAGS.theme],
  () => db.getThemeConfig(),
  () => createInitialSeedSnapshot().themeConfig,
  "always"
);

export const getCachedBrandAssets = createTaggedCachedReader<BrandAssetConfig>(
  "brand-assets",
  [CACHE_TAGS.brand],
  () => db.getBrandAssets(),
  () => createInitialSeedSnapshot().brandAssets,
  "always"
);

type CardMotionPayload = Awaited<ReturnType<typeof db.getCardMotion>>;

export const getCachedCardMotion = createTaggedCachedReader<CardMotionPayload>(
  "card-motion",
  [CACHE_TAGS.cardMotion],
  () => db.getCardMotion(),
  () => ({}) as unknown as CardMotionPayload,
  "always"
);

export const getCachedServicePillars = createTaggedCachedReader<
  ServiceCategoryPillar[]
>(
  "service-pillars",
  [CACHE_TAGS.services],
  () => db.getServicePillars(),
  () => createInitialSeedSnapshot().servicePillars
);

export const getCachedPublishedServices = createTaggedCachedReader<
  ServiceItem[]
>(
  "published-services",
  [CACHE_TAGS.services],
  () => db.listServices(true),
  () =>
    createInitialSeedSnapshot().services.filter((s) => s.status === "published")
);

export const getCachedPublishedCaseStudies = createTaggedCachedReader<
  CaseStudyItem[]
>(
  "published-case-studies",
  [CACHE_TAGS.caseStudies],
  () => db.listCaseStudies(true),
  () =>
    createInitialSeedSnapshot().caseStudies.filter(
      (c) => c.status === "published"
    )
);

export const getCachedPublishedBlogPosts = createTaggedCachedReader<BlogPost[]>(
  "published-blog-posts",
  [CACHE_TAGS.blog],
  () => db.listBlogPosts(true),
  () =>
    createInitialSeedSnapshot().blogPosts.filter(
      (p) => p.status === "published"
    )
);

export const getCachedPublishedFaqs = createTaggedCachedReader<FaqItem[]>(
  "published-faqs",
  [CACHE_TAGS.faqs],
  () => db.listFaqs(true),
  () => createInitialSeedSnapshot().faqs.filter((f) => f.isPublished)
);

const getCachedRawPublishedTeamMembers = createTaggedCachedReader<
  TeamMember[]
>(
  "published-team",
  [CACHE_TAGS.team],
  () => db.listTeamMembers(true),
  () => createInitialSeedSnapshot().teamMembers.filter((m) => m.isPublished)
);

export const getCachedSiteSettings = cache(async (): Promise<SiteSettings> => {
  const settings = await getCachedRawSiteSettings();
  const merged = applyOwnerValues(settings, []).settings;
  // Phase 40 (A7): no unfilled {{TOKENS}} in public pages or their data.
  return toPublicSiteSettings(merged, resolvePricingConfig(merged));
});

export const getCachedPublishedTeamMembers = cache(async () => {
  const [members, settings] = await Promise.all([
    getCachedRawPublishedTeamMembers(),
    getCachedRawSiteSettings(),
  ]);
  return applyOwnerValues(settings, members).team;
});

export const getCachedPublishedTestimonials = createTaggedCachedReader<
  TestimonialItem[]
>(
  "published-testimonials",
  [CACHE_TAGS.testimonials],
  () => db.listTestimonials(true),
  () =>
    createInitialSeedSnapshot().testimonials.filter(
      (t) => t.isPublished && t.isAuthorized && t.isVerified
    )
);

const getCachedRawPages = createTaggedCachedReader<PageDocument[]>(
  "all-pages",
  [CACHE_TAGS.pages],
  () => db.listPages(),
  () => createInitialSeedSnapshot().pages
);

/** A scheduled page never goes live earlier than this many seconds after its time. */
const SCHEDULED_WAKE_MIN_SECONDS = 15;

/**
 * Phase 38: seconds until the next scheduled page goes live, when that is sooner
 * than the normal cache period (else null). A few seconds of margin so the
 * re-render happens after the scheduled moment, not just before it.
 */
export function secondsUntilNextScheduledPage(
  pages: readonly PageDocument[],
  nowMs: number = Date.now()
): number | null {
  let next = Number.POSITIVE_INFINITY;
  for (const page of pages) {
    if (page.status !== "scheduled" || !page.scheduledFor) continue;
    const ts = Date.parse(page.scheduledFor);
    if (Number.isFinite(ts) && ts > nowMs && ts < next) next = ts;
  }
  if (!Number.isFinite(next)) return null;
  const seconds = Math.ceil((next - nowMs) / 1000) + 5;
  if (seconds >= PUBLIC_ISR_REVALIDATE_SECONDS) return null;
  return Math.max(SCHEDULED_WAKE_MIN_SECONDS, seconds);
}

/**
 * Phase 38: a page rendered while a scheduled page is waiting is cached only until
 * that page's time (Next.js uses the shortest unstable_cache period of a render as
 * the page's period), so "Scheduled" pages still go live on time with the one-day
 * cache. Keyed by the target time, so it is one tiny cache entry per scheduled time.
 */
async function wakeForScheduledPages(pages: readonly PageDocument[]): Promise<void> {
  if (isTestRuntime()) return;
  const seconds = secondsUntilNextScheduledPage(pages);
  if (seconds === null) return;
  const wakeAt = String(Math.floor((Date.now() + seconds * 1000) / 60_000));
  try {
    await unstable_cache(async () => wakeAt, ["montolab-scheduled-wake", PUBLIC_CACHE_EPOCH, wakeAt], {
      revalidate: seconds,
    })();
  } catch {
    // Outside a Next.js render (scripts, tests): nothing is cached anyway.
  }
}

export const getCachedPages = cache(async (): Promise<PageDocument[]> => {
  const pages = await getCachedRawPages();
  await wakeForScheduledPages(pages);
  return pages;
});

export const getCachedActiveRedirects = createTaggedCachedReader<RedirectRule[]>(
  "active-redirects",
  [CACHE_TAGS.redirects],
  async () => {
    const all = await db.listRedirects();
    return all.filter((r) => r.isActive);
  },
  () => [],
  "always"
);

export const getCachedPageBySlug = cache(
  async (slug: string): Promise<PageDocument | null> => {
    const normalized = slug.trim().toLowerCase();
    const pages = await getCachedPages();
    const match =
      pages.find((p) => p.slug.toLowerCase() === normalized) ?? null;
    return isPageDocumentLive(match) ? match : null;
  }
);

export const getCachedServiceBySlug = cache(
  async (slug: string): Promise<ServiceItem | null> => {
    const normalized = slug.trim().toLowerCase();
    const services = await getCachedPublishedServices();
    return services.find((s) => s.slug.toLowerCase() === normalized) ?? null;
  }
);

export const getCachedCaseStudyBySlug = cache(
  async (slug: string): Promise<CaseStudyItem | null> => {
    const normalized = slug.trim().toLowerCase();
    const items = await getCachedPublishedCaseStudies();
    return items.find((c) => c.slug.toLowerCase() === normalized) ?? null;
  }
);

export const getCachedBlogPostBySlug = cache(
  async (slug: string): Promise<BlogPost | null> => {
    const normalized = slug.trim().toLowerCase();
    const posts = await getCachedPublishedBlogPosts();
    return posts.find((p) => p.slug.toLowerCase() === normalized) ?? null;
  }
);

export function revalidatePublicContent(
  tags: PublicCacheTag[],
  paths: string[] = ["/"]
): void {
  if (tags.includes(CACHE_TAGS.redirects)) {
    invalidateEdgeRedirectCache();
  }
  for (const tag of tags) {
    try {
      revalidateTag(tag);
    } catch {
      // No-op outside Next.js server request context
    }
  }
  for (const p of paths) {
    for (const variant of pathVariants(p)) {
      try {
        revalidatePath(variant);
      } catch {
        // No-op outside Next.js server request context
      }
    }
  }
  scheduleCdnPurge();
}

/** Every route that renders an owner page document (`/[pageSlug]`). */
export function revalidateCustomPagePaths(slug: string): void {
  revalidatePublicContent([CACHE_TAGS.pages], [`/${slug}`, "/sitemap.xml"]);
  try {
    revalidatePath("/[pageSlug]", "page");
  } catch {
    // Standalone tests have no cache context
  }
}

export function revalidateAllPublicContent(): void {
  lastKnownGood.clear();
  invalidateEdgeRedirectCache();
  revalidatePublicContent(Object.values(CACHE_TAGS), [
    "/",
    "/services",
    "/solutions",
    "/case-studies",
    "/work",
    "/blog",
    "/about",
    "/team",
    "/faq",
    "/pricing",
    "/demos",
    "/how-it-works",
    "/contact",
    "/privacy-policy",
    "/terms-of-service",
    "/cookie-policy",
    "/sitemap.xml",
    "/robots.txt",
    "/feed.xml",
    "/rss.xml",
  ]);
  try {
    revalidatePath("/", "layout");
    // Owner-created pages share one dynamic route; refresh all of them too.
    revalidatePath("/[pageSlug]", "page");
  } catch {
    // Standalone tests have no cache context
  }
}
