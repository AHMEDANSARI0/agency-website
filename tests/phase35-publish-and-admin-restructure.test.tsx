import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LeadRecord, NavItem, PageDocument, SiteSettings } from "@/types/content";

vi.mock("@/lib/cache/public-cache", () => ({
  revalidateAllPublicContent: vi.fn(),
  revalidateCustomPagePaths: vi.fn(),
}));
vi.mock("@/lib/auth/server", () => ({ requireAdminApiAuth: vi.fn() }));
vi.mock("@/lib/security/rate-limit", () => ({ extractClientIp: () => "127.0.0.1" }));

import { requireAdminApiAuth } from "@/lib/auth/server";
import { revalidateAllPublicContent, revalidateCustomPagePaths } from "@/lib/cache/public-cache";
import { db } from "@/lib/database";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";
import { PATCH, PUT } from "@/app/api/admin/pages/route";
import { pathVariants } from "@/lib/cache/cdn-revalidate";
import {
  isNetlifyPurgeAvailable,
  purgeNetlifyCdnCache,
  resetNetlifyPurgeStateForTests,
} from "@/lib/cache/netlify-purge";
import { RENDER_STAMP_META_NAME, readRenderStamp } from "@/lib/cache/render-stamp";
import { confirmLivePublish, livePublishMessage } from "@/features/admin/live-publish/live-publish-check";
import { promotePageLinksToLive } from "@/features/pages/custom-pages";
import {
  ADMIN_CONTENT_ROUTES,
  adminContentHref,
  adminContentHrefForLegacyTab,
  adminContentRouteBySlug,
} from "@/lib/admin/content-routes";
import { mergeChangedSettings } from "@/features/admin/site-settings/merge-settings";
import { buildActivityReport, leadSourceLabel, relativeTimeLabel } from "@/features/system/activity-report";
import { LiveActivityReport } from "@/features/admin/dashboard/LiveActivityReport";
import { buildPageList, pageDetailsForm, pageDetailsPayload } from "@/features/admin/pages/page-list";
import { PagesManagerClient } from "@/features/admin/pages/PagesManagerClient";

const nav = (label: string, href: string): NavItem => ({ id: `nav_${label}`, label, href, isVisible: true, order: 99 });
const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");
const seed = () => createInitialSeedSnapshot();

afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(revalidateAllPublicContent).mockClear();
  vi.mocked(revalidateCustomPagePaths).mockClear();
});

function authAs(role: "SUPER_ADMIN" | "EDITOR" | "AUTHOR" = "SUPER_ADMIN") {
  vi.mocked(requireAdminApiAuth).mockResolvedValue({
    ok: true,
    user: { id: "usr_1", email: "o@montolab.com", name: "Owner", role } as never,
    settings: seed().siteSettings,
  });
}

