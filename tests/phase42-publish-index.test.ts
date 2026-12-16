/**
 * Phase 42 (C1) — publish -> index.
 * Pure rules, the read-only sitemap audit (GET only) and the opt-in publish flow
 * against an in-memory site (good site + broken sites), plus cleanup guarantees.
 * The same flow runs against a real production build + Postgres in
 * tests/phase42-publish-index-live.test.ts when INDEX_FLOW_URL is set.
 */
import { describe, expect, it } from "vitest";
import * as rules from "../scripts/quality/index-rules.mjs";
import { adminSession, parseArgs, parseOrigin, runPublishFlow, runReadOnlyAudit } from "../scripts/index-check.mjs";
import { isCustomPageSlug } from "@/features/pages/custom-pages";
import { buildCustomPageMetadata } from "@/features/pages/custom-page-metadata";
import type { PageDocument, SiteSettings } from "@/types/content";

const O = "https://www.montolab.com";
const page = (path: string, { canonical = `${O}${path}`, robots = "index, follow", header = "" } = {}) => ({
  status: 200,
  headers: { "content-type": "text/html; charset=utf-8", ...(header ? { "x-robots-tag": header } : {}) },
  html: `<!DOCTYPE html><html><head>${canonical ? `<link rel="canonical" href="${canonical}"/>` : ""}${robots ? `<meta name="robots" content="${robots}"/>` : ""}</head><body>ok</body></html>`,
});

describe("Phase 42 — sitemap + robots rules", () => {
  it("parses a urlset and a sitemap index (entities decoded)", () => {
    const set = rules.parseSitemap(`<urlset><url><loc>${O}/a?x=1&amp;y=2</loc><lastmod>2026-11-01</lastmod></url><url><loc> ${O}/b </loc></url></urlset>`);
    expect(set.isIndex).toBe(false);
    expect(set.entries).toEqual([{ loc: `${O}/a?x=1&y=2`, lastmod: "2026-11-01" }, { loc: `${O}/b`, lastmod: "" }]);
    const idx = rules.parseSitemap(`<sitemapindex><sitemap><loc>${O}/sitemap-1.xml</loc></sitemap></sitemapindex>`);
    expect(idx.isIndex).toBe(true);
    expect(idx.entries[0].loc).toBe(`${O}/sitemap-1.xml`);
  });

  it("flags foreign hosts, duplicates, query strings and bad lastmod", () => {
    const f = rules.evaluateSitemapEntries(
      [
        { loc: `${O}/about`, lastmod: "2026-11-01" },
        { loc: `${O}/about/`, lastmod: "" },
        { loc: "https://montolab.com/x", lastmod: "" },
        { loc: `${O}/q?utm=1`, lastmod: "" },
        { loc: `${O}/d`, lastmod: "yesterday" },
        { loc: `${O}/f`, lastmod: "2099-01-01" },
      ],
      O,
      { nowMs: Date.UTC(2026, 10, 22) }
    );
    const r = f.map((x) => x.rule);
    expect(r).toContain("sitemap-duplicate");
    expect(r).toContain("sitemap-origin");
    expect(r).toContain("sitemap-url");
    expect(f.filter((x) => x.rule === "sitemap-lastmod")).toHaveLength(2);
    expect(rules.evaluateSitemapEntries([], O)[0].rule).toBe("sitemap-empty");
    expect(rules.evaluateSitemapEntries([{ loc: `${O}/`, lastmod: "" }, { loc: `${O}/blog`, lastmod: "2026-11-01" }], O, { nowMs: Date.UTC(2026, 10, 22) })).toEqual([]);
  });

  it("robots.txt must allow crawling and point to the sitemap on the site", () => {
    expect(rules.evaluateRobotsTxt(`User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${O}/sitemap.xml`, O)).toEqual([]);
    expect(rules.evaluateRobotsTxt(`User-agent: *\nDisallow: /\nSitemap: ${O}/sitemap.xml`, O)[0].rule).toBe("robots");
    expect(rules.evaluateRobotsTxt(`User-agent: BadBot\nDisallow: /\nUser-agent: *\nAllow: /\nSitemap: ${O}/sitemap.xml`, O)).toEqual([]);
    expect(rules.evaluateRobotsTxt(`User-agent: *\nAllow: /\nSitemap: https://montolab.netlify.app/sitemap.xml`, O)[0].level).toBe("error");
    expect(rules.evaluateRobotsTxt(`User-agent: *\nAllow: /`, O)[0].level).toBe("warn");
  });
});

