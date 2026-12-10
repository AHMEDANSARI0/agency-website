import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";

const root = process.cwd();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

async function loadScript(): Promise<Any> {
  return import(path.join(root, "scripts/build-snapshot.mjs"));
}

function fakeSql(kvRows: Array<{ key: string; payload: unknown }>, catalog: Record<string, unknown>) {
  const queries: string[] = [];
  const sql: Any = {
    unsafe: async (q: string) => {
      queries.push(q);
      return q.includes("FROM kv_configs WHERE") ? kvRows : [catalog];
    },
    end: async () => undefined,
  };
  return { sql, queries };
}

const ALL_KV = ["site_settings", "site_settings_draft", "theme_config", "card_motion", "card_motion_draft", "brand_assets", "brand_assets_draft", "service_pillars"];

describe("Phase 10.1 — build renders from the live PostgreSQL content, not the template seed", () => {
  const saved = { phase: process.env.NEXT_PHASE, url: process.env.DATABASE_URL };
  const cwd = process.cwd();
  afterEach(() => {
    process.chdir(cwd);
    if (saved.phase === undefined) delete process.env.NEXT_PHASE; else process.env.NEXT_PHASE = saved.phase;
    if (saved.url === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = saved.url;
    vi.resetModules();
  });

  it("1. npm run build (and Vercel) runs the snapshot step before next build", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
    expect(pkg.scripts.build).toBe("node scripts/build.mjs"); // Phase 29: dispatcher (Cloudflare -> OpenNext)
    expect(pkg.scripts["build:next"]).toBe("node scripts/build-snapshot.mjs && next build");
    const vercel = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
    expect(vercel.buildCommand).toBe("npm run build");
    expect(fs.readFileSync(path.join(root, ".gitignore"), "utf8")).toMatch(/^\.next\/$/m);
    const doc = fs.readFileSync(path.join(root, "DEPLOYMENT_AND_HANDOVER.md"), "utf8");
    expect(doc).toContain("MONTOLAB_BUILD_WITHOUT_DB=true");
    expect(doc).toContain("scripts/build-snapshot.mjs");
  });

  it("2. without a PostgreSQL URL it stays in local-data mode and removes a stale snapshot", async () => {
    const { runBuildSnapshot, SNAPSHOT_REL } = await loadScript();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mt-snap-"));
    const file = path.join(dir, SNAPSHOT_REL);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, "{}");
    const connect = vi.fn();
    for (const url of [undefined, "", "postgresql://postgres:[password]@db.[ref].supabase.co:5432/postgres", "file:./x.db"]) {
      const res = await runBuildSnapshot({ root: dir, env: { DATABASE_URL: url }, connect, log: () => {} });
      expect(res.status).toBe("local");
    }
    expect(connect).not.toHaveBeenCalled();
    expect(fs.existsSync(file)).toBe(false);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("3. writes only published public content, tagged with the database URL hash", async () => {
    const { runBuildSnapshot, SNAPSHOT_REL, databaseUrlHash } = await loadScript();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mt-snap-"));
    const url = "postgresql://u:p@db.example.com:5432/app";
    const { sql, queries } = fakeSql(
      ALL_KV.map((key) => ({ key, payload: { k: key } })),
      { services: [{ slug: "hvac-dispatch-automation" }], case_studies: [], blog_posts: [{ slug: "hvac-post" }], faqs: [], testimonials: [], team_members: [], pages: [{ slug: "home" }], active_redirects: [] }
    );
    const res = await runBuildSnapshot({ root: dir, env: { DATABASE_URL: url }, connect: async () => sql, log: () => {} });
    expect(res.status).toBe("written");
    const snap = JSON.parse(fs.readFileSync(path.join(dir, SNAPSHOT_REL), "utf8"));
    expect(snap.version).toBe(1);
    expect(snap.urlHash).toBe(databaseUrlHash(url));
    expect(JSON.stringify(snap)).not.toContain("u:p@");
    expect(Object.keys(snap.kv).sort()).toEqual(["brand_assets", "card_motion", "service_pillars", "site_settings", "theme_config"]);
    expect(snap.catalog.services.map((s: Any) => s.slug)).toEqual(["hvac-dispatch-automation"]);
    const catalogSql = queries.find((q) => q.includes("FROM services"))!;
    expect(catalogSql).toContain("FROM services WHERE status = 'published'");
    expect(catalogSql).toContain("FROM blog_posts WHERE status = 'published'");
    expect(catalogSql).not.toMatch(/FROM (users|leads|media_assets)/);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("4. an unreachable database stops the build (no template content published) unless explicitly allowed", async () => {
    const { runBuildSnapshot } = await loadScript();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mt-snap-"));
    const lines: string[] = [];
    const url = "postgresql://user:secretpw@db.example.com:5432/app";
    const failing = async () => { throw Object.assign(new Error(`connect ECONNREFUSED for ${url}`), { code: "ECONNREFUSED" }); };
    const res = await runBuildSnapshot({ root: dir, env: { DATABASE_URL: url }, connect: failing, log: (l: string) => lines.push(l) });
    expect(res.status).toBe("error");
    expect(lines.join("\n")).toContain("MONTOLAB_BUILD_WITHOUT_DB=true");
    expect(lines.join("\n")).not.toContain("secretpw");
    const allowed = await runBuildSnapshot({ root: dir, env: { DATABASE_URL: url, MONTOLAB_BUILD_WITHOUT_DB: "true" }, connect: failing, log: () => {} });
    expect(allowed.status).toBe("skipped");
    const fresh = fakeSql([{ key: "site_settings", payload: {} }], {});
    const unseeded = await runBuildSnapshot({ root: dir, env: { DATABASE_URL: url }, connect: async () => fresh.sql, log: () => {} });
    expect(unseeded.status).toBe("unseeded");
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("5. during next build the data layer renders from the snapshot of the SAME database only", async () => {
    const { databaseUrlHash } = await loadScript();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mt-snap-"));
    const seed = createInitialSeedSnapshot();
    const url = "postgresql://u:p@db.example.com:5432/app";
    const file = path.join(dir, ".next", "cache", "montolab", "build-snapshot.json");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const svc = { ...seed.services[0], slug: "hvac-dispatch-automation", status: "published" };
    fs.writeFileSync(file, JSON.stringify({
      version: 1, urlHash: databaseUrlHash(url),
      kv: { site_settings: { ...seed.siteSettings, companyName: "HVAC Co" }, brand_assets: { ...seed.brandAssets, brandName: "HVAC Co" } },
      catalog: { services: [svc], caseStudies: [], blogPosts: [], faqs: [], testimonials: [], teamMembers: [], pages: seed.pages, activeRedirects: [] },
    }));
    process.chdir(dir);
    process.env.NEXT_PHASE = "phase-production-build";
    process.env.DATABASE_URL = url;
    vi.resetModules();
    let mod = await import("@/lib/database/local-snapshot");
    const snap = mod.readLocalSnapshot();
    expect(snap.services.map((s) => s.slug)).toEqual(["hvac-dispatch-automation"]);
    expect(snap.siteSettings.companyName).toBe("HVAC Co");
    expect(snap.brandAssets.brandName).toBe("HVAC Co");
    expect(snap.blogPosts).toEqual([]);

    // A different DATABASE_URL (or outside next build) ignores the snapshot.
    process.env.DATABASE_URL = "postgresql://other:p@db.example.com:5432/app";
    vi.resetModules();
    mod = await import("@/lib/database/local-snapshot");
    expect(mod.readBuildSnapshotForCurrentDatabase()).toBeNull();
    process.env.DATABASE_URL = url;
    delete process.env.NEXT_PHASE;
    vi.resetModules();
    mod = await import("@/lib/database/local-snapshot");
    expect(mod.readBuildSnapshotForCurrentDatabase()).toBeNull();
    process.chdir(cwd);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
