#!/usr/bin/env node
/**
 * Montolab launch gate (`npm run launch:check -- --url https://your-domain.com`).
 *
 * Checks the LIVE deployment — what `npm run preflight` cannot see:
 *   - http:// -> https:// redirect, www/apex canonical redirect
 *   - production security headers (HSTS, hardened public CSP, admin nonce CSP)
 *   - /api/health liveness, real 404s, no downloadable secrets/DB files
 *   - robots.txt + sitemap use the canonical origin (no localhost / preview hosts)
 *   - every sitemap page: HTTP 200, canonical on the right origin, not noindex,
 *     no unfilled {{PLACEHOLDER}} owner content, no localhost references
 *   - og:image reachable; /admin/setup closed after the first admin exists
 *
 * Read-only: only GET requests, never submits forms, never logs header values.
 *
 * Options:
 *   --url <origin>        live site origin (or LAUNCH_URL env)
 *   --max-pages <n>       sitemap pages to fetch (default 60)
 *   --env-file <path>     ALSO run `preflight --mode=production` with that env file
 *                         (e.g. after `vercel env pull .env.production.local`)
 *   --allow-http          local rehearsal against http://127.0.0.1 (skips HTTPS checks)
 *   --alias <origin>      extra host that must 301 to the canonical site or answer noindex,
 *                         e.g. --alias https://montolab.netlify.app (repeatable; or LAUNCH_ALIASES, comma-separated)
 * Exit codes: 0 ready · 1 blocking problems · 2 could not run.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { robotsBlocksSearchEngines, sitemapPaths } from "./quality/seo-rules.mjs";
import {
  SENSITIVE_PATHS,
  alternateHost,
  evaluateAdminHeaders,
  evaluateAlternateHost,
  evaluateHttpRedirect,
  evaluateLivePage,
  evaluateLiveness,
  evaluateNotFound,
  evaluateOgImage,
  evaluatePublicHeaders,
  evaluateSensitivePath,
  evaluateSetupPage,
  evaluateSitemapOrigins,
  parseLaunchOrigin,
  readHeadMeta,
} from "./quality/launch-rules.mjs";
import { crawlInternalLinks, evaluateLinkCrawl } from "./quality/link-crawler.mjs";

const TIMEOUT_MS = 20_000;
const CORE_ROUTES = ["/", "/services", "/pricing", "/about", "/contact", "/blog", "/case-studies", "/faq"];

const headersObject = (res) => Object.fromEntries(res.headers.entries());

/**
 * @param {{ origin: string, allowHttp?: boolean, maxPages?: number, fetchImpl?: typeof fetch, log?: (line: string) => void }} options
 */
