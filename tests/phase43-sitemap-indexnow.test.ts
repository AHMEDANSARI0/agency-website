import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";

const { auditLog } = vi.hoisted(() => ({ auditLog: vi.fn(async (entry: unknown) => void entry) }));
vi.mock("@/lib/database", () => ({ db: { recordAuditLog: auditLog } }));
vi.mock("@/lib/cache/public-cache", () => ({
  getCachedPages: vi.fn(async () => []),
  getCachedPublishedServices: vi.fn(async () => []),
  getCachedPublishedCaseStudies: vi.fn(async () => []),
  getCachedPublishedBlogPosts: vi.fn(async () => []),
  getCachedPublishedTeamMembers: vi.fn(async () => []),
  getCachedPublishedFaqs: vi.fn(async () => []),
}));

import sitemap, { LIST_ROUTE_NEEDS } from "@/app/sitemap";
import * as cache from "@/lib/cache/public-cache";
import { pageLiveFingerprint, pageSitemapDate, resolveLiveUpdatedAt } from "@/lib/pages/page-live-stamp";
import {
  changedPublicPaths,
  indexNowEligibility,
  isIndexNowKeyFile,
  isPublicItemLive,
  normalizeIndexNowUrls,
  queueIndexNow,
  readIndexNowKey,
  resetIndexNowStateForTests,
  submitIndexNow,
  takeIndexNowBudget,
  INDEXNOW_ENDPOINT,
  INDEXNOW_MAX_PINGS_PER_MINUTE,
} from "@/lib/seo/indexnow";
import type { PageDocument } from "@/types/content";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const KEY = "0f1e2d3c-4b5a-6978-8a9b-abcdef012345";
const SITE = "https://www.montolab.com";
const actor = { id: "u1", email: "owner@montolab.com", role: "SUPER_ADMIN" as const, ip: "1.2.3.4" };

const page = (over: Partial<PageDocument>): PageDocument =>
  ({
    id: "p1",
    slug: "about",
    title: "About",
    status: "published",
    scheduledFor: null,
    draftSections: [],
    sections: [{ id: "s1", type: "rich_text", config: { markdown: "Hi" } }],
    seo: { noIndex: false },
    draftSeo: { noIndex: false },
    updatedAt: "2026-01-01T00:00:00.000Z",
    updatedBy: "A",
    ...over,
  }) as unknown as PageDocument;

beforeEach(() => {
  resetIndexNowStateForTests();
  auditLog.mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Phase 43 C2 — real lastmod", () => {
  it("draft-only saves and identical re-saves keep the live date; live changes move it", () => {
    const prev = page({ liveUpdatedAt: "2026-01-01T00:00:00.000Z" });
    const now = "2026-02-02T00:00:00.000Z";
    // Draft edit only (draftSections changed, live unchanged).
    expect(resolveLiveUpdatedAt(page({ draftSections: [{ id: "x" }] as never }), prev, now)).toBe("2026-01-01T00:00:00.000Z");
    // Same content re-saved.
    expect(resolveLiveUpdatedAt(page({}), prev, now)).toBe("2026-01-01T00:00:00.000Z");
    // Live title, SEO or status change.
    expect(resolveLiveUpdatedAt(page({ title: "About us" }), prev, now)).toBe(now);
    expect(resolveLiveUpdatedAt(page({ seo: { noIndex: false, seoTitle: "X" } } as never), prev, now)).toBe(now);
    expect(resolveLiveUpdatedAt(page({ status: "draft" }), prev, now)).toBe(now);
    // Legacy page without liveUpdatedAt falls back to updatedAt.
    expect(resolveLiveUpdatedAt(page({}), page({}), now)).toBe("2026-01-01T00:00:00.000Z");
    // A brand-new draft page that was never live has no live date.
    expect(resolveLiveUpdatedAt(page({ status: "draft", sections: [] }), null, now)).toBeUndefined();
    // jsonb re-orders keys: the same content in another key order is the same fingerprint.
    expect(pageLiveFingerprint(page({ seo: { seoTitle: "T", noIndex: false } } as never))).toBe(pageLiveFingerprint(page({ seo: { noIndex: false, seoTitle: "T", canonicalUrl: undefined } } as never)));
    expect(pageLiveFingerprint(page({}))).toBe(pageLiveFingerprint(page({ updatedAt: "x", draftSections: [{ id: "y" }] as never })));
  });

  it("the sitemap date is liveUpdatedAt, then updatedAt (pages saved by seed or psql)", () => {
    expect(pageSitemapDate(page({ liveUpdatedAt: "2026-03-03T00:00:00.000Z" }))).toBe("2026-03-03T00:00:00.000Z");
    expect(pageSitemapDate(page({}))).toBe("2026-01-01T00:00:00.000Z");
    expect(pageSitemapDate(null)).toBeUndefined();
  });

  it("savePage stamps liveUpdatedAt from the previous stored page", () => {
    const repo = read("src/lib/database/repositories/catalog-repository.ts");
    expect(repo).toContain('import { resolveLiveUpdatedAt } from "@/lib/pages/page-live-stamp";');
    expect(repo).toMatch(/previous = await catalogRepository\.getPageBySlug\(page\.slug\)/);
    expect(repo).toMatch(/resolveLiveUpdatedAt\(page, previous, now\)/);
  });
});