function patchRequest(body: unknown) {
  return new Request("http://localhost/api/admin/pages", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function customPage(over: Partial<PageDocument> = {}): PageDocument {
  return {
    id: "page_projects",
    slug: "projects",
    title: "Projects",
    status: "draft",
    scheduledFor: null,
    sections: [],
    draftSections: [
      { id: "s1", type: "rich_text", title: "Hello", subtitle: "", isVisible: true, order: 1, config: {} },
    ],
    seo: { seoTitle: "Old title", seoDescription: "Old description", noIndex: false },
    updatedAt: "2026-11-01T00:00:00.000Z",
    ...over,
  };
}

describe("Phase 35 — publish reaches the live site", () => {
  it("revalidates the literal and the URL-encoded path (opennextjs-netlify #3589)", () => {
    expect(pathVariants("/about")).toEqual(["/about"]);
    expect(pathVariants("/case-studies/café")).toEqual(["/case-studies/café", "/case-studies/caf%C3%A9"]);
    expect(pathVariants("/case-studies/caf%C3%A9")).toEqual(["/case-studies/caf%C3%A9"]);
    expect(pathVariants("/bad/%E0%A4%A")).toEqual(["/bad/%E0%A4%A"]);
  });

  it("purges the Netlify CDN only with Netlify's runtime credentials and never throws", async () => {
    resetNetlifyPurgeStateForTests();
    expect(isNetlifyPurgeAvailable()).toBe(false); // tests / local / Cloudflare: no-op
    expect(await purgeNetlifyCdnCache()).toBe("skipped");
    expect(isNetlifyPurgeAvailable({ SITE_ID: "site-1" })).toBe(false);

    const env = { NETLIFY_PURGE_API_TOKEN: "tok_123", SITE_ID: "site-1" };
    const calls: { url: string; init: RequestInit }[] = [];
    const ok = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init: init ?? {} });
      return new Response(null, { status: 202 });
    }) as unknown as typeof fetch;
    expect(await purgeNetlifyCdnCache({ env, fetcher: ok, force: true })).toBe("purged");
    expect(calls[0].url).toBe("https://api.netlify.com/api/v1/purge");
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe("Bearer tok_123");
    // Whole-site purge: site id only, no cache_tags (an empty list would purge nothing).
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ site_id: "site-1" });
    // Debounced unless forced.
    expect(await purgeNetlifyCdnCache({ env, fetcher: ok })).toBe("purged");
    expect(calls).toHaveLength(1);

    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const failing = vi.fn(async () => new Response(null, { status: 429 })) as unknown as typeof fetch;
    expect(await purgeNetlifyCdnCache({ env, fetcher: failing, force: true })).toBe("failed");
    const throwing = vi.fn(async () => {
      throw new TypeError("network down");
    }) as unknown as typeof fetch;
    expect(await purgeNetlifyCdnCache({ env, fetcher: throwing, force: true })).toBe("failed");
    expect(warn.mock.calls.flat().join(" ")).not.toContain("tok_123");
    resetNetlifyPurgeStateForTests();
  });

  it("every public page carries a render stamp the Admin can read", () => {
    expect(read("src/app/(website)/layout.tsx")).toContain("RENDER_STAMP_META_NAME");
    expect(readRenderStamp(`<head><meta name="${RENDER_STAMP_META_NAME}" content="1795000000123"/></head>`)).toBe(
      1795000000123
    );
    expect(readRenderStamp(`<meta content="1795000000123" name="${RENDER_STAMP_META_NAME}">`)).toBe(1795000000123);
    expect(readRenderStamp("<html></html>")).toBeNull();
    expect(readRenderStamp(`<meta name="${RENDER_STAMP_META_NAME}" content="abc">`)).toBeNull();
  });

  it("confirms a publish against the real live page (live, still stale, unknown)", async () => {
    const sleep = async () => undefined;
    const serverNow = 1_800_000_000_000;
    const make = (stamps: (number | null)[]) => {
      let i = 0;
      return vi.fn(async (url: string) => {
        if (url === "/api/admin/cache/refresh") {
          return new Response(JSON.stringify({ ok: true, serverNow }), { status: 200 });
        }
        const stamp = stamps[Math.min(i++, stamps.length - 1)];
        return new Response(stamp ? `<meta name="${RENDER_STAMP_META_NAME}" content="${stamp}">` : "<p>", {
          status: 200,
        });
      });
    };
    const live = await confirmLivePublish(["/about"], {
      fetcher: make([serverNow - 60_000, serverNow + 900]),
      sleep,
      attempts: 4,
    });
    expect(live).toMatchObject({ state: "live", path: "/about", attempts: 2 });
    expect(livePublishMessage(live)).toContain("Live ✓");

    const stale = await confirmLivePublish(["/about"], { fetcher: make([serverNow - 1]), sleep, attempts: 3 });
    expect(stale.state).toBe("pending");
    expect(livePublishMessage(stale)).toContain("Refresh live site");

    const noRefresh = vi.fn(async () => new Response("{}", { status: 403 }));
    expect((await confirmLivePublish(["/"], { fetcher: noRefresh, sleep })).state).toBe("unknown");
  });

  it("pins the Netlify Next.js adapter to a version with the stale-page fix", () => {
    const toml = read("netlify.toml");
    expect(toml).toContain('package = "@netlify/plugin-nextjs"');
    expect(toml).not.toMatch(/^\s*command\s*=/m); // build command stays in the Netlify UI
    expect(toml).not.toMatch(/DATABASE_URL|AUTH_SECRET/);
    const pkg = JSON.parse(read("package.json")) as { devDependencies: Record<string, string> };
    const version = pkg.devDependencies["@netlify/plugin-nextjs"];
    expect(version).toMatch(/^\d+\.\d+\.\d+$/); // exact pin
    const [major, minor, patch] = version.split(".").map(Number);
    expect(major === 5 && (minor > 16 || (minor === 16 && patch >= 4))).toBe(true);
  });

  it("Phase 35.1: slow Windows PCs do not time out the test suite", () => {
    const config = read("vitest.config.ts");
    expect(config).toContain("testTimeout: 30_000");
    expect(read("tests/preflight-accuracy-phase1.test.ts")).toContain("}, 120_000);");
  });

  it("the refresh API is admin-only, never cached and caps the path list", () => {
    const route = read("src/app/api/admin/cache/refresh/route.ts");
    expect(route).toContain('requireAdminApiAuth(request, "dashboard:view")');
    expect(route).toContain("no-store");
    expect(route).toContain(".slice(0, 20)");
    expect(route).toContain("SAFE_PUBLIC_PATH");
  });
});

