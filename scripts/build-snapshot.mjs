#!/usr/bin/env node
/**
 * Montolab — build snapshot (Phase 10.1)
 *
 * `next build` never opens PostgreSQL sockets (see getPostgresClient). Without
 * this step a site that keeps its content in PostgreSQL was prerendered from
 * the bundled seed/template data: the sitemap listed template slugs, template
 * pages were baked as static HTML and, once the live database took over, those
 * URLs returned 404 — exactly what `npm run audit:site` reported.
 *
 * Runs BEFORE `next build` (package.json "build"): when DATABASE_URL is a real
 * PostgreSQL URL it reads the PUBLISHED public content (same queries as the
 * runtime public catalog) into .next/cache/montolab/build-snapshot.json, which
 * the build then renders from. The file never ships: .next/cache is not
 * deployed and is git-ignored. Drafts, users, leads and media are not read.
 *
 *   No DATABASE_URL            -> local data mode, nothing to do (exit 0)
 *   DB reachable               -> snapshot written (exit 0)
 *   DB not reachable           -> build stops (exit 1) instead of publishing
 *                                 template content. Escape hatch for an
 *                                 intentional offline build:
 *                                 MONTOLAB_BUILD_WITHOUT_DB=true
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

export const SNAPSHOT_REL = path.join(".next", "cache", "montolab", "build-snapshot.json");
export const SNAPSHOT_VERSION = 1;
const KV_KEYS = ["site_settings", "site_settings_draft", "theme_config", "card_motion", "card_motion_draft", "brand_assets", "brand_assets_draft", "service_pillars"];
const PUBLIC_KV_KEYS = ["site_settings", "theme_config", "card_motion", "brand_assets", "service_pillars"];

export function isRealPostgresUrl(raw) {
  const url = String(raw || "").trim();
  if (!url || !/^postgres(ql)?:\/\//i.test(url)) return false;
  return !["[ref]", "[project-ref]", "[password]", "YOUR_PASSWORD", "<password>"].some((t) => url.includes(t)) &&
    !/^replace[-_]with[-_]/i.test(url);
}

/** Same hash as src/lib/database/local-snapshot.ts: the build only uses a snapshot of ITS database. */
export function databaseUrlHash(raw) {
  return crypto.createHash("sha256").update(String(raw || "").trim()).digest("hex");
}

/** Mirrors stripUnsupportedPostgresQueryParams() in src/lib/database/runtime.ts. */
function cleanUrl(raw) {
  const url = String(raw).trim();
  const q = url.indexOf("?");
  if (q === -1) return url;
  const drop = new Set(["pgbouncer", "connection_limit", "pool_timeout", "schema", "supa", "uselibpqcompat"]);
  const kept = url.slice(q + 1).split("&").filter((kv) => kv && !drop.has(kv.split("=")[0].toLowerCase()));
  return kept.length ? `${url.slice(0, q)}?${kept.join("&")}` : url.slice(0, q);
}

function safeError(err) {
  const code = err && typeof err === "object" && "code" in err ? String(err.code) : "";
  const msg = String(err && err.message ? err.message : err).replace(/postgres(ql)?:\/\/[^\s]+/gi, "postgresql://***").slice(0, 220);
  return code ? `${code}: ${msg}` : msg;
}

async function defaultConnect(url) {
  const { default: postgres } = await import("postgres");
  const supabase = /\.supabase\.(co|com)/i.test(url);
  return postgres(cleanUrl(url), {
    max: 1, prepare: false, fetch_types: false, idle_timeout: 5, connect_timeout: 20,
    ...(supabase ? { ssl: "require" } : {}),
  });
}

export async function readPublicContent(sql) {
  const kvRows = await sql.unsafe(
    `SELECT key, payload FROM kv_configs WHERE key IN (${KV_KEYS.map((k) => `'${k}'`).join(", ")})`
  );
  const kv = {};
  for (const row of kvRows) if (PUBLIC_KV_KEYS.includes(row.key)) kv[row.key] = row.payload;
  const rows = await sql.unsafe(`
    SELECT
      (SELECT COALESCE(jsonb_agg(payload ORDER BY sort_order ASC), '[]'::jsonb) FROM services WHERE status = 'published') AS services,
      (SELECT COALESCE(jsonb_agg(payload ORDER BY updated_at DESC), '[]'::jsonb) FROM case_studies WHERE status = 'published') AS case_studies,
      (SELECT COALESCE(jsonb_agg(payload ORDER BY published_at DESC NULLS LAST), '[]'::jsonb) FROM blog_posts WHERE status = 'published') AS blog_posts,
      (SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'category', category, 'order', sort_order, 'isPublished', is_published, 'question', question, 'answer', answer) ORDER BY sort_order ASC), '[]'::jsonb) FROM faqs WHERE is_published = TRUE) AS faqs,
      (SELECT COALESCE(jsonb_agg(payload ORDER BY created_at DESC), '[]'::jsonb) FROM testimonials WHERE is_published = TRUE AND is_authorized = TRUE AND is_verified = TRUE) AS testimonials,
      (SELECT COALESCE(jsonb_agg(payload ORDER BY sort_order ASC), '[]'::jsonb) FROM team_members WHERE is_published = TRUE) AS team_members,
      (SELECT COALESCE(jsonb_agg(payload ORDER BY slug ASC), '[]'::jsonb) FROM pages) AS pages,
      (SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'sourcePath', source_path, 'destinationPath', destination_path, 'permanent', permanent, 'isActive', is_active, 'createdAt', created_at) ORDER BY created_at DESC), '[]'::jsonb) FROM redirects WHERE is_active = TRUE) AS active_redirects
  `);
  const r = rows[0] || {};
  const arr = (v) => (Array.isArray(v) ? v : []);
  return {
    // The runtime seeds an empty database on first use; until then the build
    // keeps the bundled seed so build and runtime still agree.
    seeded: kvRows.length >= KV_KEYS.length,
    kv,
    catalog: {
      services: arr(r.services), caseStudies: arr(r.case_studies), blogPosts: arr(r.blog_posts),
      faqs: arr(r.faqs), testimonials: arr(r.testimonials), teamMembers: arr(r.team_members),
      pages: arr(r.pages), activeRedirects: arr(r.active_redirects),
    },
  };
}

