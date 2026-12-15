/**
 * Phase 39 — internal link crawler (pure helpers + a fetch-based crawl).
 *
 * Starts from the given pages (sitemap + core routes), follows every internal
 * <a href> found in nav, footer, home cards, CTAs and page bodies, and reports
 * any internal link that answers 4xx / 5xx (with the pages that link to it).
 * Used by `npm run audit:site`, `npm run launch:check` and `npm run audit:links`.
 * Dependency-free; works on Windows / macOS / Linux.
 */

const SKIP_PREFIXES = ["/admin", "/api/", "/_next/", "/page-preview/", "/cdn-cgi/"];
const ASSET_RE = /\.(?:png|jpe?g|gif|webp|avif|svg|ico|css|js|mjs|map|woff2?|ttf|otf|pdf|zip|mp4|webm|xml|txt|json)$/i;

const attrValue = (tag, name) => tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"))?.slice(2).find((x) => x !== undefined) ?? null;

const decode = (s) => s.replace(/&amp;/g, "&").replace(/&#x2F;/gi, "/").replace(/&#47;/g, "/").replace(/&quot;/g, '"');

/**
 * Internal page links of one HTML document as absolute URLs (hash removed).
 * Skips mailto:/tel:/javascript:, other hosts, admin/api and asset files.
 * @param {string} html
 * @param {string} pageUrl
 * @param {string} origin
 * @param {string[]} [aliasOrigins] absolute links to these origins count as internal
 * @returns {string[]}
 */
export function extractInternalLinks(html, pageUrl, origin, aliasOrigins = []) {
  const out = new Set();
  const body = String(html || "").replace(/<(script|style|template)\b[\s\S]*?<\/\1>/gi, " ");
  for (const m of body.matchAll(/<a\b[^>]*>/gi)) {
    const raw = attrValue(m[0], "href");
    if (raw === null) continue;
    const href = decode(raw.trim());
    if (!href || href.startsWith("#") || /^(mailto|tel|javascript|data|sms):/i.test(href)) continue;
    let url;
    try {
      url = new URL(href, pageUrl);
    } catch {
      out.add(`invalid:${href}`);
      continue;
    }
    if (url.origin !== origin) {
      // Absolute links to the canonical domain count as internal when crawling a local build.
      if (!aliasOrigins.includes(url.origin)) continue;
      url = new URL(url.pathname + url.search, origin);
    }
    if (SKIP_PREFIXES.some((p) => url.pathname === p.replace(/\/$/, "") || url.pathname.startsWith(p))) continue;
    if (ASSET_RE.test(url.pathname)) continue;
    url.hash = "";
    out.add(url.toString());
  }
  return [...out];
}

/** The key a link is checked under (path only — query variants share one status). */
export const linkKey = (absUrl) => {
  try {
    const u = new URL(absUrl);
    return u.pathname.replace(/\/+$/, "") || "/";
  } catch {
    return absUrl;
  }
};

/** Findings for a finished crawl ({ level, rule, message } like the other rule files). */
export function evaluateLinkCrawl(result) {
  const findings = [];
  for (const b of result.broken) {
    const from = b.from.slice(0, 4).join(", ") + (b.from.length > 4 ? ` +${b.from.length - 4} more` : "");
    findings.push({ level: "error", rule: "broken-link", message: `${b.path} answered HTTP ${b.status || "no response"} — linked from ${from || "(start page)"}` });
  }
  for (const r of result.redirectChains) {
    findings.push({ level: "warn", rule: "link-redirect", message: `${r.path} redirects (${r.status}) to ${r.location} — link to the final URL instead (from ${r.from.slice(0, 3).join(", ")})` });
  }
  if (result.truncated) findings.push({ level: "warn", rule: "link-crawl", message: `stopped after ${result.checked} URLs (raise --max-pages to crawl everything)` });
  return findings;
}

/**
 * Breadth-first crawl of every internal page reachable from `startPaths`.
 * `fetchImpl` defaults to global fetch; `headers` are sent with every request.
 * @param {{ base: string, startPaths?: string[], fetchImpl?: typeof fetch, maxPages?: number, concurrency?: number, headers?: Record<string, string>, aliasOrigins?: string[] }} options
 */
export async function crawlInternalLinks({ base, startPaths = ["/"], fetchImpl = fetch, maxPages = 400, concurrency = 4, headers = {}, aliasOrigins = [] }) {
  const origin = new URL(base).origin;
  const seen = new Map(); // key -> { path, status, from:Set, location }
  const queue = [];
  const enqueue = (absUrl, fromPath) => {
    if (absUrl.startsWith("invalid:")) {
      const key = absUrl;
      if (!seen.has(key)) seen.set(key, { path: absUrl.slice(8), url: absUrl, status: 0, from: new Set(), invalid: true });
      if (fromPath) seen.get(key).from.add(fromPath);
      return;
    }
    const key = linkKey(absUrl);
    let rec = seen.get(key);
    if (!rec) {
      rec = { path: key, url: absUrl, status: null, from: new Set(), location: "" };
      seen.set(key, rec);
      queue.push(rec);
    }
    if (fromPath && fromPath !== key) rec.from.add(fromPath);
  };
  for (const p of startPaths) enqueue(new URL(p, origin).toString(), null);

  let checked = 0;
  let truncated = false;
  async function visit(rec) {
    let res;
    try {
      res = await fetchImpl(rec.url, { redirect: "manual", headers: { accept: "text/html", ...headers } });
    } catch {
      rec.status = 0;
      return;
    }
    rec.status = res.status;
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location") || "";
      rec.location = loc;
      try {
        let target = new URL(loc, rec.url);
        if (aliasOrigins.includes(target.origin)) target = new URL(target.pathname + target.search, origin);
        if (target.origin === origin) enqueue(target.toString(), rec.path);
      } catch {
        /* ignore bad location */
      }
      return;
    }
    if (res.status !== 200) return;
    const type = res.headers.get("content-type") || "";
    if (!type.includes("text/html")) return;
    const html = await res.text();
    for (const link of extractInternalLinks(html, rec.url, origin, aliasOrigins)) enqueue(link, rec.path);
  }

  while (queue.length) {
    const batch = queue.splice(0, concurrency);
    await Promise.all(batch.map(visit));
    checked += batch.length;
    if (checked >= maxPages && queue.length) {
      truncated = true;
      break;
    }
  }

  const all = [...seen.values()];
  const broken = all
    .filter((r) => r.invalid || (r.status !== null && (r.status === 0 || r.status >= 400)))
    .map((r) => ({ path: r.path, status: r.status, from: [...r.from] }));
  const redirectChains = all
    .filter((r) => r.status !== null && r.status >= 300 && r.status < 400 && r.from.size > 0)
    .map((r) => ({ path: r.path, status: r.status, location: r.location, from: [...r.from] }));
  return { checked, truncated, broken, redirectChains, pages: all.filter((r) => r.status === 200).map((r) => r.path) };
}