describe("Phase 43 C2 — sitemap rules", () => {
  it("uses the live date, skips noindex and empty list pages", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE);
    vi.mocked(cache.getCachedPages).mockResolvedValue([
      page({ slug: "home", liveUpdatedAt: "2026-04-04T00:00:00.000Z", updatedAt: "2026-05-05T00:00:00.000Z" }),
      page({ slug: "pricing", seo: { noIndex: true } as never }),
    ] as never);
    let urls = (await sitemap()).map((x) => x.url);
    for (const p of ["/services", "/case-studies", "/blog", "/faq", "/team"]) expect(urls).not.toContain(`${SITE}${p}`);
    expect(urls).not.toContain(`${SITE}/pricing`);
    expect(urls).toContain(`${SITE}/contact`);
    const home = (await sitemap()).find((x) => x.url === SITE);
    expect(home?.lastModified).toEqual(new Date("2026-04-04T00:00:00.000Z"));

    vi.mocked(cache.getCachedPublishedServices).mockResolvedValue([{ slug: "a", seo: {} }] as never);
    vi.mocked(cache.getCachedPublishedCaseStudies).mockResolvedValue([{ slug: "b", seo: {} }] as never);
    vi.mocked(cache.getCachedPublishedBlogPosts).mockResolvedValue([{ slug: "c", seo: {} }] as never);
    vi.mocked(cache.getCachedPublishedFaqs).mockResolvedValue([{ id: "f" }] as never);
    vi.mocked(cache.getCachedPublishedTeamMembers).mockResolvedValue([{ id: "m" }] as never);
    urls = (await sitemap()).map((x) => x.url);
    for (const p of ["/services", "/case-studies", "/blog", "/faq", "/team", "/services/a", "/case-studies/b", "/blog/c"]) {
      expect(urls).toContain(`${SITE}${p}`);
    }
    expect(Object.keys(LIST_ROUTE_NEEDS).sort()).toEqual(["/blog", "/case-studies", "/faq", "/services", "/team"]);
  });

  it("drafts and future scheduled custom pages stay out; a past schedule is in", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE);
    vi.mocked(cache.getCachedPages).mockResolvedValue([
      page({ id: "c1", slug: "draft-page", status: "draft" }),
      page({ id: "c2", slug: "later-page", status: "scheduled", scheduledFor: "2999-01-01T00:00:00.000Z" }),
      page({ id: "c3", slug: "due-page", status: "scheduled", scheduledFor: "2020-01-01T00:00:00.000Z" }),
    ] as never);
    const urls = (await sitemap()).map((x) => x.url);
    expect(urls).not.toContain(`${SITE}/draft-page`);
    expect(urls).not.toContain(`${SITE}/later-page`);
    expect(urls).toContain(`${SITE}/due-page`);
  });
});