describe("Phase 42 — indexable page rules", () => {
  it("a self-canonical index,follow 200 page passes (relative canonical and trailing slash too)", () => {
    expect(rules.evaluateIndexable({ url: `${O}/about`, ...page("/about") })).toEqual([]);
    expect(rules.evaluateIndexable({ url: `${O}/about`, ...page("/about", { canonical: "/about/" }) })).toEqual([]);
    expect(rules.evaluateIndexable({ url: `${O}/about`, ...page("/about", { robots: "" }) })).toEqual([]);
  });

  it("redirects, errors, noindex, nofollow, none and non-HTML fail", () => {
    const rule = (p: Parameters<typeof rules.evaluateIndexable>[0]) => rules.evaluateIndexable(p).map((f) => f.rule);
    expect(rule({ url: `${O}/a`, status: 301, location: `${O}/b` })).toEqual(["redirect"]);
    expect(rule({ url: `${O}/a`, status: 404 })).toEqual(["status"]);
    expect(rule({ url: `${O}/a`, status: 0 })).toEqual(["status"]);
    expect(rule({ url: `${O}/a`, ...page("/a", { robots: "noindex, follow" }) })).toContain("noindex");
    expect(rule({ url: `${O}/a`, ...page("/a", { robots: "index, nofollow" }) })).toContain("nofollow");
    expect(rule({ url: `${O}/a`, ...page("/a", { robots: "none" }) })).toContain("noindex");
    expect(rule({ url: `${O}/a`, ...page("/a", { header: "noindex" }) })).toContain("noindex");
    expect(rule({ url: `${O}/a`, ...page("/a", { header: "googlebot: noindex" }) })).toContain("noindex");
    expect(rule({ url: `${O}/a`, ...page("/a", { header: "otherbot: noindex" }) })).toEqual([]);
    const pdf = { ...page("/a"), headers: { "content-type": "application/pdf" } };
    expect(rule({ url: `${O}/a`, ...pdf })).toContain("content-type");
  });

  it("canonical must exist, be unique and point to the page itself", () => {
    const rule = (canonical: string) => rules.evaluateIndexable({ url: `${O}/a`, ...page("/a", { canonical }) }).map((f) => f.rule);
    expect(rule("")).toEqual(["canonical"]);
    expect(rule(`${O}/b`)).toEqual(["self-canonical"]);
    expect(rule("https://montolab.com/a")).toEqual(["self-canonical"]);
    const two = page("/a");
    two.html = two.html.replace("</head>", `<link rel="canonical" href="${O}/other"/></head>`);
    expect(rules.evaluateIndexable({ url: `${O}/a`, ...two }).map((f) => f.rule)).toEqual(["canonical"]);
  });

  it("only head tags count — a robots meta inside the body/RSC payload is ignored", () => {
    const p = page("/a");
    p.html = p.html.replace("<body>ok", '<body><meta name="robots" content="noindex"/>ok');
    expect(rules.evaluateIndexable({ url: `${O}/a`, ...p })).toEqual([]);
    expect(rules.readRobotsDirectives({ html: '<head><meta name="googlebot" content="noindex"></head>' })).toEqual(["noindex"]);
  });

  it("removed pages must be 404/410 or noindex and out of the sitemap", () => {
    expect(rules.evaluateRemoved({ url: `${O}/x`, status: 404 })).toEqual([]);
    expect(rules.evaluateRemoved({ url: `${O}/x`, status: 410 })).toEqual([]);
    expect(rules.evaluateRemoved({ url: `${O}/x`, ...page("/x", { robots: "noindex" }) })).toEqual([]);
    expect(rules.evaluateRemoved({ url: `${O}/x`, ...page("/x") }).map((f) => f.rule)).toEqual(["still-live"]);
    expect(rules.evaluateRemoved({ url: `${O}/x`, status: 404, inSitemap: true }).map((f) => f.rule)).toEqual(["sitemap-stale"]);
    expect(rules.evaluateNoindexPage({ url: `${O}/x`, ...page("/x", { robots: "noindex, nofollow" }) })).toEqual([]);
    expect(rules.evaluateNoindexPage({ url: `${O}/x`, ...page("/x"), inSitemap: true }).map((f) => f.rule)).toEqual(["sitemap-stale", "noindex-missing"]);
  });

  it("the temporary test slug is a valid, obviously temporary owner page URL", () => {
    const slug = rules.testSlug(Date.UTC(2026, 10, 22, 9, 5, 7));
    expect(slug).toBe("index-check-20261122090507");
    expect(isCustomPageSlug(slug)).toBe(true);
    expect(isCustomPageSlug(`${slug}-post`)).toBe(true);
  });

  it("the real page metadata of a published page is index,follow with a self canonical; noindex flips both", () => {
    const doc = { id: "p", slug: "projects", title: "Projects", status: "published", sections: [], seo: { noIndex: false } } as unknown as PageDocument;
    const settings = { companyName: "Montolab", tagline: "" } as unknown as SiteSettings;
    const meta = buildCustomPageMetadata(doc, settings);
    expect(String(meta.alternates?.canonical)).toMatch(/\/projects$/);
    expect(meta.robots).toEqual({ index: true, follow: true });
    const hidden = buildCustomPageMetadata({ ...doc, seo: { noIndex: true } } as PageDocument, settings);
    expect(hidden.robots).toEqual({ index: false, follow: false });
  });
});