describe("Phase 35 — page title, SEO & publish from Admin → Pages", () => {
  it("PUT from the theme editor (no title/SEO) keeps the saved SEO", async () => {
    authAs();
    const existing = customPage({ status: "published", sections: customPage().draftSections! });
    vi.spyOn(db, "getPageBySlug").mockResolvedValue(existing);
    const save = vi.spyOn(db, "savePage").mockImplementation(async (doc) => doc);
    vi.spyOn(db, "recordAuditLog").mockResolvedValue(undefined as never);
    const res = await PUT(
      new Request("http://localhost/api/admin/pages", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: "projects", sections: existing.draftSections, publish: true }),
      })
    );
    expect(res.status).toBe(200);
    const saved = save.mock.calls[0][0];
    expect(saved.title).toBe("Projects");
    expect(saved.seo?.seoTitle).toBe("Old title");
    expect(saved.seo?.seoDescription).toBe("Old description");
    expect(revalidateAllPublicContent).toHaveBeenCalled();
  });

  it("PATCH save stores SEO as a draft; publish makes title + SEO + layout live", async () => {
    authAs();
    let stored = customPage();
    vi.spyOn(db, "getPageBySlug").mockImplementation(async () => stored);
    vi.spyOn(db, "savePage").mockImplementation(async (doc) => {
      stored = doc;
      return doc;
    });
    vi.spyOn(db, "recordAuditLog").mockResolvedValue(undefined as never);
    const live = seed().siteSettings;
    const draft: SiteSettings = {
      ...live,
      navigation: [...live.navigation, nav("Projects", "/projects")],
    };
    vi.spyOn(db, "getSiteSettings").mockResolvedValue(live);
    vi.spyOn(db, "getSiteSettingsDraft").mockResolvedValue(draft);
    const saveSettings = vi.spyOn(db, "saveSiteSettings").mockImplementation(async (s) => s);

    const saveRes = await PATCH(
      patchRequest({ slug: "projects", action: "save", seo: { seoTitle: "New <b>title</b>" } })
    );
    expect(saveRes.status).toBe(200);
    expect(stored.draftSeo?.seoTitle).toBe("New title");
    expect(stored.draftSeo?.seoDescription).toBe("Old description"); // untouched fields kept
    expect(stored.seo?.seoTitle).toBe("Old title"); // live unchanged until publish
    expect(stored.status).toBe("draft");
    expect(revalidateAllPublicContent).not.toHaveBeenCalled();

    const pubRes = await PATCH(patchRequest({ slug: "projects", action: "publish", title: "Our projects" }));
    const json = (await pubRes.json()) as { page: PageDocument; serverNow: number };
    expect(pubRes.status).toBe(200);
    expect(typeof json.serverNow).toBe("number");
    expect(stored.status).toBe("published");
    expect(stored.title).toBe("Our projects");
    expect(stored.seo?.seoTitle).toBe("New title");
    expect(stored.sections).toEqual(stored.draftSections);
    expect(saveSettings.mock.calls[0][0].navigation.some((n) => n.href === "/projects")).toBe(true);
    expect(revalidateAllPublicContent).toHaveBeenCalled();
    expect(revalidateCustomPagePaths).toHaveBeenCalledWith("projects");
  });

  it("PATCH guards: built-in pages cannot be unpublished, roles without publish get 403", async () => {
    authAs();
    vi.spyOn(db, "getPageBySlug").mockResolvedValue(null);
    expect((await PATCH(patchRequest({ slug: "about", action: "unpublish" }))).status).toBe(400);
    // Slugs are sanitised ("../etc" → "etc"), and a page that does not exist is never created by PATCH.
    expect((await PATCH(patchRequest({ slug: "../etc", action: "save" }))).status).toBe(404);
    expect((await PATCH(patchRequest({ slug: "projects", action: "bogus" }))).status).toBe(400);
    authAs("AUTHOR");
    expect((await PATCH(patchRequest({ slug: "about", action: "publish" }))).status).toBe(403);
  });

  it("publishing a page promotes only its own draft menu links", () => {
    const live = seed().siteSettings;
    const draft: SiteSettings = {
      ...live,
      navigation: [...live.navigation, nav("Projects", "/projects"), nav("X", "/x")],
      footerLinks: {
        ...live.footerLinks,
        company: [...live.footerLinks.company, nav("Projects", "/projects")],
      },
    };
    const promoted = promotePageLinksToLive(live, draft, "/projects")!;
    expect(promoted.navigation.filter((n) => n.href === "/projects")).toHaveLength(1);
    expect(promoted.navigation.some((n) => n.href === "/x")).toBe(false);
    expect(promoted.footerLinks.company.some((n) => n.href === "/projects")).toBe(true);
    expect(promotePageLinksToLive(promoted, draft, "/projects")).toBeNull(); // already live
  });

  it("lists every page with an honest status and builds the PATCH body", () => {
    const pages = [
      customPage(),
      customPage({ slug: "launch", title: "Launch", status: "scheduled", scheduledFor: "2030-01-01T09:00:00.000Z" }),
      { ...customPage({ slug: "about", title: "About", status: "published" }), sections: [] },
    ];
    const rows = buildPageList(pages);
    const bySlug = Object.fromEntries(rows.map((r) => [r.slug, r]));
    expect(bySlug.home.state).toBe("default");
    expect(bySlug.about.state).toBe("live-changes");
    expect(bySlug.projects).toMatchObject({ kind: "custom", path: "/projects", state: "draft" });
    expect(bySlug.launch.state).toBe("scheduled");
    expect(rows.findIndex((r) => r.slug === "projects")).toBeGreaterThan(rows.findIndex((r) => r.slug === "about"));

    const form = { ...pageDetailsForm(bySlug.projects), seoTitle: "  Hi  " };
    expect(form.seoDescription).toBe("Old description");
    const body = pageDetailsPayload("projects", form, "publish");
    expect(body).toMatchObject({ slug: "projects", action: "publish", scheduledFor: null });
    expect(body.seo.seoTitle).toBe("Hi");
  });

  it("Admin → Pages renders the list with new page, SEO and design actions", () => {
    const html = renderToStaticMarkup(
      <PagesManagerClient initialPages={[customPage()]} canPublish canManageSettings brand="Montolab" />
    );
    expect(html).toContain('data-testid="pages-manager"');
    expect(html).toContain('data-testid="new-page-button"');
    expect(html).toContain("Title &amp; SEO");
    // Phase 36: created pages (and home) open in the drag-and-drop page builder.
    expect(html).toContain('href="/admin/builder?page=projects"');
    // Phase 37: built-in inner pages open in the page builder too.
    expect(html).toContain('href="/admin/builder?page=services"');
    expect(html).toContain('aria-label="Delete Projects"');
    const readOnly = renderToStaticMarkup(
      <PagesManagerClient initialPages={[customPage()]} canPublish={false} canManageSettings={false} />
    );
    expect(readOnly).not.toContain('data-testid="new-page-button"');
    expect(readOnly).not.toContain("aria-label=\"Delete");
  });
});