export async function runLaunchCheck({ origin, allowHttp = false, maxPages = 60, aliases = [], fetchImpl = fetch, log = () => {} }) {
  const canonicalOrigin = parseLaunchOrigin(origin, { allowHttp });
  const https = canonicalOrigin.startsWith("https:");
  const findings = [];
  const add = (where, list) => list.forEach((f) => findings.push({ where, ...f }));
  const request = async (url, init = {}) => {
    try {
      return await fetchImpl(url, { redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "user-agent": "MontolabLaunchCheck/1.0" }, ...init });
    } catch (error) {
      return { status: 0, error, headers: new Headers(), text: async () => "" };
    }
  };

  // 1. Home page + public headers (must answer directly, no redirect chain).
  log("· home page & security headers");
  const home = await request(`${canonicalOrigin}/`);
  if (home.status === 0) {
    add("/", [{ level: "error", rule: "reachable", message: `site unreachable: ${String(home.error?.cause?.code || home.error?.message || home.error)}` }]);
    return { canonicalOrigin, findings, pages: [] };
  }
  const homeHtml = await home.text();
  if (home.status !== 200) add("/", [{ level: "error", rule: "status", message: `home page answered HTTP ${home.status}${home.headers.get("location") ? ` -> ${home.headers.get("location")}` : ""} — use the canonical origin` }]);
  add("/", evaluatePublicHeaders(headersObject(home), { https }));

  // 2. HTTPS + canonical host redirects.
  if (https) {
    log("· http -> https and www/apex redirects");
    const plain = await request(canonicalOrigin.replace(/^https:/, "http:") + "/");
    add("http://", evaluateHttpRedirect(plain.status, plain.headers.get("location"), canonicalOrigin));
    const twin = alternateHost(new URL(canonicalOrigin).hostname);
    if (twin) {
      const alt = await request(`https://${twin}/`);
      add(`https://${twin}`, evaluateAlternateHost(alt.status === 0 ? { unreachable: true } : { status: alt.status, location: alt.headers.get("location"), robots: alt.headers.get("x-robots-tag") }, canonicalOrigin));
    }
  }
  // Phase 40 (A10): extra hosts (e.g. https://<site>.netlify.app) must not serve an indexable copy.
  for (const alias of aliases) {
    let aliasOrigin = "";
    try { aliasOrigin = new URL(alias).origin; } catch { add(alias, [{ level: "warn", rule: "canonical-host", message: "--alias is not a valid URL" }]); continue; }
    if (aliasOrigin === canonicalOrigin) continue;
    const res = await request(`${aliasOrigin}/about`);
    add(aliasOrigin, evaluateAlternateHost(res.status === 0 ? { unreachable: true } : { status: res.status, location: res.headers.get("location"), robots: res.headers.get("x-robots-tag") }, canonicalOrigin));
  }

  // 3. Admin console headers, setup page, health.
  log("· admin, health, 404 and exposed files");
  const admin = await request(`${canonicalOrigin}/admin/login`);
  if (admin.status !== 200) add("/admin/login", [{ level: "error", rule: "status", message: `admin login answered HTTP ${admin.status}` }]);
  else add("/admin/login", evaluateAdminHeaders(headersObject(admin), { https }));
  add("/admin/setup", evaluateSetupPage((await request(`${canonicalOrigin}/admin/setup`)).status));
  add("/api/health", evaluateLiveness((await request(`${canonicalOrigin}/api/health?probe=liveness`)).status));
  add("/<unknown>", evaluateNotFound((await request(`${canonicalOrigin}/montolab-launch-check-${Date.now()}`)).status));
  for (const p of SENSITIVE_PATHS) {
    const res = await request(canonicalOrigin + p);
    add(p, evaluateSensitivePath(p, res.status, res.headers.get("content-type") || ""));
  }

  // 4. robots.txt + sitemap.
  log("· robots.txt & sitemap");
  const robotsRes = await request(`${canonicalOrigin}/robots.txt`);
  const robots = robotsRes.status === 200 ? await robotsRes.text() : "";
  if (robotsRes.status !== 200) add("/robots.txt", [{ level: "error", rule: "robots", message: `robots.txt answered HTTP ${robotsRes.status}` }]);
  else if (robotsBlocksSearchEngines(robots)) add("/robots.txt", [{ level: "error", rule: "robots", message: "robots.txt blocks the whole site (Disallow: /)" }]);
  const sitemapRes = await request(`${canonicalOrigin}/sitemap.xml`);
  const sitemap = sitemapRes.status === 200 ? await sitemapRes.text() : "";
  if (sitemapRes.status !== 200) add("/sitemap.xml", [{ level: "error", rule: "sitemap", message: `sitemap.xml answered HTTP ${sitemapRes.status}` }]);
  add("/sitemap.xml", evaluateSitemapOrigins(sitemap, robots, canonicalOrigin));

  // 5. Every sitemap page (path-based, so a wrong sitemap host still gets checked here).
  const routes = [...new Set([...CORE_ROUTES, ...sitemapPaths(sitemap)])].slice(0, maxPages);
  log(`· ${routes.length} pages`);
  const pages = [];
  for (const route of routes) {
    const res = route === "/" ? null : await request(canonicalOrigin + route);
    const status = route === "/" ? home.status : res.status;
    const html = route === "/" ? homeHtml : status === 200 ? await res.text() : "";
    const pageFindings = evaluateLivePage({ path: route, status, html, canonicalOrigin });
    pages.push({ path: route, status, problems: pageFindings.length });
    add(route, pageFindings);
  }

  // 5b. Phase 39: every internal link (nav, footer, cards, CTAs) must answer 200 / redirect.
  log("· internal links");
  const crawl = await crawlInternalLinks({
    base: canonicalOrigin,
    startPaths: routes,
    maxPages: Math.max(maxPages * 4, 200),
    headers: { "user-agent": "MontolabLaunchCheck/1.0" },
    fetchImpl: (url, init) => fetchImpl(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) }),
  });
  add("internal links", evaluateLinkCrawl(crawl));

  // 6. Social preview image.
  const ogImage = readHeadMeta(homeHtml).ogImage;
  if (ogImage) {
    const og = await request(new URL(ogImage, canonicalOrigin).href, { redirect: "follow" });
    add("og:image", evaluateOgImage(og.status, og.headers.get("content-type") || ""));
  } else {
    add("og:image", [{ level: "warn", rule: "og-image", message: "home page has no og:image" }]);
  }

  return { canonicalOrigin, findings, pages };
}

