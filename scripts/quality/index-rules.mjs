/**
 * Phase 42 (C1) — "publish -> index" rules (pure, dependency-free).
 *
 * Used by `npm run index:check` (read-only sitemap audit + the opt-in
 * publish/unpublish flow) and unit-tested in tests/phase42-publish-index.test.ts.
 *
 * A URL is INDEXABLE when it:
 *   - answers HTTP 200 directly (no redirect) with an HTML body,
 *   - has a canonical link that points at itself (same origin + same path),
 *   - is not marked noindex / nofollow / none (robots meta, googlebot meta or X-Robots-Tag).
 * A removed URL (unpublished / deleted / noindex) must answer 404/410, or at least
 * carry noindex, and must not be listed in the sitemap.
 *
 * Each rule returns findings: { level: "error" | "warn", rule, message }.
 */

const err = (rule, message) => ({ level: "error", rule, message });
const warn = (rule, message) => ({ level: "warn", rule, message });

const decode = (value) =>
  String(value || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");

/** Absolute <loc> entries of a sitemap (or <sitemap><loc> children of a sitemap index). */
export function parseSitemap(xml) {
  const text = String(xml || "");
  const isIndex = /<sitemapindex[\s>]/i.test(text);
  const entries = [];
  const block = isIndex ? /<sitemap>([\s\S]*?)<\/sitemap>/gi : /<url>([\s\S]*?)<\/url>/gi;
  for (const m of text.matchAll(block)) {
    const loc = decode((m[1].match(/<loc>\s*([^<]+?)\s*<\/loc>/i) || [])[1] || "").trim();
    const lastmod = ((m[1].match(/<lastmod>\s*([^<]+?)\s*<\/lastmod>/i) || [])[1] || "").trim();
    if (loc) entries.push({ loc, lastmod });
  }
  return { isIndex, entries };
}

/** "/about/" and "/about" are the same page for the canonical comparison. */
export function normalizePath(pathname) {
  const p = String(pathname || "/");
  return p.length > 1 ? p.replace(/\/+$/, "") || "/" : "/";
}

/** True when both URLs name the same page (origin + path; query and hash are not allowed in a sitemap anyway). */
export function sameUrl(a, b) {
  try {
    const x = new URL(a);
    const y = new URL(b);
    return x.origin === y.origin && normalizePath(x.pathname) === normalizePath(y.pathname);
  } catch {
    return false;
  }
}

/** Sitemap hygiene: canonical origin only, no duplicates, no query/hash, sane lastmod. */
export function evaluateSitemapEntries(entries, siteOrigin, { nowMs = Date.now() } = {}) {
  const findings = [];
  if (!entries.length) return [err("sitemap-empty", "the sitemap lists no URLs")];
  const seen = new Set();
  for (const { loc, lastmod } of entries) {
    let url;
    try {
      url = new URL(loc);
    } catch {
      findings.push(err("sitemap-url", `invalid URL in sitemap: ${loc.slice(0, 120)}`));
      continue;
    }
    if (url.origin !== siteOrigin) findings.push(err("sitemap-origin", `${loc} is not on ${siteOrigin}`));
    if (url.search || url.hash) findings.push(err("sitemap-url", `${loc} has a query string or #hash`));
    const key = `${url.origin}${normalizePath(url.pathname)}`;
    if (seen.has(key)) findings.push(err("sitemap-duplicate", `${loc} is listed twice`));
    seen.add(key);
    if (lastmod) {
      const ts = Date.parse(lastmod);
      if (!Number.isFinite(ts)) findings.push(warn("sitemap-lastmod", `${loc} has an invalid lastmod "${lastmod}"`));
      else if (ts > nowMs + 24 * 3600 * 1000) findings.push(warn("sitemap-lastmod", `${loc} has a lastmod in the future`));
    }
  }
  return findings;
}

/** robots.txt must allow crawling and should point to the sitemap. */
export function evaluateRobotsTxt(text, siteOrigin) {
  const findings = [];
  const body = String(text || "");
  let inStar = false;
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const ua = line.match(/^user-agent:\s*(.+)$/i);
    if (ua) { inStar = ua[1].trim() === "*"; continue; }
    if (inStar && /^disallow:\s*\/\s*$/i.test(line)) findings.push(err("robots", "robots.txt blocks the whole site for all crawlers (Disallow: /)"));
  }
  const sitemaps = [...body.matchAll(/^\s*sitemap:\s*(\S+)/gim)].map((m) => m[1]);
  if (!sitemaps.length) findings.push(warn("robots", "robots.txt has no Sitemap: line"));
  else if (!sitemaps.some((s) => s.startsWith(`${siteOrigin}/`))) findings.push(err("robots", `robots.txt Sitemap: points to ${sitemaps[0]} instead of ${siteOrigin}`));
  return findings;
}