describe("Phase 35 — Admin sidebar owns everything that is not theme", () => {
  it("maps content libraries to their own Admin pages and old ?tab= links", () => {
    expect(ADMIN_CONTENT_ROUTES.map((r) => r.slug)).toEqual([
      "blog",
      "services",
      "case-studies",
      "faqs",
      "testimonials",
      "team",
    ]);
    expect(adminContentHref("case_study")).toBe("/admin/content/case-studies");
    expect(adminContentRouteBySlug("faqs")?.tab).toBe("faq");
    expect(adminContentRouteBySlug("nope")).toBeNull();
    expect(adminContentHrefForLegacyTab("testimonial")).toBe("/admin/content/testimonials");
    expect(adminContentHrefForLegacyTab("<script>")).toBe("/admin/content/blog");
    expect(adminContentHrefForLegacyTab(undefined)).toBe("/admin/content/blog");
    const page = read("src/app/admin/(protected)/content/[type]/page.tsx");
    expect(page).toContain("notFound()");
    expect(page).toContain("AccessDeniedCard");
    expect(page).toContain("post.authorId === user.id");
  });

  it("Site settings and the theme editor never overwrite each other's changes", () => {
    const base = seed().siteSettings;
    const latest = { ...base, tagline: "Saved by the theme editor" };
    const current = { ...base, contactEmail: "hello@montolab.com" };
    const merged = mergeChangedSettings(latest, base, current);
    expect(merged.tagline).toBe("Saved by the theme editor");
    expect(merged.contactEmail).toBe("hello@montolab.com");
    const client = read("src/features/admin/SiteSettingsClient.tsx");
    expect(client).toContain("fetchLatestSettingsDraft()");
    expect(client).toContain("mergeChangedSettings(");
    const page = read("src/app/admin/(protected)/settings/page.tsx");
    expect(page).toContain('["business", "pricing", "notfound"]');
    expect(page).toContain('requireAdminPageAuth("settings:manage")');
  });

  it("brand, pages and settings are real sidebar pages with their own permissions", () => {
    expect(read("src/app/admin/(protected)/brand/page.tsx")).toContain('requireAdminPageAuth("brand:manage")');
    expect(read("src/app/admin/(protected)/pages/page.tsx")).toContain("PagesManagerClient");
    const editorPage = read("src/app/admin/editor/page.tsx");
    expect(editorPage).toContain("initialSlug");
    expect(read("src/components/admin/AdminShell.tsx")).toContain('label: "Pages"');
  });
});