function parseArgs(argv) {
  const opts = { url: process.env.LAUNCH_URL || "", maxPages: 60, envFile: "", allowHttp: false, aliases: (process.env.LAUNCH_ALIASES || "").split(",").map((v) => v.trim()).filter(Boolean) };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--url") opts.url = argv[++i] || "";
    else if (a.startsWith("--url=")) opts.url = a.slice(6);
    else if (a === "--max-pages") opts.maxPages = Number(argv[++i]) || 60;
    else if (a === "--alias") { const v = argv[++i]; if (v) opts.aliases.push(v); }
    else if (a === "--env-file") opts.envFile = argv[++i] || "";
    else if (a === "--allow-http") opts.allowHttp = true;
    else if (a === "--help" || a === "-h") opts.help = true;
  }
  return opts;
}

function runProductionPreflight(envFile) {
  const resolved = path.resolve(envFile);
  if (!fs.existsSync(resolved)) return { ok: false, message: `env file not found: ${envFile}` };
  const result = spawnSync(process.execPath, [`--env-file=${resolved}`, "scripts/preflight-check.mjs", "--mode=production"], {
    cwd: process.cwd(),
    stdio: "inherit",
    env: { ...process.env, NODE_ENV: "production" },
  });
  return { ok: result.status === 0, message: result.status === 0 ? "production preflight passed" : "production preflight failed (see output above)" };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || !opts.url) {
    console.log("Usage: npm run launch:check -- --url https://your-domain.com [--env-file .env.production.local] [--max-pages 60]");
    process.exit(opts.help ? 0 : 2);
  }
  const extra = [];
  if (opts.envFile) {
    const pre = runProductionPreflight(opts.envFile);
    extra.push({ where: "preflight", level: pre.ok ? "info" : "error", rule: "preflight", message: pre.message });
  }

  let result;
  try {
    console.log("======================================================================");
    console.log(` Montolab launch check — ${opts.url}`);
    console.log("======================================================================");
    result = await runLaunchCheck({ origin: opts.url, allowHttp: opts.allowHttp, maxPages: opts.maxPages, aliases: opts.aliases, log: (l) => console.log(l) });
  } catch (error) {
    console.error(`[SETUP] ${error.message || error}`);
    process.exit(2);
  }

  const findings = [...extra.filter((f) => f.level !== "info"), ...result.findings];
  const errors = findings.filter((f) => f.level === "error");
  const warnings = findings.filter((f) => f.level === "warn");
  const report = path.join(process.cwd(), "reports", "launch-check.json");
  fs.mkdirSync(path.dirname(report), { recursive: true });
  fs.writeFileSync(report, JSON.stringify({ origin: result.canonicalOrigin, generatedAt: new Date().toISOString(), errors, warnings, pages: result.pages }, null, 2));

  console.log("----------------------------------------------------------------------");
  for (const f of errors) console.log(`  [FAIL] ${f.where.padEnd(24)} ${f.rule}: ${f.message}`);
  for (const f of warnings) console.log(`  [WARN] ${f.where.padEnd(24)} ${f.rule}: ${f.message}`);
  console.log("----------------------------------------------------------------------");
  console.log(` Summary: ${result.pages.length} pages · ${errors.length} error(s) · ${warnings.length} warning(s)`);
  console.log(` Report : ${path.relative(process.cwd(), report)}`);
  console.log(errors.length ? " RESULT : NOT READY — fix the [FAIL] items, redeploy, run again." : " RESULT : READY FOR LAUNCH (review any warnings).");
  process.exit(errors.length ? 1 : 0);
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main();
}