const tagsOf = (html, name) => String(html || "").match(new RegExp(`<${name}\\b[^>]*>`, "gi")) || [];
const attrOf = (tag, key) => {
  const m = String(tag).match(new RegExp(`\\s${key}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return m ? decode(m[1] ?? m[2] ?? m[3] ?? "") : "";
};
/** Only the document <head> counts (a robots meta inside an RSC payload is not a directive). */
const headOf = (html) => {
  const text = String(html || "");
  const end = text.search(/<\/head>/i);
  return end >= 0 ? text.slice(0, end) : text;
};

/** Canonical link href(s) in the page head. */
export function readCanonicals(html) {
  return tagsOf(headOf(html), "link")
    .filter((t) => attrOf(t, "rel").toLowerCase().split(/\s+/).includes("canonical"))
    .map((t) => attrOf(t, "href"))
    .filter(Boolean);
}

/** Every robots directive that applies to Google: robots + googlebot meta and X-Robots-Tag. */
export function readRobotsDirectives({ html = "", headers = {} } = {}) {
  const directives = [];
  for (const t of tagsOf(headOf(html), "meta")) {
    const name = attrOf(t, "name").toLowerCase();
    if (name === "robots" || name === "googlebot") directives.push(...attrOf(t, "content").toLowerCase().split(","));
  }
  const header = headers["x-robots-tag"] ?? headers["X-Robots-Tag"] ?? "";
  // "noindex, nofollow" applies to every crawler; "googlebot: noindex" to Google;
  // "otherbot: noindex" does not apply. A bot prefix lasts until the next prefix.
  let bot = "*";
  for (const raw of String(header).split(/[,\n]/)) {
    let value = raw.trim().toLowerCase();
    const scoped = value.match(/^([a-z][a-z0-9_-]*)\s*:\s*(.*)$/);
    if (scoped && !/^(?:unavailable_after|max-snippet|max-image-preview|max-video-preview)$/.test(scoped[1])) {
      bot = scoped[1];
      value = scoped[2].trim();
    }
    if (value && (bot === "*" || bot === "googlebot")) directives.push(value);
  }
  return directives.map((d) => d.trim()).filter(Boolean);
}

export function blocksIndexing(directives) {
  return directives.some((d) => d === "noindex" || d === "none");
}
export function blocksFollowing(directives) {
  return directives.some((d) => d === "nofollow" || d === "none");
}

/**
 * A URL that is listed in the sitemap (or was just published) must be indexable.
 * @param {{ url: string, status: number, location?: string | null, headers?: Record<string, string>, html?: string }} page
 */
export function evaluateIndexable({ url, status, location = null, headers = {}, html = "" }) {
  if (status >= 300 && status < 400) {
    return [err("redirect", `${url} redirects (${status}) to ${location || "?"} — list the final URL instead`)];
  }
  if (status !== 200) return [err("status", `${url} answered HTTP ${status || "no response"}`)];
  const findings = [];
  const type = String(headers["content-type"] || "");
  if (type && !/text\/html/i.test(type)) findings.push(err("content-type", `${url} is served as ${type}, not HTML`));
  const directives = readRobotsDirectives({ html, headers });
  if (blocksIndexing(directives)) findings.push(err("noindex", `${url} is marked noindex (${directives.join(", ")})`));
  else if (blocksFollowing(directives)) findings.push(err("nofollow", `${url} is marked nofollow — use index, follow`));
  const canonicals = [...new Set(readCanonicals(html))];
  if (!canonicals.length) findings.push(err("canonical", `${url} has no canonical link`));
  else if (canonicals.length > 1) findings.push(err("canonical", `${url} has ${canonicals.length} different canonical links`));
  else {
    let resolved = "";
    try {
      resolved = new URL(canonicals[0], url).href;
    } catch {
      resolved = canonicals[0];
    }
    if (!sameUrl(resolved, url)) findings.push(err("self-canonical", `${url} declares canonical ${resolved} — must point to itself`));
  }
  return findings;
}

/**
 * A URL that was unpublished, deleted or set to noindex must leave the index:
 * HTTP 404/410 (best) or 200 + noindex, and never listed in the sitemap.
 */
export function evaluateRemoved({ url, status, headers = {}, html = "", inSitemap = false }) {
  const findings = [];
  if (inSitemap) findings.push(err("sitemap-stale", `${url} is still listed in the sitemap`));
  if (status === 404 || status === 410) return findings;
  if (status >= 300 && status < 400) return findings;
  if (status === 200 && blocksIndexing(readRobotsDirectives({ html, headers }))) return findings;
  findings.push(err("still-live", `${url} still answers HTTP ${status} without noindex`));
  return findings;
}

/** A page that is meant to stay hidden from search (draft / noindex) but answers 200 must carry noindex. */
export function evaluateNoindexPage({ url, status, headers = {}, html = "", inSitemap = false }) {
  const findings = [];
  if (inSitemap) findings.push(err("sitemap-stale", `${url} is noindex but still listed in the sitemap`));
  if (status === 200 && !blocksIndexing(readRobotsDirectives({ html, headers }))) {
    findings.push(err("noindex-missing", `${url} was set to noindex but the page does not say noindex`));
  }
  return findings;
}

/** Slug for a temporary test page: lowercase, dated, obviously a test, never a real page. */
export function testSlug(nowMs = Date.now()) {
  return `index-check-${new Date(nowMs).toISOString().slice(0, 19).replace(/[-:T]/g, "").toLowerCase()}`;
}