describe("Phase 35 — live report on the Admin dashboard", () => {
  const NOW = Date.parse("2026-11-22T12:00:00.000Z");
  const lead = (over: Partial<LeadRecord>): LeadRecord =>
    ({
      id: over.id ?? "l1",
      name: "Sara",
      email: "s@x.com",
      company: "Acme",
      industry: "",
      interestedService: "Automation",
      businessProblem: "",
      privacyConsent: true,
      status: "New",
      source: "contact_page:simple",
      isDuplicateFlag: false,
      followUpDate: null,
      emailNotificationStatus: "sent",
      notes: [],
      createdAt: "2026-11-22T11:00:00.000Z",
      updatedAt: "2026-11-22T11:00:00.000Z",
      ...over,
    }) as LeadRecord;

  it("summarises leads, submissions by source and open errors", () => {
    const report = buildActivityReport({
      now: NOW,
      leadsVisible: true,
      leads: [
        lead({ id: "a" }),
        lead({ id: "b", source: "footer_subscribe", status: "Contacted", createdAt: "2026-11-21T08:00:00.000Z" }),
        lead({ id: "c", source: "home_neural_contact:enquiry", createdAt: "2026-11-01T08:00:00.000Z" }),
      ],
      incidents: [
        {
          id: "i1",
          severity: "critical",
          source: "api",
          route: "/api/leads",
          message: "boom",
          occurrences: 3,
          firstSeenAt: "2026-11-22T10:00:00.000Z",
          lastSeenAt: "2026-11-22T11:30:00.000Z",
          resolved: false,
        },
        {
          id: "i2",
          severity: "warning",
          source: "client_runtime",
          route: "/",
          message: "old",
          occurrences: 1,
          firstSeenAt: "2026-11-01T10:00:00.000Z",
          lastSeenAt: "2026-11-01T10:00:00.000Z",
          resolved: true,
        },
      ],
      databaseErrors: [{ timestamp: "2026-11-22T11:59:00.000Z", code: "DB_TIMEOUT" as never, message: "slow" }],
    });
    expect(report.leads.newCount).toBe(2);
    expect(report.leads.today).toBe(1);
    expect(report.leads.last24h).toBe(1);
    expect(report.leads.last7d).toBe(2);
    expect(report.leads.daily).toHaveLength(7);
    expect(report.leads.daily.at(-1)).toEqual({ date: "2026-11-22", count: 1 });
    expect(report.leads.bySource.map((s) => s.label)).toEqual(["Contact page form", "Newsletter (footer)"]);
    expect(report.leads.recent[0].id).toBe("a");
    expect(report.errors).toMatchObject({ unresolved: 1, critical: 1, last24h: 1, databaseEvents24h: 1 });
    expect(report.status).toBe("critical");
  });

  it("hides lead data from roles without leads:view", () => {
    const report = buildActivityReport({
      now: NOW,
      leadsVisible: false,
      leads: [lead({})],
      incidents: [],
      databaseErrors: [],
    });
    expect(report.leads.newCount).toBe(0);
    expect(report.leads.recent).toEqual([]);
    expect(report.status).toBe("healthy");
    const route = read("src/app/api/admin/system/activity/route.ts");
    expect(route).toContain('"leads:view"');
    expect(route).toContain("no-store");
  });

  it("labels sources and times for humans", () => {
    expect(leadSourceLabel("footer_subscribe")).toBe("Newsletter (footer)");
    expect(leadSourceLabel("ecosystem_zapier")).toBe("Ecosystem zapier");
    expect(leadSourceLabel("")).toBe("Website contact form");
    expect(relativeTimeLabel("2026-11-22T11:59:40.000Z", NOW)).toBe("just now");
    expect(relativeTimeLabel("2026-11-22T11:00:00.000Z", NOW)).toBe("1 h ago");
  });

  it("the dashboard renders the live report and polls the no-store API", () => {
    const report = buildActivityReport({ now: NOW, leadsVisible: true, leads: [lead({})], incidents: [], databaseErrors: [] });
    const html = renderToStaticMarkup(<LiveActivityReport initialReport={report} />);
    expect(html).toContain('data-testid="live-activity-report"');
    expect(html).toContain("New leads");
    expect(html).toContain("Form submissions");
    expect(html).toContain("Open site errors");
    expect(html).toContain("Contact page form");
    const client = read("src/features/admin/dashboard/LiveActivityReport.tsx");
    expect(client).toContain('"/api/admin/system/activity"');
    expect(client).toContain("ACTIVITY_REPORT_POLL_MS");
    expect(read("src/app/admin/(protected)/page.tsx")).toContain("<LiveActivityReport");
  });
});
