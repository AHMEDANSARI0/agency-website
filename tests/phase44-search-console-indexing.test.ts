import { describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";

const { kv } = vi.hoisted(() => ({ kv: new Map<string, unknown>() }));
vi.mock("@/lib/database", () => ({
  db: {
    getAdminKvRecord: vi.fn(async (key: string) => kv.get(key) ?? null),
    saveAdminKvRecord: vi.fn(async (key: string, value: unknown) => void kv.set(key, value)),
  },
}));

import {
  REQUEST_INDEXING_STEPS,
  indexingChecklistItems,
  normalizeChecklistState,
  sanitizeVerificationToken,
  verificationMetadata,
} from "@/lib/seo/search-console";
import { addPageLinks, pageLinkPlacement } from "@/features/pages/custom-pages";
import {
  buildInboundLinkMap,
  normalizeInternalPath,
  sectionsInternalLinks,
  textInternalLinks,
} from "@/features/seo/internal-links";
import {
  MIN_REAL_WORDS,
  countRealWords,
  evaluateIndexQuality,
  markdownContentStats,
  sectionsContentStats,
  type IndexQualityInput,
} from "@/lib/seo/index-quality";
import { breadcrumbTrail, containsRatingClaims, faqsForSchema, innerPageStructuredData } from "@/features/seo/page-structured-data";
import { buildOrganizationAndWebsiteJsonLd } from "@/features/seo/json-ld";
import {
  isMonitorResult,
  isMonitorStale,
  mergeMonitorRecord,
  monitorAgeDays,
  nextStartOffset,
  normalizeSiteOrigin,
  runSitemapMonitor,
  MONITOR_HISTORY_LIMIT,
} from "../scripts/quality/sitemap-monitor-core.mjs";
import { monitorSecretMatches, readSitemapMonitor, saveSitemapMonitorRun, sitemapMonitorStatus, type SitemapMonitorRun } from "@/lib/seo/sitemap-monitor";
import { ADMIN_KV_KEYS } from "@/lib/database/repositories/config-repository";
import type { PageSectionBlock, SiteSettings } from "@/types/content";

const ORIGIN = "https://www.montolab.com";
const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

function settings(partial: Partial<SiteSettings> = {}): SiteSettings {
  return {
    navigation: [{ id: "n1", label: "Services", href: "/services", isVisible: true, order: 1 }],
    footerLinks: { services: [], company: [{ id: "f1", label: "About", href: "/about", isVisible: true, order: 1 }], legal: [] },
    primaryCtaHref: "/contact",
    secondaryCtaHref: "/pricing",
    ...partial,
  } as unknown as SiteSettings;
}

function section(type: string, config: Record<string, unknown> = {}, extra: Partial<PageSectionBlock> = {}): PageSectionBlock {
  return { id: `${type}_1`, type: type as PageSectionBlock["type"], title: "", isVisible: true, order: 1, config, ...extra };
}

// ---------------------------------------------------------------------------
describe("C4 — Search Console verification + checklist", () => {
  it("accepts a bare token or the whole meta tag; empty -> ''; junk -> null", () => {
    expect(sanitizeVerificationToken("abcDEF123_-xyz")).toBe("abcDEF123_-xyz");
    expect(sanitizeVerificationToken('<meta name="google-site-verification" content="Tok_en-12345678" />')).toBe("Tok_en-12345678");
    expect(sanitizeVerificationToken("  ")).toBe("");
    expect(sanitizeVerificationToken(null)).toBe("");
    expect(sanitizeVerificationToken("short")).toBeNull();
    expect(sanitizeVerificationToken('"><script>alert(1)</script>')).toBeNull();
  });

  it("verification metadata only when a token is set (Bing as msvalidate.01)", () => {
    expect(verificationMetadata({ searchConsole: {} })).toBeUndefined();
    expect(verificationMetadata(null)).toBeUndefined();
    expect(verificationMetadata({ searchConsole: { googleSiteVerification: "googleToken123" } })).toEqual({ google: "googleToken123" });
    expect(verificationMetadata({ searchConsole: { googleSiteVerification: "bad token!", bingSiteVerification: "BING1234ABCD" } })).toEqual({
      other: { "msvalidate.01": "BING1234ABCD" },
    });
  });

  it("checklist items are fixed; stored state keeps only known, done items", () => {
    const items = indexingChecklistItems(ORIGIN);
    expect(items.map((i) => i.id)).toEqual(["verify_domain", "submit_sitemap", "inspect_key_urls", "bing_import"]);
    expect(JSON.stringify(items)).toContain(`${ORIGIN}/sitemap.xml`);
    const ids = items.map((i) => i.id);
    expect(normalizeChecklistState(null, ids)).toEqual({ items: {} });
    const state = normalizeChecklistState(
      { items: { verify_domain: { done: true, at: "2026-11-01", by: "a@b.c" }, submit_sitemap: { done: false }, hacker: { done: true } } },
      ids
    );
    expect(Object.keys(state.items)).toEqual(["verify_domain"]);
  });

  it("request-indexing steps mention URL Inspection and the limited quota", () => {
    expect(REQUEST_INDEXING_STEPS.join(" ")).toMatch(/URL Inspection/);
    expect(REQUEST_INDEXING_STEPS.join(" ")).toMatch(/Request indexing/);
    expect(REQUEST_INDEXING_STEPS.join(" ")).toMatch(/quota/);
  });

  it("checklist + monitor records are admin-only kv keys; layout spreads verification", () => {
    expect(ADMIN_KV_KEYS).toEqual(expect.arrayContaining(["seo_indexing_checklist", "sitemap_monitor"]));
    expect(read("src/app/layout.tsx")).toMatch(/verificationMetadata/);
    const route = read("src/app/api/admin/seo/search-console/route.ts");
    expect(route).toMatch(/seo:manage/);
    expect(route).toMatch(/saveSiteSettingsDraft/);
  });

  it("publish flows show the request-indexing notice (pages, builder, CMS)", () => {
    expect(read("src/features/admin/pages/PagesManagerClient.tsx")).toMatch(/<PublishedIndexingNotice/);
    expect(read("src/features/admin/builder/PageBuilderShell.tsx")).toMatch(/<PublishedIndexingNotice/);
    expect(read("src/features/admin/CmsWorkspaceClient.tsx")).toMatch(/<PublishedIndexingNotice/);
    expect(read("src/features/admin/seo/PublishedIndexingNotice.tsx")).toMatch(/Copy URL/);
  });
});

// ---------------------------------------------------------------------------
describe("C5 — internal links (menu / footer offer, orphan pages)", () => {
  it("pageLinkPlacement finds header, nested and footer links", () => {
    const s = settings({
      navigation: [{ id: "n", label: "More", href: "/more", isVisible: true, order: 1, children: [{ id: "c", label: "Projects", href: "/projects", isVisible: true, order: 1 }] }],
    } as Partial<SiteSettings>);
    expect(pageLinkPlacement(s, "/projects")).toEqual({ header: true, footer: false });
    expect(pageLinkPlacement(s, "/about")).toEqual({ header: false, footer: true });
    expect(pageLinkPlacement(s, "/nothing")).toEqual({ header: false, footer: false });
  });

  it("addPageLinks adds only what is missing and is idempotent", () => {
    const s = settings();
    const once = addPageLinks(s, "projects", "Projects", { header: true, footer: true });
    expect(pageLinkPlacement(once, "/projects")).toEqual({ header: true, footer: true });
    expect(once.navigation).toHaveLength(2);
    expect(once.footerLinks.company).toHaveLength(2);
    expect(once.navigation[1]).toMatchObject({ label: "Projects", href: "/projects", isVisible: true, order: 2 });
    const twice = addPageLinks(once, "projects", "Projects", { header: true, footer: true });
    expect(twice.navigation).toHaveLength(2);
    expect(twice.footerLinks.company).toHaveLength(2);
    const headerOnly = addPageLinks(s, "projects", "Projects", { header: true, footer: false });
    expect(pageLinkPlacement(headerOnly, "/projects")).toEqual({ header: true, footer: false });
    expect(s.navigation).toHaveLength(1); // input not mutated
  });

  it("normalizes internal links; drops external, files, admin and anchors", () => {
    expect(normalizeInternalPath("/about/", ORIGIN)).toBe("/about");
    expect(normalizeInternalPath("/about?x=1#y", ORIGIN)).toBe("/about");
    expect(normalizeInternalPath("https://montolab.com/pricing", ORIGIN)).toBe("/pricing");
    expect(normalizeInternalPath("https://www.montolab.com/", ORIGIN)).toBe("/");
    expect(normalizeInternalPath("https://example.com/about", ORIGIN)).toBeNull();
    expect(normalizeInternalPath("//evil.com/x", ORIGIN)).toBeNull();
    expect(normalizeInternalPath("mailto:a@b.c", ORIGIN)).toBeNull();
    expect(normalizeInternalPath("#top", ORIGIN)).toBeNull();
    expect(normalizeInternalPath("/uploads/a.png", ORIGIN)).toBeNull();
    expect(normalizeInternalPath("/admin/pages", ORIGIN)).toBeNull();
    expect(normalizeInternalPath("/brochure.pdf", ORIGIN)).toBeNull();
  });

  it("reads links from Markdown/HTML and from visible section configs only", () => {
    expect(textInternalLinks("See [pricing](/pricing) and ![img](/uploads/x.png) and <a href='/faq'>faq</a> [ext](https://x.com)", ORIGIN)).toEqual(["/pricing", "/faq"]);
    const sections = [
      section("cta", { buttonHref: "/contact", imageUrl: "/projects", items: [{ linkUrl: "/services/crm" }] }),
      section("text", { body: "Read [our guide](/blog/guide)." }),
      section("cta", { buttonHref: "/hidden" }, { isVisible: false }),
      section("cta", { buttonHref: "/removed", removed: true }),
    ];
    expect(sectionsInternalLinks(sections, ORIGIN).sort()).toEqual(["/blog/guide", "/contact", "/services/crm"]);
  });

  it("inbound map: menu, footer, sections, articles and list pages count; self-links do not", () => {
    const map = buildInboundLinkMap({
      siteOrigin: ORIGIN,
      settings: settings(),
      pages: [
        { path: "/", sections: [section("cta", { buttonHref: "/how-it-works" })] },
        { path: "/lonely", sections: [section("cta", { buttonHref: "/lonely" })] },
      ],
      blogPosts: [{ path: "/blog/a", markdown: "Go to [team](/team)" }],
      services: [{ path: "/services/crm", ctaHref: "/contact" }],
      caseStudies: [{ path: "/case-studies/x", relatedServiceSlugs: ["crm"] }],
    });
    expect(map.get("/services")?.has("Header menu")).toBe(true);
    expect(map.get("/about")?.has("Footer")).toBe(true);
    expect(map.get("/how-it-works")?.has("/")).toBe(true);
    expect(map.get("/team")?.has("/blog/a")).toBe(true);
    expect(map.get("/blog/a")?.size).toBeGreaterThan(0);
    expect(map.get("/services/crm")?.has("/case-studies/x")).toBe(true);
    expect(map.has("/lonely")).toBe(false); // orphan
  });

  it("inspector reports orphan pages and audits created pages", () => {
    const src = read("src/features/seo/site-seo-inspector.ts");
    expect(src).toMatch(/id: "orphan_page"/);
    expect(src).toMatch(/buildInboundLinkMap/);
    expect(src).toMatch(/LIVE PAGES CREATED IN ADMIN/);
  });

  it("links API: publish permission + menu permission, live page only, live + draft settings", () => {
    const src = read("src/app/api/admin/pages/links/route.ts");
    expect(src).toMatch(/content:publish/);
    expect(src).toMatch(/settings:manage/);
    expect(src).toMatch(/isPageDocumentLive/);
    expect(src).toMatch(/saveSiteSettings\(/);
    expect(src).toMatch(/saveSiteSettingsDraft\(/);
  });
});

// ---------------------------------------------------------------------------
describe("C6 — index-quality warnings", () => {
  const longText = Array.from({ length: 320 }, (_, i) => `word${i % 7 ? "a" : "b"}`).join(" ");
  const base: IndexQualityInput = {
    path: "/projects",
    title: "Projects we automated for service teams",
    description: "Real automation projects: what we built, how long it took, and what changed for the team afterwards.",
    hasH1: true,
    bodyText: longText,
    internalLinkCount: 2,
    imagesMissingAlt: 0,
    readinessScore: 90,
    others: [{ path: "/about", title: "About Montolab", description: "Who we are." }],
    noIndex: false,
    canonicalUrl: "",
    siteOrigin: ORIGIN,
    liveAfterPublish: true,
  };
  const ids = (input: Partial<IndexQualityInput>) => evaluateIndexQuality({ ...base, ...input }).warnings.map((w) => w.id);

  it("a good page has no warnings, is indexable and goes into the sitemap", () => {
    const r = evaluateIndexQuality(base);
    expect(r.warnings).toEqual([]);
    expect(r.indexable.value).toBe(true);
    expect(r.willBeInSitemap.value).toBe(true);
  });

  it("flags each rule", () => {
    expect(ids({ hasH1: false })).toEqual(["no_h1"]);
    expect(ids({ title: "" })).toEqual(["missing_title"]);
    expect(ids({ title: "About MONTOLAB " })).toEqual(["duplicate_title"]);
    expect(ids({ description: "" })).toEqual(["missing_description"]);
    expect(ids({ description: "who we are." })).toEqual(["duplicate_description"]);
    expect(ids({ bodyText: "only a few words here" })).toEqual(["thin_content"]);
    expect(ids({ internalLinkCount: 0 })).toEqual(["no_internal_links"]);
    expect(ids({ imagesMissingAlt: 2 })).toEqual(["missing_alt"]);
    expect(ids({ readinessScore: 79 })).toEqual(["low_readiness"]);
    expect(ids({ readinessScore: 80 })).toEqual([]);
  });

  it("the page itself is not its own duplicate", () => {
    expect(ids({ others: [{ path: "/projects", title: base.title, description: base.description }] })).toEqual([]);
  });

  it("built-in pages (template body) skip word count and links", () => {
    expect(ids({ bodyText: "", internalLinkCount: 0, templateBody: true })).toEqual([]);
  });

  it("indexable / sitemap answers follow noindex, canonical, schedule and empty lists", () => {
    const noindex = evaluateIndexQuality({ ...base, noIndex: true });
    expect(noindex.indexable.value).toBe(false);
    expect(noindex.willBeInSitemap.value).toBe(false);
    const canon = evaluateIndexQuality({ ...base, canonicalUrl: "https://www.montolab.com/other" });
    expect(canon.indexable.value).toBe(false);
    expect(evaluateIndexQuality({ ...base, canonicalUrl: "/projects/" }).indexable.value).toBe(true);
    expect(evaluateIndexQuality({ ...base, canonicalUrl: "https://montolab.com/projects" }).indexable.value).toBe(true);
    const draft = evaluateIndexQuality({ ...base, liveAfterPublish: false });
    expect(draft.indexable.value).toBe(true);
    expect(draft.willBeInSitemap.value).toBe(false);
    expect(evaluateIndexQuality({ ...base, emptyListPage: true }).willBeInSitemap.value).toBe(false);
  });

  it("counts real words (no Markdown syntax, URLs or code)", () => {
    expect(countRealWords("# Title\n\nHello **world** [link text](/x) https://a.b/c ```const x = 1```")).toBe(5);
    expect(countRealWords("")).toBe(0);
    expect(MIN_REAL_WORDS).toBe(300);
  });

  it("article stats: internal links and images without alt", () => {
    const s = markdownContentStats("![](/a.png) ![ok](/b.png) <img src='/c.png'> [x](/pricing) [y](https://x.com)", ORIGIN);
    expect(s.internalLinks).toBe(1);
    expect(s.imagesMissingAlt).toBe(2);
  });

  it("section stats: H1 from a visible header, text, links, alt fields", () => {
    const sections = [
      section("hero", {}, { title: "Our projects", subtitle: "What we built" }),
      section("gallery", { items: [{ imageUrl: "/a.png", altText: "" }, { imageUrl: "/b.png", altText: "A chart" }], buttonHref: "/contact", body: "Some words here" }),
    ];
    const s = sectionsContentStats(sections, ORIGIN);
    expect(s.hasH1).toBe(true);
    expect(s.internalLinks).toBe(1);
    expect(s.imagesMissingAlt).toBe(1);
    expect(s.text).toMatch(/Our projects/);
    expect(s.text).toMatch(/Some words here/);
    expect(s.text).not.toMatch(/\/contact/);
    const hidden = sectionsContentStats([section("hero", {}, { title: "X", isVisible: false })], ORIGIN);
    expect(hidden.hasH1).toBe(false);
    expect(sectionsContentStats([], ORIGIN, { builtInHeader: true }).hasH1).toBe(true);
  });

  it("editors render the panel (pages, articles, services, case studies); never blocks publish", () => {
    expect(read("src/features/admin/pages/PagesManagerClient.tsx")).toMatch(/<PageIndexQuality/);
    expect(read("src/features/admin/cms/BlogEditorPanel.tsx")).toMatch(/<BlogIndexQuality/);
    expect(read("src/features/admin/cms/ServiceEditorPanel.tsx")).toMatch(/<CmsIndexQuality/);
    expect(read("src/features/admin/cms/CaseStudyEditorPanel.tsx")).toMatch(/<CmsIndexQuality/);
    const panel = read("src/features/admin/seo/IndexQualityPanel.tsx");
    expect(panel).toMatch(/Will be in sitemap/);
    expect(panel).toMatch(/Indexable/);
    expect(panel).toMatch(/you can still publish/);
  });
});

// ---------------------------------------------------------------------------
describe("C7 — structured data matches the page", () => {
  it("breadcrumb trail = Home + visible crumbs + this page", () => {
    expect(breadcrumbTrail("/faq", [{ label: "FAQ" }])).toEqual([
      { name: "Home", path: "/" },
      { name: "FAQ", path: "/faq" },
    ]);
    expect(breadcrumbTrail("/team", [{ label: "About", href: "/about" }, { label: "Founder & Team" }])).toEqual([
      { name: "Home", path: "/" },
      { name: "About", path: "/about" },
      { name: "Founder & Team", path: "/team" },
    ]);
    expect(breadcrumbTrail("/x", [])).toHaveLength(2);
  });

  it("FAQPage only from shown FAQs with question + answer", () => {
    const faq = { id: "1", question: "Q?", answer: "A.", category: "c", order: 1, isPublished: true };
    const none = innerPageStructuredData({ path: "/pricing", breadcrumbs: [{ label: "Pricing" }], faqsShown: [], baseUrl: ORIGIN });
    expect(none.map((d) => d["@type"])).toEqual(["BreadcrumbList"]);
    const some = innerPageStructuredData({ path: "/faq", breadcrumbs: [{ label: "FAQ" }], faqsShown: [faq, { ...faq, id: "2", answer: " " }], baseUrl: ORIGIN });
    expect(some.map((d) => d["@type"])).toEqual(["BreadcrumbList", "FAQPage"]);
    expect((some[1].mainEntity as unknown[]).length).toBe(1);
    expect(faqsForSchema([{ question: "", answer: "x" }])).toEqual([]);
  });

  it("no rating / review claims anywhere", () => {
    const org = buildOrganizationAndWebsiteJsonLd(
      { companyName: "Montolab", positioning: "P", tagline: "T", contactEmail: "" } as unknown as SiteSettings,
      {} as never,
      ORIGIN
    );
    expect(containsRatingClaims(org)).toBe(false);
    expect(containsRatingClaims({ aggregateRating: { ratingValue: 5 } })).toBe(true);
    expect(read("src/features/seo/json-ld.ts")).not.toMatch(/aggregateRating|reviewRating/);
  });

  it("Organization + WebSite on the home page only", () => {
    expect(read("src/app/(website)/layout.tsx")).not.toMatch(/buildOrganizationAndWebsiteJsonLd/);
    expect(read("src/app/(website)/page.tsx")).toMatch(/buildOrganizationAndWebsiteJsonLd/);
  });

  it("every inner page passes its path (BreadcrumbList); FAQ only on faq, pricing (when shown), services/[slug]", () => {
    const pages = ["about", "blog", "case-studies", "contact", "cookie-policy", "demos", "faq", "how-it-works", "pricing", "privacy-policy", "services", "solutions", "team", "terms-of-service"];
    for (const p of pages) expect(read(`src/app/(website)/${p}/page.tsx`)).toContain(`path="/${p}"`);
    expect(read("src/features/inner-pages/InnerPageView.tsx")).toMatch(/innerPageStructuredData/);
    expect(read("src/features/inner-pages/views/pricing.tsx")).toMatch(/faqsShown: copy\.showSecondarySection \? faqs\.slice\(0, 6\) : \[\]/);
    expect(read("src/features/inner-pages/views/faq.tsx")).toMatch(/faqsShown: faqs/);
    expect(read("src/app/(website)/services/[slug]/page.tsx")).toMatch(/buildFaqPageJsonLd\(faqsForSchema\(service\.faqs\)\)/);
    // no duplicate breadcrumb on faq / demos
    expect(read("src/app/(website)/faq/page.tsx")).not.toMatch(/buildBreadcrumbJsonLd/);
    expect(read("src/app/(website)/demos/page.tsx")).not.toMatch(/buildBreadcrumbJsonLd/);
  });

  it("static metadata types list what is emitted (no site-wide Organization/WebSite)", () => {
    const src = read("src/lib/seo/static-route-metadata.ts");
    expect(src).not.toMatch(/jsonLdTypes: \[[^\]]*"Organization"/);
    expect(src).not.toMatch(/"ItemList"/);
  });
});

// ---------------------------------------------------------------------------
describe("C8 — sitemap monitor", () => {
  const goodHtml = (url: string) => `<html><head><link rel="canonical" href="${url}"><meta name="robots" content="index, follow"></head><body>x</body></html>`;
  function fakeSite(pages: Record<string, { status?: number; html?: string; location?: string; type?: string }>, sitemapStatus = 200) {
    const calls: string[] = [];
    const urls = Object.keys(pages);
    const fetchImpl = vi.fn(async (url: string) => {
      calls.push(url);
      if (url.endsWith("/robots.txt")) return new Response(`User-agent: *\nAllow: /\nSitemap: ${ORIGIN}/sitemap.xml\n`, { status: 200 });
      if (url.endsWith("/sitemap.xml")) {
        const xml = `<?xml version="1.0"?><urlset>${urls.map((u) => `<url><loc>${u}</loc><lastmod>2026-11-01</lastmod></url>`).join("")}</urlset>`;
        return new Response(xml, { status: sitemapStatus, headers: { "content-type": "application/xml" } });
      }
      const p = pages[url];
      if (!p) return new Response("nf", { status: 404 });
      const headers: Record<string, string> = { "content-type": p.type ?? "text/html; charset=utf-8" };
      if (p.location) headers.location = p.location;
      return new Response(p.status && p.status >= 300 && p.status < 400 ? null : p.html ?? goodHtml(url), { status: p.status ?? 200, headers });
    });
    return { fetchImpl: fetchImpl as unknown as typeof fetch, calls };
  }

  it("all good -> ok, complete, no problems, GET only", async () => {
    const { fetchImpl, calls } = fakeSite({ [`${ORIGIN}/`]: {}, [`${ORIGIN}/about`]: {} });
    const r = await runSitemapMonitor({ siteOrigin: `${ORIGIN}/`, fetchImpl });
    expect(r.ok).toBe(true);
    expect(r.complete).toBe(true);
    expect(r.total).toBe(2);
    expect(r.checked).toBe(2);
    expect(r.problems).toEqual([]);
    expect(calls).toHaveLength(4);
    for (const c of (fetchImpl as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls) {
      expect(c[1].method).toBe("GET");
      expect(c[1].redirect).toBe("manual");
    }
  });

  it("reports redirect, noindex, wrong canonical, 404 and non-HTML", async () => {
    const { fetchImpl } = fakeSite({
      [`${ORIGIN}/a`]: { status: 301, location: `${ORIGIN}/b` },
      [`${ORIGIN}/b`]: { html: `<html><head><link rel="canonical" href="${ORIGIN}/b"><meta name="robots" content="noindex"></head></html>` },
      [`${ORIGIN}/c`]: { html: `<html><head><link rel="canonical" href="${ORIGIN}/other"></head></html>` },
      [`${ORIGIN}/d`]: { status: 404, html: "x" },
      [`${ORIGIN}/e`]: { type: "application/pdf" },
    });
    const r = await runSitemapMonitor({ siteOrigin: ORIGIN, fetchImpl });
    expect(r.ok).toBe(false);
    const rules = r.problems.flatMap((p: { findings: { rule: string }[] }) => p.findings.map((f) => f.rule)).sort();
    expect(rules).toEqual(["content-type", "noindex", "redirect", "self-canonical", "status"]);
    expect(r.errorCount).toBe(5);
  });

  it("sitemap error -> error finding, nothing else checked", async () => {
    const { fetchImpl, calls } = fakeSite({ [`${ORIGIN}/`]: {} }, 500);
    const r = await runSitemapMonitor({ siteOrigin: ORIGIN, fetchImpl });
    expect(r.ok).toBe(false);
    expect((r.sitemap.findings as { message: string }[])[0].message).toMatch(/HTTP 500/);
    expect(calls).toHaveLength(2);
  });

  it("invalid site URL -> config error without any request", async () => {
    const fetchImpl = vi.fn();
    const r = await runSitemapMonitor({ siteOrigin: "not a url", fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(r.ok).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(normalizeSiteOrigin("https://www.montolab.com/x/")).toBe(ORIGIN);
    expect(normalizeSiteOrigin("ftp://x")).toBeNull();
  });

  it("time budget stops early; the next run continues at nextOffset", async () => {
    const pages: Record<string, object> = {};
    for (let i = 0; i < 6; i++) pages[`${ORIGIN}/p${i}`] = {};
    const { fetchImpl } = fakeSite(pages);
    let t = 0;
    const now = () => t;
    const slow = (async (url: string, init: RequestInit) => {
      t += url.includes("/p") ? 1500 : 10;
      return (fetchImpl as unknown as (u: string, i: RequestInit) => Promise<Response>)(url, init);
    }) as unknown as typeof fetch;
    const r = await runSitemapMonitor({ siteOrigin: ORIGIN, fetchImpl: slow, budgetMs: 4000, concurrency: 1, now });
    expect(r.complete).toBe(false);
    expect(r.checked).toBeGreaterThan(0);
    expect(r.checked).toBeLessThan(6);
    expect(r.nextOffset).toBe(r.checked);
    const record = mergeMonitorRecord(null, r, "manual");
    expect(nextStartOffset(record)).toBe(r.checked);
    t = 0;
    const r2 = await runSitemapMonitor({ siteOrigin: ORIGIN, fetchImpl, startOffset: nextStartOffset(record), now: () => 0 });
    expect(r2.startOffset).toBe(r.checked);
    expect(r2.complete).toBe(true);
    expect(nextStartOffset(mergeMonitorRecord(record, r2, "manual"))).toBe(0);
  });

  it("stale after 7 days or when it never ran", () => {
    const now = Date.parse("2026-11-22T00:00:00Z");
    expect(isMonitorStale(null, now)).toBe(true);
    expect(isMonitorStale("2026-11-20T00:00:00Z", now)).toBe(false);
    expect(isMonitorStale("2026-11-14T00:00:00Z", now)).toBe(true);
    expect(monitorAgeDays("2026-11-21T00:00:00Z", now)).toBe(1);
    expect(monitorAgeDays("garbage", now)).toBeNull();
  });

  it("history is capped; posted results are shape-checked", async () => {
    const { fetchImpl } = fakeSite({ [`${ORIGIN}/`]: {} });
    const run = await runSitemapMonitor({ siteOrigin: ORIGIN, fetchImpl });
    let rec: ReturnType<typeof mergeMonitorRecord> | null = null;
    for (let i = 0; i < MONITOR_HISTORY_LIMIT + 5; i++) rec = mergeMonitorRecord(rec, run, i % 2 ? "manual" : "scheduled");
    expect(rec!.history).toHaveLength(MONITOR_HISTORY_LIMIT);
    expect(isMonitorResult(run)).toBe(true);
    expect(isMonitorResult({ ...run, problems: "x" })).toBe(false);
    expect(isMonitorResult({ ...run, ranAt: "nope" })).toBe(false);
    expect(isMonitorResult(null)).toBe(false);
  });

  it("stores the record in kv and reports status; secret compare is exact", async () => {
    const { fetchImpl } = fakeSite({ [`${ORIGIN}/`]: {} });
    const run = (await runSitemapMonitor({ siteOrigin: ORIGIN, fetchImpl })) as SitemapMonitorRun;
    await saveSitemapMonitorRun(run, "scheduled");
    const stored = await readSitemapMonitor();
    expect(stored?.latest.trigger).toBe("scheduled");
    const st = sitemapMonitorStatus(stored, Date.parse(run.ranAt) + 3600_000);
    expect(st.stale).toBe(false);
    expect(st.staleAfterDays).toBe(7);
    expect(sitemapMonitorStatus(null).stale).toBe(true);
    expect(monitorSecretMatches("Bearer abcdefghijklmnop", "abcdefghijklmnop")).toBe(true);
    expect(monitorSecretMatches("abcdefghijklmnop", "abcdefghijklmnop")).toBe(true);
    expect(monitorSecretMatches("Bearer abcdefghijklmnoX", "abcdefghijklmnop")).toBe(false);
    expect(monitorSecretMatches(null, "abcdefghijklmnop")).toBe(false);
    expect(monitorSecretMatches("Bearer ", "")).toBe(false);
  });

  it("endpoints + weekly job are wired and protected", () => {
    const cron = read("src/app/api/monitor/sitemap/route.ts");
    expect(cron).toMatch(/SITEMAP_MONITOR_SECRET/);
    expect(cron).toMatch(/status: 404/);
    expect(cron).toMatch(/status: 401/);
    const admin = read("src/app/api/admin/seo/sitemap-monitor/route.ts");
    expect(admin).toMatch(/dashboard:view/);
    expect(admin).toMatch(/seo:manage/);
    const fn = read("netlify/functions/sitemap-monitor-weekly.mjs");
    expect(fn).toMatch(/schedule: "@weekly"/);
    expect(fn).toMatch(/\/api\/monitor\/sitemap/);
    expect(read("src/features/admin/LiveSiteReportClient.tsx")).toMatch(/<SitemapMonitorPanel/);
    expect(read(".env.example")).toMatch(/SITEMAP_MONITOR_SECRET=""/);
  });
});
