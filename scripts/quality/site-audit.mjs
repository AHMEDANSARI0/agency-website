#!/usr/bin/env node
/**
 * Montolab SEO + Accessibility gate (`npm run audit:site`).
 *
 * - Audits AUDIT_BASE_URL when set; otherwise boots a temporary `next start`
 *   on 127.0.0.1:AUDIT_PORT (default 3199) from the existing `.next` build.
 * - Crawls robots.txt, sitemap.xml and every public route found there
 *   (plus the core static routes), then for each page:
 *     SEO : status, lang, title, meta description, canonical, single <h1>,
 *           Open Graph, robots/noindex, JSON-LD validity, duplicate titles.
 *     A11y: axe-core WCAG 2.0/2.1 A + AA rules; "critical"/"serious" fail.
 *     CSP : header present with the hardened directives, and zero
 *           securitypolicyviolation events while the page loads/scrolls
 *           (the browser enforces the real policy — no CSP bypass).
 *     No-JS: with JavaScript disabled the <h1> and most text must be visible.
 *     Links: every internal link found on any page (nav, footer, cards, CTAs)
 *           must not answer 4xx / 5xx (Phase 39 crawler).
 * - Writes reports/site-audit.json and exits 1 on any error-level finding.
 *
 * Needs a Chromium for playwright-core once per machine:
 *   npx playwright-core install chromium
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { createRequire } from "node:module";
import {
  classifyAxeViolations,
  evaluateNoJs,
  evaluatePageCsp,
  evaluatePageSeo,
  evaluateRobotsTxt,
  evaluateSiteSeo,
  sitemapPaths,
} from "./seo-rules.mjs";
import { crawlInternalLinks, evaluateLinkCrawl } from "./link-crawler.mjs";

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const PORT = Number(process.env.AUDIT_PORT || 3199);
const EXPLICIT = process.env.AUDIT_BASE_URL?.trim().replace(/\/$/, "");
const MAX_ROUTES = Number(process.env.AUDIT_MAX_ROUTES || 60);
const CORE_ROUTES = ["/", "/services", "/solutions", "/case-studies", "/pricing", "/how-it-works", "/about", "/team", "/demos", "/blog", "/faq", "/contact", "/privacy-policy", "/terms-of-service", "/cookie-policy"];
const NOINDEX_ROUTES = [/^\/admin/, /^\/404-preview/];
const REPORT = path.join(ROOT, "reports", "site-audit.json");

const portOpen = (port) =>
  new Promise((resolve) => {
    const s = net.connect(port, "127.0.0.1");
    s.once("connect", () => { s.destroy(); resolve(true); });
    s.once("error", () => resolve(false));
  });

async function bootServer() {
  if (!fs.existsSync(path.join(ROOT, ".next", "BUILD_ID"))) {
    console.error("[audit:site] No production build found. Run `npm run build` first (or set AUDIT_BASE_URL).");
    process.exit(2);
  }
  if (await portOpen(PORT)) {
    console.error(`[audit:site] Port ${PORT} is busy. Set AUDIT_PORT or AUDIT_BASE_URL.`);
    process.exit(2);
  }
  const nextBin = require.resolve("next/dist/bin/next");
  const child = spawn(process.execPath, [nextBin, "start", "-H", "127.0.0.1", "-p", String(PORT)], {
    cwd: ROOT,
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  const started = Date.now();
  while (Date.now() - started < 60_000) {
    if (child.exitCode !== null) break;
    if (await portOpen(PORT)) return child;
    await new Promise((r) => setTimeout(r, 300));
  }
  console.error("[audit:site] next start did not come up:\n" + log.slice(-2000));
  child.kill();
  process.exit(2);
}

async function loadAxeSource() {
  return fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
}

async function main() {
  const { chromium } = await import("playwright-core");
  let server = null;
  const base = EXPLICIT || `http://127.0.0.1:${PORT}`;
  if (!EXPLICIT) server = await bootServer();
  const cleanup = () => server?.kill();
  process.on("exit", cleanup);

  let browser;
  try {
    browser = await chromium.launch({ args: ["--no-sandbox"] });
  } catch (error) {
    console.error("[audit:site] Chromium not available. Install it once with:\n  npx playwright-core install chromium\n" + String(error).slice(0, 300));
    cleanup();
    process.exit(2);
  }

  const findings = [];
  const add = (where, list) => list.forEach((f) => findings.push({ where, ...f }));

  // ---------------- robots.txt + sitemap ----------------
  const robotsRes = await fetch(`${base}/robots.txt`);
  add("/robots.txt", evaluateRobotsTxt(robotsRes.status, await robotsRes.text()));
  const smRes = await fetch(`${base}/sitemap.xml`);
  const smXml = await smRes.text();
  const fromSitemap = smRes.ok ? sitemapPaths(smXml) : [];
  if (!smRes.ok || fromSitemap.length === 0) add("/sitemap.xml", [{ level: "error", rule: "sitemap", message: `sitemap.xml HTTP ${smRes.status} with ${fromSitemap.length} URLs` }]);
  const routes = [...new Set([...CORE_ROUTES, ...fromSitemap])].slice(0, MAX_ROUTES);

  // ---------------- internal links (Phase 39) ----------------
  // Any internal link in nav, footer, home cards, CTAs or page bodies that answers 4xx/5xx fails the gate.
  const crawl = await crawlInternalLinks({
    base,
    startPaths: routes,
    maxPages: Number(process.env.AUDIT_MAX_LINKS || 400),
    aliasOrigins: ["https://montolab.com", "https://www.montolab.com"],
  });
  add("internal links", evaluateLinkCrawl(crawl));

  // ---------------- per page ----------------
  const axeSource = await loadAxeSource();
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: "reduce" });
  // Record CSP violations before any page script runs (init scripts are injected
  // by the browser protocol, so the page CSP does not block them).
  await context.addInitScript(() => {
    window.__mtCspViolations = [];
    document.addEventListener("securitypolicyviolation", (e) => {
      window.__mtCspViolations.push({ directive: e.effectiveDirective, blocked: e.blockedURI, source: e.sourceFile ? `${e.sourceFile}:${e.lineNumber}` : "" });
    });
  });
  const pages = [];
  let axeBlockingTotal = 0;
  for (const route of routes) {
    const page = await context.newPage();
    let status = 0;
    try {
      const res = await page.goto(base + route, { waitUntil: "load", timeout: 45_000 });
      status = res?.status() ?? 0;
      const cspHeader = (await res?.allHeaders())?.["content-security-policy"] ?? "";
      // reveal lazy/below-the-fold sections, then settle
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 700) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 60));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(400);
      const data = await page.evaluate(() => {
        const meta = (sel) => document.querySelector(sel)?.getAttribute("content") || "";
        return {
          lang: document.documentElement.getAttribute("lang") || "",
          title: document.title,
          description: meta('meta[name="description"]'),
          canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") || "",
          robots: meta('meta[name="robots"]'),
          h1Count: document.querySelectorAll("h1").length,
          ogTitle: meta('meta[property="og:title"]'),
          ogDescription: meta('meta[property="og:description"]'),
          ogImage: meta('meta[property="og:image"]'),
          jsonLd: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent || ""),
        };
      });
      const record = { path: route, status, ...data, expectNoIndex: NOINDEX_ROUTES.some((r) => r.test(route)) };
      pages.push(record);
      add(route, evaluatePageSeo(record));
      // eslint-disable-next-line no-undef
      add(route, evaluatePageCsp(cspHeader, await page.evaluate(() => window.__mtCspViolations || [])));

      // Protocol-level evaluation is exempt from the page CSP (no unsafe-eval needed).
      await page.evaluate(axeSource);
      const axe = await page.evaluate(async () => {
        // eslint-disable-next-line no-undef
        const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }, resultTypes: ["violations"] });
        return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 5).map((n) => n.target.join(" ")), count: v.nodes.length }));
      });
      const { blocking, advisory } = classifyAxeViolations(axe);
      axeBlockingTotal += blocking.length;
      blocking.forEach((v) => findings.push({ where: route, level: "error", rule: `a11y:${v.id}`, message: `${v.impact}: ${v.help} (${v.count}x) e.g. ${v.nodes[0] ?? ""}` }));
      advisory.forEach((v) => findings.push({ where: route, level: "warn", rule: `a11y:${v.id}`, message: `${v.impact}: ${v.help} (${v.count}x)` }));
    } catch (error) {
      findings.push({ where: route, level: "error", rule: "load", message: String(error.message || error).slice(0, 200) });
    } finally {
      await page.close();
    }
  }
  add("site", evaluateSiteSeo(pages));

  // ---------------- no-JavaScript pass ----------------
  const noJs = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1366, height: 900 } });
  for (const route of routes) {
    const page = await noJs.newPage();
    try {
      await page.goto(base + route, { waitUntil: "load", timeout: 45_000 });
      await page.waitForTimeout(1_000); // let CSS-only entrance animations finish
      const sample = await page.evaluate(() => {
        const visible = (el) => {
          if (!el) return false;
          const box = el.getBoundingClientRect();
          for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
            const s = getComputedStyle(n);
            if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) < 0.05) return false;
          }
          return box.width > 0 && box.height > 0;
        };
        const root = document.querySelector("main") || document.body;
        const blocks = [...root.querySelectorAll("h2,h3,p,li")].filter((e) => (e.textContent || "").trim().length > 3).slice(0, 400);
        return { h1Visible: visible(document.querySelector("h1")), textCount: blocks.length, hiddenCount: blocks.filter((e) => !visible(e)).length };
      });
      add(route, evaluateNoJs(sample));
    } catch (error) {
      findings.push({ where: route, level: "error", rule: "nojs-load", message: String(error.message || error).slice(0, 200) });
    } finally {
      await page.close();
    }
  }
  await noJs.close();
  await browser.close();
  cleanup();

  const errors = findings.filter((f) => f.level === "error");
  const warnings = findings.filter((f) => f.level === "warn");
  fs.mkdirSync(path.dirname(REPORT), { recursive: true });
  fs.writeFileSync(REPORT, JSON.stringify({ base, generatedAt: new Date().toISOString(), routes, errors, warnings, pages }, null, 2));

  console.log("======================================================================");
  console.log(` Montolab SEO + A11y gate — ${routes.length} routes @ ${base}`);
  console.log("======================================================================");
  for (const f of errors) console.log(`  [FAIL] ${f.where.padEnd(28)} ${f.rule}: ${f.message}`);
  for (const f of warnings) console.log(`  [warn] ${f.where.padEnd(28)} ${f.rule}: ${f.message}`);
  console.log("----------------------------------------------------------------------");
  console.log(` Summary: ${routes.length} routes · ${errors.length} error(s) · ${warnings.length} warning(s) · axe blocking=${axeBlockingTotal}`);
  console.log(` Report : ${path.relative(ROOT, REPORT)}`);
  process.exit(errors.length ? 1 : 0);
}

main().catch((error) => {
  console.error("[audit:site] crashed:", error);
  process.exit(2);
});
