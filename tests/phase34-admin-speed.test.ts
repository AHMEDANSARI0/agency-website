import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { legacyAdminRedirectPath } from "@/lib/admin/legacy-routes";
import { inlineSafeIdLiteral } from "@/lib/database/runtime";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

describe("Phase 34 — Admin panel speed", () => {
  it("the protected Admin layout no longer builds the diagnostics report or loads every lead", () => {
    const layout = read("src/app/admin/(protected)/layout.tsx");
    expect(layout).not.toContain("getLiveSiteDiagnosticsReport");
    expect(layout).not.toContain("live-site-report");
    expect(layout).not.toContain("listLeads(");
    expect(layout).toContain("countNewLeads()");
    expect(layout).not.toContain("initialAlertSummary=");
  });

  it("the sidebar alert badge is loaded by the browser right after the page shows", () => {
    const shell = read("src/components/admin/AdminShell.tsx");
    expect(shell).toContain("/api/admin/system/live-report?summary=1");
    expect(shell).toMatch(/if \(initialAlertSummary\) return;[\s\S]{0,200}fetchAlertSummary\(\)/);
    const route = read("src/app/api/admin/system/live-report/route.ts");
    expect(route).toContain("getLiveSiteAlertSummary(");
    expect(route).toContain("requireAdminApiAuth(request, \"dashboard:view\")");
  });

  it("legacy Admin URLs redirect from the middleware to the same places as their page files", () => {
    const params = (q = "") => new URLSearchParams(q);
    // Phase 35: Pages / Site settings / Brand are real Admin pages again — no redirect.
    for (const realPage of ["/admin/pages", "/admin/settings", "/admin/settings/", "/admin/brand"]) {
      expect(legacyAdminRedirectPath(realPage, params())).toBeNull();
    }
    expect(legacyAdminRedirectPath("/admin/cms", params())).toBe("/admin/content/blog");
    expect(legacyAdminRedirectPath("/admin/cms", params("tab=blog"))).toBe("/admin/content/blog");
    expect(legacyAdminRedirectPath("/admin/cms", params("tab=case_study"))).toBe("/admin/content/case-studies");
    expect(legacyAdminRedirectPath("/admin/cms/", params("type=faq"))).toBe("/admin/content/faqs");
    // Same validation as the page file: odd values are dropped, never echoed.
    expect(legacyAdminRedirectPath("/admin/cms", params("tab=%22%3E%3Cx"))).toBe("/admin/content/blog");
    expect(legacyAdminRedirectPath("/admin/cms", params("tab=Blog"))).toBe("/admin/content/blog");
    expect(legacyAdminRedirectPath("/admin/theme", params())).toBe("/admin/editor?area=theme");
    expect(legacyAdminRedirectPath("/admin/storefront", params())).toBe("/admin/editor");
    expect(legacyAdminRedirectPath("/admin/storefront", params("tab=pages"))).toBe("/admin/pages");
    expect(legacyAdminRedirectPath("/admin/storefront", params("tab=site"))).toBe("/admin/settings");
    expect(legacyAdminRedirectPath("/admin/storefront", params("tab=brand"))).toBe("/admin/brand");
    expect(legacyAdminRedirectPath("/admin/storefront", params("tab=content&type=team"))).toBe(
      "/admin/content/team"
    );
    for (const other of ["/admin", "/admin/leads", "/admin/pagesx", "/admin/cms/x", "/pages", "/admin/content/blog"]) {
      expect(legacyAdminRedirectPath(other, params())).toBeNull();
    }

    // The page files (fallback) use the same mapping.
    expect(read("src/app/admin/(protected)/cms/page.tsx")).toContain("adminContentHrefForLegacyTab(");
    expect(read("src/app/admin/(protected)/storefront/page.tsx")).toContain("legacyAdminRedirectPath(");
  });

  it("the middleware only redirects legacy URLs after the session check", () => {
    const mw = read("src/middleware.ts");
    const sessionCheck = mw.indexOf("hasValidEdgeAdminSession(token)");
    const legacy = mw.indexOf("legacyAdminRedirectPath(pathname");
    expect(sessionCheck).toBeGreaterThan(0);
    expect(legacy).toBeGreaterThan(sessionCheck);
  });

  it("inlines only strictly validated ids (one round trip, no injection surface)", () => {
    expect(inlineSafeIdLiteral("usr_0123abcd4567ef89")).toBe("'usr_0123abcd4567ef89'");
    expect(inlineSafeIdLiteral("usr_founder_admin")).toBe("'usr_founder_admin'");
    for (const bad of [
      "",
      "usr_1' OR '1'='1",
      "usr 1",
      "usr_1;DROP TABLE users",
      "usr_\u00e9",
      "a".repeat(97),
      'x"y',
      "x\\y",
    ]) {
      expect(inlineSafeIdLiteral(bad)).toBeNull();
    }
    expect(inlineSafeIdLiteral(42)).toBeNull();
    expect(inlineSafeIdLiteral(null)).toBeNull();
    expect(inlineSafeIdLiteral(undefined)).toBeNull();
  });

  it("hot queries avoid the extra Describe round trip and the schema check is two queries", () => {
    const users = read("src/lib/database/repositories/users-repository.ts");
    expect(users).toContain("inlineSafeIdLiteral(id)");
    // Fallback to the parameterised query is kept for any id that is not safe to inline.
    expect(users).toContain("sql<UserRow[]>`SELECT * FROM users WHERE id = ${id} LIMIT 1`");

    const health = read("src/lib/database/repositories/backups-health-repository.ts");
    expect(health.match(/information_schema\.columns/g)).toHaveLength(1);
    expect(health.match(/information_schema\.tables/g)).toHaveLength(1);
    expect(health).not.toContain("await sql`SELECT 1`");
  });

  it("Admin content lists share one bundle query (drafts included, same ordering)", () => {
    const runtime = read("src/lib/database/runtime.ts");
    const bundle = runtime.slice(runtime.indexOf("export async function loadPostgresAdminContentBundle"));
    const body = bundle.slice(0, bundle.indexOf("\n}\n"));
    expect(body).toContain("FROM services) AS services");
    expect(body).toContain("ORDER BY sort_order ASC), '[]'::jsonb) FROM services)");
    expect(body).toContain("ORDER BY updated_at DESC), '[]'::jsonb) FROM case_studies)");
    expect(body).toContain("ORDER BY updated_at DESC), '[]'::jsonb) FROM blog_posts)");
    expect(body).toContain("ORDER BY created_at DESC), '[]'::jsonb) FROM testimonials)");
    expect(body).toContain("ORDER BY sort_order ASC), '[]'::jsonb) FROM team_members)");
    expect(body).not.toMatch(/WHERE status = 'published'|is_published = TRUE/);
    expect(body).not.toContain("expiresAt");
  });

  it("local mode: the shared bundle returns the same lists as before", async () => {
    const { db } = await import("@/lib/database");
    const { readLocalSnapshot } = await import("@/lib/database/local-snapshot");
    const snap = readLocalSnapshot();
    const [services, cases, posts, faqs, testimonials, team] = await Promise.all([
      db.listServices(false),
      db.listCaseStudies(false),
      db.listBlogPosts(false),
      db.listFaqs(false),
      db.listTestimonials(false),
      db.listTeamMembers(false),
    ]);
    expect(services.map((s) => s.id)).toEqual(
      [...snap.services].sort((a, b) => a.order - b.order).map((s) => s.id)
    );
    expect(cases.map((c) => c.id)).toEqual(snap.caseStudies.map((c) => c.id));
    expect(posts.map((p) => p.id)).toEqual(snap.blogPosts.map((p) => p.id));
    expect(faqs.map((f) => f.id)).toEqual([...snap.faqs].sort((a, b) => a.order - b.order).map((f) => f.id));
    expect(testimonials.map((t) => t.id)).toEqual(snap.testimonials.map((t) => t.id));
    expect(team.map((m) => m.id)).toEqual(
      [...snap.teamMembers].sort((a, b) => a.order - b.order).map((m) => m.id)
    );
    // Published variants are untouched.
    const published = await db.listServices(true);
    expect(published.every((s) => s.status === "published")).toBe(true);
  });

  it("local mode: the alert summary is cached briefly, fresh=1 rebuilds it", async () => {
    const mod = await import("@/features/system/live-site-report");
    mod.resetLiveSiteAlertSummaryCache();
    const first = await mod.getLiveSiteAlertSummary();
    const second = await mod.getLiveSiteAlertSummary();
    expect(second).toBe(first);
    const fresh = await mod.getLiveSiteAlertSummary({ fresh: true });
    expect(fresh).not.toBe(first);
    expect(Object.keys(fresh).sort()).toEqual(
      [
        "checkedAt",
        "criticalCount",
        "healthyCount",
        "overallStatus",
        "score",
        "topAlertSeverity",
        "topAlertTitle",
        "unresolvedIncidentCount",
        "warningCount",
      ].sort()
    );
    // Expired entries are rebuilt.
    const later = await mod.getLiveSiteAlertSummary({ now: Date.now() + mod.LIVE_ALERT_SUMMARY_TTL_MS + 1 });
    expect(later).not.toBe(fresh);
    mod.resetLiveSiteAlertSummaryCache();
  });

  it("Admin page auth is memoised per request (layout + page read the user once)", () => {
    const auth = read("src/lib/auth/server.ts");
    expect(auth).toContain('import { cache } from "react"');
    expect(auth).toMatch(/const getCurrentAdminUserForRequest = cache\(/);
    expect(auth).toMatch(/const getSiteSettingsForRequest = cache\(/);
    // API routes keep their own (uncached) checks.
    expect(auth).toMatch(/export async function requireAdminApiAuth[\s\S]*verifyAdminWriteOrigin\(request\)/);
  });
});