/* ------------------------------------------------------------------------- */
/* In-memory site that behaves like Montolab (pages API, CMS API, sitemap).   */
/* ------------------------------------------------------------------------- */
type Flags = { staleSitemap?: boolean; draftLive?: boolean; noindexIgnored?: boolean; failPublish?: boolean; foreignCanonical?: boolean };
function fakeSite(flags: Flags = {}) {
  const pages = new Map<string, { status: string; noIndex: boolean }>();
  const posts = new Map<string, { slug: string; status: string }>();
  let sitemapSnapshot: string[] | null = null;
  const calls: { method: string; path: string }[] = [];
  const res = (status: number, text = "", headers: Record<string, string> = {}, setCookies: string[] = []) => ({ status, text, headers: { "content-type": "text/html", ...headers }, setCookies });
  const html = (path: string, noIndex: boolean) =>
    `<html><head><link rel="canonical" href="${flags.foreignCanonical ? "https://montolab.com" : O}${path}"/><meta name="robots" content="${noIndex ? "noindex, nofollow" : "index, follow"}"/></head><body></body></html>`;
  const liveUrls = () => [
    `${O}/`,
    `${O}/about`,
    ...[...pages].filter(([, p]) => p.status === "published" && !p.noIndex).map(([s]) => `${O}/${s}`),
    ...[...posts.values()].filter((p) => p.status === "published").map((p) => `${O}/blog/${p.slug}`),
  ];
  const request = async (url: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}) => {
    const u = new URL(url);
    const method = init.method || "GET";
    calls.push({ method, path: u.pathname });
    const body = init.body ? JSON.parse(init.body) : {};
    const authed = (init.headers?.cookie || "").includes("__Host-montolab_session=ok");
    if (u.pathname === "/api/admin/auth/login") {
      return body.password === "pw" ? res(200, "{}", {}, ["__Host-montolab_session=ok; Path=/; Secure; HttpOnly"]) : res(401, '{"error":"Wrong email or password."}');
    }
    if (u.pathname.startsWith("/api/")) {
      if (!authed) return res(401, '{"error":"Sign in"}');
      if (u.pathname === "/api/admin/pages") {
        const slug = body.slug || u.searchParams.get("slug");
        if (method === "PUT") { pages.set(slug, { status: "draft", noIndex: false }); return res(200, '{"ok":true}'); }
        if (method === "PATCH") {
          const p = pages.get(slug);
          if (!p) return res(404, '{"error":"Page not found."}');
          if (body.action === "publish") {
            if (flags.failPublish) return res(500, '{"error":"boom"}');
            p.status = "published";
            if (body.seo?.noIndex !== undefined && !flags.noindexIgnored) p.noIndex = body.seo.noIndex;
          }
          if (body.action === "unpublish") p.status = "draft";
          if (!flags.staleSitemap) sitemapSnapshot = null;
          return res(200, '{"ok":true}');
        }
        if (method === "DELETE") { pages.delete(slug); sitemapSnapshot = null; return res(200, '{"ok":true}'); }
      }
      if (u.pathname === "/api/admin/cms") {
        if (method === "POST") {
          const id = body.id || "post_1";
          posts.set(id, { slug: body.slug, status: body.status });
          sitemapSnapshot = null;
          return res(200, JSON.stringify({ ok: true, item: { id } }));
        }
        if (method === "DELETE") { posts.delete(u.searchParams.get("id") || ""); sitemapSnapshot = null; return res(200, '{"ok":true}'); }
      }
      return res(400, "{}");
    }
    if (method !== "GET") return res(405);
    if (u.pathname === "/robots.txt") return res(200, `User-agent: *\nAllow: /\nSitemap: ${O}/sitemap.xml`, { "content-type": "text/plain" });
    if (u.pathname === "/sitemap.xml") {
      if (!sitemapSnapshot) sitemapSnapshot = liveUrls();
      return res(200, `<urlset>${sitemapSnapshot.map((l) => `<url><loc>${l}</loc></url>`).join("")}</urlset>`, { "content-type": "application/xml" });
    }
    if (u.pathname === "/" || u.pathname === "/about") return res(200, html(u.pathname === "/" ? "" : u.pathname, false));
    const blog = u.pathname.match(/^\/blog\/(.+)$/);
    if (blog) {
      const post = [...posts.values()].find((p) => p.slug === blog[1]);
      return post?.status === "published" ? res(200, html(u.pathname, false)) : res(404, html(u.pathname, true));
    }
    const p = pages.get(u.pathname.slice(1));
    if (p && (p.status === "published" || flags.draftLive)) return res(200, html(u.pathname, p.noIndex));
    return res(404, '<html><head><meta name="robots" content="noindex"/></head></html>');
  };
  return { request, calls, pages, posts };
}

