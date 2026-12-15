#!/usr/bin/env node
/**
 * Phase 39 — `npm run audit:links -- --url https://www.montolab.com`
 * Crawls every internal link reachable from the sitemap + home page and fails
 * (exit 1) on any internal link that answers 4xx / 5xx. Read-only: it only
 * sends GET requests. Works on Windows / macOS / Linux.
 */
import { crawlInternalLinks, evaluateLinkCrawl } from "./link-crawler.mjs";
import { sitemapPaths } from "./seo-rules.mjs";

const args = process.argv.slice(2);
const pick = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const base = String(pick("--url", process.env.AUDIT_BASE_URL || "")).replace(/\/$/, "");
if (!/^https?:\/\//.test(base)) {
  console.error("Usage: npm run audit:links -- --url https://www.montolab.com");
  process.exit(2);
}
const maxPages = Number(pick("--max-pages", "400"));

let start = ["/"];
try {
  const res = await fetch(`${base}/sitemap.xml`);
  if (res.ok) start = [...new Set(["/", ...sitemapPaths(await res.text())])];
} catch {
  /* crawl from the home page only */
}
const result = await crawlInternalLinks({ base, startPaths: start, maxPages });
const findings = evaluateLinkCrawl(result);
console.log(`Internal link crawl @ ${base}: ${result.checked} URLs checked, ${result.pages.length} pages OK`);
for (const f of findings) console.log(`  [${f.level === "error" ? "FAIL" : "warn"}] ${f.rule}: ${f.message}`);
const errors = findings.filter((f) => f.level === "error").length;
console.log(errors ? `${errors} broken internal link(s).` : "No broken internal links.");
process.exit(errors ? 1 : 0);
