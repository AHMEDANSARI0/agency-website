/**
 * Phase 44 (C8) — sitemap monitor (read-only, dependency-free).
 *
 * Reads /sitemap.xml and /robots.txt of the live site, then checks every listed
 * URL with the same rules as `npm run index:check` (index-rules.mjs): HTTP 200
 * without redirect, HTML, self-canonical, no noindex / nofollow.
 *
 * Shared by:
 *   - Admin → Live site report → "Run now"   (src/lib/seo/sitemap-monitor.ts)
 *   - the weekly Netlify scheduled function  (netlify/functions/sitemap-monitor-weekly.mjs)
 *   - unit tests                              (tests/phase44-*.test.ts)
 *
 * It only sends GET requests. A run stops at its time budget; the next run
 * continues where it stopped (nextOffset), so big sitemaps are covered over time.
 */
import { evaluateIndexable, evaluateRobotsTxt, evaluateSitemapEntries, parseSitemap } from "./index-rules.mjs";

export const MONITOR_USER_AGENT = "Mozilla/5.0 (compatible; MontolabSitemapMonitor/1.0; +read-only)";
export const MONITOR_STALE_DAYS = 7;
export const MONITOR_HISTORY_LIMIT = 12;
const MAX_CHILD_SITEMAPS = 10;
const MAX_PROBLEMS = 100;

function headersToObject(headers) {
  const out = {};
  if (!headers) return out;
  if (typeof headers.forEach === "function") headers.forEach((value, key) => (out[String(key).toLowerCase()] = String(value)));
  else for (const [k, v] of Object.entries(headers)) out[k.toLowerCase()] = String(v);
  return out;
}

async function getText(fetchImpl, url, timeoutMs, accept) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(500, timeoutMs));
  try {
    const res = await fetchImpl(url, {
      method: "GET",
      redirect: "manual",
      headers: { "user-agent": MONITOR_USER_AGENT, accept },
      signal: controller.signal,
      cache: "no-store",
    });
    const headers = headersToObject(res.headers);
    const text = res.status >= 300 && res.status < 400 ? "" : await res.text();
    return { status: res.status, headers, text, location: headers.location || null };
  } catch (error) {
    return { status: 0, headers: {}, text: "", location: null, error: error && error.name === "AbortError" ? "timeout" : String((error && error.message) || error) };
  } finally {
    clearTimeout(timer);
  }
}

/** "https://www.montolab.com/" -> "https://www.montolab.com" (null when invalid). */
export function normalizeSiteOrigin(value) {
  try {
    const u = new URL(String(value || "").trim());
    if (!/^https?:$/.test(u.protocol)) return null;
    return u.origin;
  } catch {
    return null;
  }
}

/**
 * @param {{ siteOrigin: string, fetchImpl?: typeof fetch, budgetMs?: number, concurrency?: number,
 *           maxUrls?: number, startOffset?: number, now?: () => number }} options
 */