const flow = (site: ReturnType<typeof fakeSite>, extra: Partial<Parameters<typeof runPublishFlow>[0]> = {}) =>
  runPublishFlow({ origin: O, request: site.request, cookie: "__Host-montolab_session=ok", waitSeconds: 1, pollMs: 5, nowMs: Date.UTC(2026, 10, 22, 9, 0, 0), ...extra });

describe("Phase 42 — read-only audit", () => {
  it("only sends GET requests and checks every sitemap URL", async () => {
    const site = fakeSite();
    const out = await runReadOnlyAudit({ origin: O, request: site.request });
    expect(out.findings).toEqual([]);
    expect(out.pages.map((p) => p.url)).toEqual([`${O}/`, `${O}/about`]);
    expect(site.calls.every((c) => c.method === "GET")).toBe(true);
    expect(site.calls.some((c) => c.path.startsWith("/api/"))).toBe(false);
  });

  it("reports a sitemap URL that is not self-canonical", async () => {
    const out = await runReadOnlyAudit({ origin: O, request: fakeSite({ foreignCanonical: true }).request });
    expect(out.findings.filter((f) => f.rule === "self-canonical")).toHaveLength(2);
  });

  it("--write is off by default and a password is never accepted as an argument", () => {
    expect(parseArgs(["--url", O], {}).write).toBe(false);
    expect(parseArgs(["--url", O, "--write", "--include-blog"], {})).toMatchObject({ write: true, includeBlog: true });
    expect(() => parseArgs(["--password", "x"], {})).toThrow(/MONTOLAB_ADMIN_PASSWORD/);
    expect(parseOrigin("https://www.montolab.com/")).toBe(O);
    expect(() => parseOrigin("http://www.montolab.com")).toThrow(/https/);
    expect(() => parseOrigin(`${O}/about`)).toThrow(/origin/);
  });
});

