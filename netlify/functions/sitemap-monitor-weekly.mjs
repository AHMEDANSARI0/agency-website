/**
 * Phase 44 (C8) — Netlify scheduled function: once a week, check every URL of
 * the live sitemap (read-only GET requests) and store the result in Admin →
 * Live site report.
 *
 * Needs two Netlify environment variables (Site configuration → Environment variables):
 *   NEXT_PUBLIC_SITE_URL   = https://www.montolab.com
 *   SITEMAP_MONITOR_SECRET = a long random string (32+ characters)
 * Without SITEMAP_MONITOR_SECRET it does nothing.
 * Scheduled functions run on published deploys only; "Run now" in the Admin works any time.
 */
import { normalizeSiteOrigin, runSitemapMonitor } from "../../scripts/quality/sitemap-monitor-core.mjs";

export default async function sitemapMonitorWeekly() {
  const secret = (process.env.SITEMAP_MONITOR_SECRET || "").trim();
  const origin = normalizeSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL || process.env.URL || "");
  if (secret.length < 16 || !origin) {
    console.log("[sitemap-monitor] skipped: set SITEMAP_MONITOR_SECRET (16+ chars) and NEXT_PUBLIC_SITE_URL");
    return new Response("skipped", { status: 200 });
  }
  const result = await runSitemapMonitor({ siteOrigin: origin, budgetMs: 22000, concurrency: 4 });
  const res = await fetch(`${origin}/api/monitor/sitemap`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${secret}` },
    body: JSON.stringify({ result }),
  });
  console.log(`[sitemap-monitor] ${result.checked}/${result.total} URLs, ${result.errorCount} error(s); store -> HTTP ${res.status}`);
  return new Response("ok", { status: 200 });
}

export const config = { schedule: "@weekly" };