export async function runSitemapMonitor(options) {
  const siteOrigin = normalizeSiteOrigin(options.siteOrigin);
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => Date.now());
  const started = now();
  const budgetMs = Math.max(1000, options.budgetMs ?? 8000);
  const deadline = started + budgetMs;
  const concurrency = Math.min(8, Math.max(1, options.concurrency ?? 4));
  const maxUrls = Math.max(1, options.maxUrls ?? 500);
  const remaining = () => deadline - now();

  const result = {
    version: 1,
    ranAt: new Date(started).toISOString(),
    siteOrigin: siteOrigin || String(options.siteOrigin || ""),
    durationMs: 0,
    sitemap: { status: 0, urlCount: 0, findings: [] },
    robots: { status: 0, findings: [] },
    total: 0,
    checked: 0,
    startOffset: 0,
    nextOffset: 0,
    complete: false,
    problems: [],
    errorCount: 0,
    warningCount: 0,
    ok: false,
  };
  const finish = () => {
    const all = [...result.sitemap.findings, ...result.robots.findings, ...result.problems.flatMap((p) => p.findings)];
    result.errorCount = all.filter((f) => f.level === "error").length;
    result.warningCount = all.filter((f) => f.level === "warn").length;
    result.ok = result.errorCount === 0 && result.total > 0;
    result.durationMs = now() - started;
    return result;
  };
  if (!siteOrigin) {
    result.sitemap.findings.push({ level: "error", rule: "config", message: "No valid site URL (set NEXT_PUBLIC_SITE_URL)." });
    return finish();
  }

  const [robots, sitemap] = await Promise.all([
    getText(fetchImpl, `${siteOrigin}/robots.txt`, Math.min(6000, remaining()), "text/plain"),
    getText(fetchImpl, `${siteOrigin}/sitemap.xml`, Math.min(8000, remaining()), "application/xml"),
  ]);
  result.robots.status = robots.status;
  result.robots.findings = robots.status === 200
    ? evaluateRobotsTxt(robots.text, siteOrigin)
    : [{ level: "error", rule: "robots", message: robots.status ? `/robots.txt answered HTTP ${robots.status}` : `/robots.txt could not be loaded (${robots.error || "no response"})` }];
  result.sitemap.status = sitemap.status;
  if (sitemap.status !== 200) {
    result.sitemap.findings.push({ level: "error", rule: "sitemap", message: sitemap.status ? `/sitemap.xml answered HTTP ${sitemap.status}` : `/sitemap.xml could not be loaded (${sitemap.error || "no response"})` });
    return finish();
  }

  let { isIndex, entries } = parseSitemap(sitemap.text);
  if (isIndex) {
    const children = entries.slice(0, MAX_CHILD_SITEMAPS);
    const loaded = await Promise.all(children.map((c) => getText(fetchImpl, c.loc, Math.min(8000, remaining()), "application/xml")));
    entries = loaded.flatMap((r, i) => {
      if (r.status !== 200) {
        result.sitemap.findings.push({ level: "error", rule: "sitemap", message: `${children[i].loc} answered HTTP ${r.status || r.error || "no response"}` });
        return [];
      }
      return parseSitemap(r.text).entries;
    });
  }
  result.sitemap.urlCount = entries.length;
  result.sitemap.findings.push(...evaluateSitemapEntries(entries, siteOrigin, { nowMs: started }));
  const urls = [...new Set(entries.map((e) => e.loc))].slice(0, maxUrls);
  result.total = urls.length;
  if (!urls.length) return finish();

  const start = Math.max(0, Math.floor(options.startOffset ?? 0)) % urls.length;
  result.startOffset = start;
  const order = [...urls.slice(start), ...urls.slice(0, start)];
  let cursor = 0;
  const worker = async () => {
    while (cursor < order.length && remaining() > 600) {
      const url = order[cursor++];
      const page = await getText(fetchImpl, url, Math.min(8000, remaining() - 300), "text/html");
      result.checked += 1;
      const findings = page.status === 0
        ? [{ level: "error", rule: "status", message: `${url} did not answer (${page.error || "no response"})` }]
        : evaluateIndexable({ url, status: page.status, location: page.location, headers: page.headers, html: page.text });
      if (findings.length && result.problems.length < MAX_PROBLEMS) result.problems.push({ url, status: page.status, findings });
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, order.length) }, worker));
  result.complete = result.checked >= urls.length;
  result.nextOffset = result.complete ? 0 : (start + result.checked) % urls.length;
  return finish();
}

/** Days since the last run, or null when it never ran. */
export function monitorAgeDays(ranAt, nowMs = Date.now()) {
  const ts = Date.parse(String(ranAt || ""));
  return Number.isFinite(ts) ? Math.max(0, (nowMs - ts) / 86400000) : null;
}

/** Stale = never ran, or the last run is older than MONITOR_STALE_DAYS. */
export function isMonitorStale(ranAt, nowMs = Date.now(), days = MONITOR_STALE_DAYS) {
  const age = monitorAgeDays(ranAt, nowMs);
  return age === null || age > days;
}

/** Stored record: the latest run (full) + short history of earlier runs. */
export function mergeMonitorRecord(previous, run, trigger) {
  const latest = { ...run, trigger };
  const entry = { ranAt: run.ranAt, trigger, total: run.total, checked: run.checked, errorCount: run.errorCount, warningCount: run.warningCount, ok: run.ok };
  const history = [entry, ...((previous && Array.isArray(previous.history) ? previous.history : []))].slice(0, MONITOR_HISTORY_LIMIT);
  return { latest, history };
}

/** Where the next run starts: continue an incomplete run, else from the top. */
export function nextStartOffset(previous) {
  const latest = previous && previous.latest;
  return latest && latest.complete === false && Number.isFinite(latest.nextOffset) ? latest.nextOffset : 0;
}

/** Shape check for a result posted by the scheduled function. */
export function isMonitorResult(value) {
  return Boolean(
    value && typeof value === "object" &&
    typeof value.ranAt === "string" && Number.isFinite(Date.parse(value.ranAt)) &&
    typeof value.siteOrigin === "string" &&
    Number.isFinite(value.total) && Number.isFinite(value.checked) &&
    Array.isArray(value.problems) && value.problems.length <= MAX_PROBLEMS &&
    value.sitemap && Array.isArray(value.sitemap.findings) &&
    value.robots && Array.isArray(value.robots.findings)
  );
}