export async function runBuildSnapshot({ root = process.cwd(), env = process.env, connect = defaultConnect, log = console.log } = {}) {
  const file = path.join(root, SNAPSHOT_REL);
  const removeStale = () => { try { fs.rmSync(file, { force: true }); } catch { /* ignore */ } };
  const url = env.DATABASE_URL;
  if (!isRealPostgresUrl(url)) {
    removeStale();
    // Phase 29: on Cloudflare Workers Builds a missing build variable would silently
    // publish the bundled template content (wrong sitemap, template pages). Stop instead.
    if (String(env.WORKERS_CI || "").trim() === "1" && String(env.MONTOLAB_BUILD_WITHOUT_DB || "").trim() !== "true") {
      log("[build-snapshot] ERROR: DATABASE_URL is not available to the Cloudflare build.");
      log("  Cloudflare keeps BUILD variables separate from runtime variables.");
      log("  Fix: Worker -> Settings -> Build -> Variables and secrets -> add DATABASE_URL");
      log("  (same Supabase URL as the runtime secret), then retry the build.");
      log("  For an intentional build from template content set MONTOLAB_BUILD_WITHOUT_DB=true.");
      return { status: "error", file, reason: "missing-build-database-url" };
    }
    log("[build-snapshot] No PostgreSQL DATABASE_URL — building from local data.");
    return { status: "local", file };
  }
  if (String(env.MONTOLAB_BUILD_WITHOUT_DB || "").trim() === "true") {
    removeStale();
    log("[build-snapshot] WARNING: MONTOLAB_BUILD_WITHOUT_DB=true — prerendering seed content; live pages refresh from PostgreSQL after their 10-minute revalidate.");
    return { status: "skipped", file };
  }
  let sql;
  try {
    sql = await connect(url);
    const content = await readPublicContent(sql);
    if (!content.seeded) {
      removeStale();
      log("[build-snapshot] PostgreSQL has no Montolab settings yet (fresh database) — building from seed; the site seeds the database on first request.");
      return { status: "unseeded", file };
    }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const payload = { version: SNAPSHOT_VERSION, createdAt: new Date().toISOString(), urlHash: databaseUrlHash(url), kv: content.kv, catalog: content.catalog };
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload), "utf8");
    fs.renameSync(tmp, file);
    const c = content.catalog;
    log(`[build-snapshot] PostgreSQL content ready for the build: ${c.services.length} services, ${c.caseStudies.length} case studies, ${c.blogPosts.length} blog posts, ${c.pages.length} pages.`);
    return { status: "written", file, counts: { services: c.services.length, caseStudies: c.caseStudies.length, blogPosts: c.blogPosts.length } };
  } catch (err) {
    removeStale();
    const reason = safeError(err);
    log(`[build-snapshot] ERROR: could not read PostgreSQL before the build (${reason}).`);
    log("  The build stops here so template content is never published as your site.");
    log("  Check DATABASE_URL / network and run the build again. For an intentional");
    log("  offline build set MONTOLAB_BUILD_WITHOUT_DB=true.");
    return { status: "error", file, reason };
  } finally {
    if (sql) await sql.end({ timeout: 2 }).catch(() => undefined);
  }
}

/**
 * Phase 32: link-preview cards are drawn by `next build` into public/og/. Start
 * every build empty so cards of deleted pages/posts are not uploaded again.
 */
export function cleanShareCards(root = process.cwd()) {
  const dir = path.join(root, "public", "og");
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ }
  return dir;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const root = process.cwd();
  try {
    // Same env files and precedence as `next build` (production mode).
    const require = createRequire(path.join(root, "package.json"));
    require("@next/env").loadEnvConfig(root, false, { info: () => {}, error: console.error });
  } catch { /* plain process.env */ }
  // Phase 30: Cloudflare Workers Builds checks (site URL, optional Hyperdrive binding).
  const { runCloudflarePrebuild } = await import("./cloudflare-build-config.mjs");
  if (runCloudflarePrebuild({ root }).status === "error") process.exit(1);
  cleanShareCards(root);
  const result = await runBuildSnapshot({ root });
  process.exit(result.status === "error" ? 1 : 0);
}