describe("Phase 42 — publish -> index flow", () => {
  it("passes every step on a healthy site and cleans up the page and the post", async () => {
    const site = fakeSite();
    const out = await flow(site, { includeBlog: true });
    expect(out.findings).toEqual([]);
    expect(out.steps.map((s) => s.step)).toEqual([
      "page: create draft",
      "page: draft is 404 + not in sitemap",
      "page: publish",
      "page: live, self-canonical, index,follow + in sitemap",
      "page: set noindex",
      "page: noindex + out of sitemap",
      "page: unpublish",
      "page: unpublished is 404 + out of sitemap",
      "page: delete (cleanup)",
      "page: deleted is 404 + out of sitemap",
      "blog: create + publish",
      "blog: live, self-canonical, index,follow + in sitemap",
      "blog: back to draft",
      "blog: draft is 404 + out of sitemap",
      "blog: delete (cleanup)",
      "blog: deleted is 404 + out of sitemap",
    ]);
    expect(out.slug).toBe("index-check-20261122090000");
    expect(site.pages.size).toBe(0);
    expect(site.posts.size).toBe(0);
  });

  it("catches a sitemap that does not update after publish — and still deletes the page", async () => {
    const site = fakeSite({ staleSitemap: true });
    const out = await flow(site);
    expect(out.findings.some((f) => f.rule === "sitemap-missing")).toBe(true);
    expect(site.pages.size).toBe(0);
    expect(site.calls.some((c) => c.method === "DELETE")).toBe(true);
  });

  it("catches a draft that is already public and a noindex that is ignored", async () => {
    expect((await flow(fakeSite({ draftLive: true }))).findings.some((f) => f.rule === "draft-live")).toBe(true);
    const ignored = await flow(fakeSite({ noindexIgnored: true }));
    expect(ignored.findings.map((f) => f.rule)).toEqual(expect.arrayContaining(["sitemap-stale", "noindex-missing"]));
  });

  it("stops publishing steps on an API error but still cleans up", async () => {
    const site = fakeSite({ failPublish: true });
    const out = await flow(site);
    expect(out.findings.filter((f) => f.rule === "admin-api").length).toBeGreaterThan(0);
    expect(out.steps.find((s) => s.step === "page: delete (cleanup)")?.ok).toBe(true);
    expect(site.pages.size).toBe(0);
  });

  it("signs in with env credentials or a session cookie, never without", async () => {
    const site = fakeSite();
    await expect(adminSession({ origin: O, request: site.request })).rejects.toThrow(/MONTOLAB_ADMIN_EMAIL/);
    await expect(adminSession({ origin: O, request: site.request, email: "o@x.com", password: "bad" })).rejects.toThrow(/HTTP 401.*Wrong/);
    expect(await adminSession({ origin: O, request: site.request, email: "o@x.com", password: "pw" })).toBe("__Host-montolab_session=ok");
    expect(await adminSession({ origin: O, request: site.request, cookie: "abc" })).toBe("__Host-montolab_session=abc");
  });
});