describe("Phase 43 C3 — IndexNow", () => {
  it("reads only a valid key and serves only that key file", () => {
    expect(readIndexNowKey({ INDEXNOW_KEY: KEY })).toBe(KEY);
    expect(readIndexNowKey({ INDEXNOW_KEY: "short" })).toBeNull();
    expect(readIndexNowKey({ INDEXNOW_KEY: "bad key!!" })).toBeNull();
    expect(readIndexNowKey({})).toBeNull();
    expect(isIndexNowKeyFile(KEY, { INDEXNOW_KEY: KEY })).toBe(true);
    expect(isIndexNowKeyFile("robots", { INDEXNOW_KEY: KEY })).toBe(false);
    expect(isIndexNowKeyFile(KEY, {})).toBe(false);
  });

  it("pings only from production on the canonical www host", () => {
    const base = { requestHost: "www.montolab.com", siteUrl: SITE, key: KEY, nodeEnv: "production" };
    expect(indexNowEligibility(base)).toEqual({ ok: true, origin: SITE });
    expect(indexNowEligibility({ ...base, key: null })).toEqual({ ok: false, reason: "no-key" });
    expect(indexNowEligibility({ ...base, nodeEnv: "development" })).toEqual({ ok: false, reason: "not-production" });
    expect(indexNowEligibility({ ...base, siteUrl: "http://localhost:3000" })).toEqual({ ok: false, reason: "not-production" });
    expect(indexNowEligibility({ ...base, requestHost: "deploy-preview-3--montolab.netlify.app" })).toEqual({ ok: false, reason: "non-canonical-host" });
    expect(indexNowEligibility({ ...base, siteUrl: "https://montolab.netlify.app", requestHost: "montolab.netlify.app" })).toEqual({ ok: false, reason: "non-canonical-host" });
    expect(indexNowEligibility({ ...base, requestHost: "montolab.com" })).toEqual({ ok: false, reason: "non-canonical-host" });
  });

  it("normalizes URLs to the site and drops admin/api/foreign links", () => {
    expect(normalizeIndexNowUrls(["/blog/a", "/blog/a/", "/", "/admin/pages", "/api/x", "https://evil.example/x", null, "/blog?x=1"], SITE)).toEqual([
      `${SITE}/blog/a`,
      SITE,
      `${SITE}/blog`,
    ]);
  });

  it("de-duplicates within the cooldown and rate-limits per minute", () => {
    const t = 1_000_000;
    expect(takeIndexNowBudget([`${SITE}/a`], t)).toEqual([`${SITE}/a`]);
    expect(takeIndexNowBudget([`${SITE}/a`], t + 1000)).toEqual([]);
    expect(takeIndexNowBudget([`${SITE}/a`], t + 61_000)).toEqual([`${SITE}/a`]);
    resetIndexNowStateForTests();
    for (let i = 0; i < INDEXNOW_MAX_PINGS_PER_MINUTE; i++) expect(takeIndexNowBudget([`${SITE}/p${i}`], t)).not.toBeNull();
    expect(takeIndexNowBudget([`${SITE}/extra`], t + 10)).toBeNull();
  });

  it("only items whose public visibility changed are sent", () => {
    expect(changedPublicPaths({ path: "/blog/a", wasLive: false, isLive: false })).toEqual([]);
    expect(changedPublicPaths({ path: "/blog/b", previousPath: "/blog/a", wasLive: true, isLive: true, listPath: "/blog" })).toEqual(["/blog/b", "/blog/a", "/blog"]);
    expect(isPublicItemLive({ status: "published" })).toBe(true);
    expect(isPublicItemLive({ status: "draft" })).toBe(false);
    expect(isPublicItemLive({ status: "scheduled", scheduledFor: "2999-01-01T00:00:00Z" })).toBe(false);
    expect(isPublicItemLive({ status: "scheduled", scheduledFor: "2020-01-01T00:00:00Z" })).toBe(true);
  });

  it("submit posts the IndexNow JSON body and never throws", async () => {
    const fetchImpl = vi.fn(async () => new Response("", { status: 202 }));
    const ok = await submitIndexNow({ urls: [`${SITE}/blog/a`], key: KEY, origin: SITE, fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(ok).toEqual({ ok: true, status: 202 });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(INDEXNOW_ENDPOINT);
    expect(JSON.parse(String(init.body))).toEqual({ host: "www.montolab.com", key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: [`${SITE}/blog/a`] });
    const failing = vi.fn(async () => {
      throw new Error("network down");
    });
    expect(await submitIndexNow({ urls: ["x"], key: KEY, origin: SITE, fetchImpl: failing as unknown as typeof fetch })).toEqual({ ok: false, status: 0, error: "network down" });
    const rejected = vi.fn(async () => new Response("", { status: 403 }));
    expect((await submitIndexNow({ urls: ["x"], key: KEY, origin: SITE, fetchImpl: rejected as unknown as typeof fetch })).ok).toBe(false);
  });

  it("queueIndexNow runs after the response and writes the audit log", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE);
    const tasks: Array<() => Promise<void>> = [];
    const fetchImpl = vi.fn(async () => new Response("", { status: 200 }));
    const env = { INDEXNOW_KEY: KEY, NODE_ENV: "production" };
    const r = await queueIndexNow({ requestHost: "www.montolab.com", paths: ["/blog/a", "/blog"], actor, reason: "blog post saved", env, fetchImpl: fetchImpl as unknown as typeof fetch, schedule: (t) => tasks.push(t) });
    expect(r).toEqual({ queued: true, urls: [`${SITE}/blog/a`, `${SITE}/blog`] });
    expect(fetchImpl).not.toHaveBeenCalled();
    await tasks[0]();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(auditLog).toHaveBeenCalledWith(expect.objectContaining({ action: "seo.indexnow_sent", entityType: "seo", actorEmail: actor.email }));

    const skipped = await queueIndexNow({ requestHost: "localhost:3000", paths: ["/x"], actor, reason: "t", env, schedule: (t) => tasks.push(t) });
    expect(skipped).toEqual({ queued: false, reason: "non-canonical-host" });
    const off = await queueIndexNow({ requestHost: "www.montolab.com", paths: ["/x"], actor, reason: "t", env: { NODE_ENV: "production" } });
    expect(off).toEqual({ queued: false, reason: "no-key" });

    const failFetch = vi.fn(async () => new Response("", { status: 422 }));
    await queueIndexNow({ requestHost: "www.montolab.com", paths: ["/y"], actor, reason: "t", env, fetchImpl: failFetch as unknown as typeof fetch, schedule: (t) => tasks.push(t) });
    await tasks[tasks.length - 1]();
    expect(auditLog).toHaveBeenLastCalledWith(expect.objectContaining({ action: "seo.indexnow_failed" }));
  });

  it("is wired into CMS saves/deletes, page publish/unpublish/delete, the key route and docs", () => {
    const cms = read("src/features/admin/cms/cms-entity-service.ts");
    expect(cms.match(/await queueIndexNow\(/g)?.length).toBe(4);
    for (const r of ["blog post saved", "case study saved", "service saved"]) expect(cms).toContain(`reason: "${r}"`);
    const pages = read("src/app/api/admin/pages/route.ts");
    expect(pages).toContain("async function pingPageChange(");
    expect(pages.match(/await pingPageChange\(/g)?.length).toBe(2);
    expect(pages).toContain('reason: "page deleted"');
    expect(read("next.config.ts")).toContain('{ source: "/:key([A-Za-z0-9-]{8,128}).txt", destination: "/api/indexnow-key/:key" }');
    const route = read("src/app/api/indexnow-key/[key]/route.ts");
    expect(route).toContain("isIndexNowKeyFile(key)");
    expect(route).toContain('status: 404');
    expect(read(".env.example")).toContain('INDEXNOW_KEY=""');
    expect(read("scripts/preflight-check.mjs")).toContain("INDEXNOW_KEY");
    const docs = read("docs/NETLIFY_DEPLOYMENT.md");
    expect(docs).toContain("## Sitemap and IndexNow (Phase 43)");
    expect(docs).toContain("Crawler Hints");
    expect(docs).toContain("`https://www.montolab.com` (the canonical address");
    expect(read("src/lib/seo/indexnow.ts")).not.toMatch(/indexing\.googleapis|googleapis\.com/);
  });

  it("the key route answers only the configured key", async () => {
    const { GET } = await import("@/app/api/indexnow-key/[key]/route");
    vi.stubEnv("INDEXNOW_KEY", KEY);
    const ok = await GET(new Request(`${SITE}/${KEY}.txt`), { params: Promise.resolve({ key: KEY }) });
    expect(ok.status).toBe(200);
    expect(await ok.text()).toBe(KEY);
    expect(ok.headers.get("content-type")).toContain("text/plain");
    const miss = await GET(new Request(`${SITE}/nope1234.txt`), { params: Promise.resolve({ key: "nope1234" }) });
    expect(miss.status).toBe(404);
  });
});
