/**
 * Montolab SEO rules (pure, dependency-free). Used by `npm run audit:site`
 * and unit-tested in tests/phase8-ci-seo-a11y-gates.test.ts.
 *
 * Each rule returns findings: { level: "error" | "warn", rule, message }.
 */

export const SEO_LIMITS = Object.freeze({
  titleMin: 10,
  titleMax: 70,
  descriptionMin: 50,
  descriptionMax: 170,
});

/**
 * @param {{
 *   path: string,
 *   status: number,
 *   lang: string,
 *   title: string,
 *   description: string,
 *   canonical: string,
 *   robots: string,
 *   h1Count: number,
 *   ogTitle: string,
 *   ogDescription: string,
 *   ogImage: string,
 *   jsonLd: string[],
 *   expectNoIndex?: boolean,
 * }} page
 */
export function evaluatePageSeo(page) {
  const out = [];
  const err = (rule, message) => out.push({ level: "error", rule, message });
  const warn = (rule, message) => out.push({ level: "warn", rule, message });
  const title = (page.title || "").trim();
  const description = (page.description || "").trim();

  if (page.status !== 200) err("status", `HTTP ${page.status} (expected 200)`);
  if (!page.lang) err("html-lang", "<html> is missing a lang attribute");
  if (!title) err("title", "missing <title>");
  else if (title.length < SEO_LIMITS.titleMin || title.length > SEO_LIMITS.titleMax)
    warn("title-length", `title is ${title.length} chars (recommended ${SEO_LIMITS.titleMin}-${SEO_LIMITS.titleMax})`);
  if (!description) err("meta-description", "missing meta description");
  else if (description.length < SEO_LIMITS.descriptionMin || description.length > SEO_LIMITS.descriptionMax)
    warn("description-length", `meta description is ${description.length} chars (recommended ${SEO_LIMITS.descriptionMin}-${SEO_LIMITS.descriptionMax})`);

  if (!page.canonical) err("canonical", "missing <link rel=canonical>");
  else if (!/^https?:\/\//.test(page.canonical)) err("canonical", `canonical must be absolute (got "${page.canonical}")`);

  if (page.h1Count !== 1) err("h1", `expected exactly one <h1>, found ${page.h1Count}`);
  if (!page.ogTitle) err("og:title", "missing og:title");
  if (!page.ogDescription) warn("og:description", "missing og:description");
  if (!page.ogImage) warn("og:image", "missing og:image");

  const noindex = /noindex/i.test(page.robots || "");
  if (page.expectNoIndex && !noindex) err("robots", "page must be noindex");
  if (!page.expectNoIndex && noindex) err("robots", "public page is marked noindex");

  for (const [i, raw] of (page.jsonLd || []).entries()) {
    try {
      JSON.parse(raw);
    } catch {
      err("json-ld", `JSON-LD block #${i + 1} is not valid JSON`);
    }
  }
  return out;
}

/** Site-wide checks: duplicate titles/descriptions across indexable pages. */
export function evaluateSiteSeo(pages) {
  const out = [];
  const indexable = pages.filter((p) => !p.expectNoIndex && p.status === 200);
  const dupes = (key) => {
    const seen = new Map();
    for (const p of indexable) {
      const v = (p[key] || "").trim().toLowerCase();
      if (!v) continue;
      seen.set(v, [...(seen.get(v) || []), p.path]);
    }
    return [...seen.values()].filter((paths) => paths.length > 1);
  };
  for (const paths of dupes("title"))
    out.push({ level: "error", rule: "duplicate-title", message: `same <title> on ${paths.join(", ")}` });
  for (const paths of dupes("description"))
    out.push({ level: "warn", rule: "duplicate-description", message: `same meta description on ${paths.join(", ")}` });
  return out;
}

/** robots.txt must allow crawling and advertise the sitemap. */
export function evaluateRobotsTxt(status, body) {
  const out = [];
  if (status !== 200) out.push({ level: "error", rule: "robots.txt", message: `robots.txt HTTP ${status}` });
  if (!/sitemap:\s*\S+/i.test(body || "")) out.push({ level: "error", rule: "robots.txt", message: "robots.txt does not reference a sitemap" });
  if (robotsBlocksSearchEngines(body)) out.push({ level: "error", rule: "robots.txt", message: "robots.txt disallows the whole site" });
  return out;
}

const SEARCH_AGENTS = ["*", "googlebot", "bingbot"];

/**
 * Group-aware check (Phase 27): `Disallow: /` is only an error when it applies to
 * "*", Googlebot or Bingbot. A group that blocks named scrapers (e.g. Bytespider) is fine.
 */
export function robotsBlocksSearchEngines(body) {
  const groups = [];
  let current = null;
  let lastWasAgent = false;
  for (const raw of String(body || "").split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === "user-agent") {
      if (!lastWasAgent) { current = { agents: [], rules: [] }; groups.push(current); }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (current && (key === "allow" || key === "disallow")) current.rules.push({ key, value });
    }
  }
  return groups.some((g) =>
    g.agents.some((a) => SEARCH_AGENTS.includes(a)) &&
    g.rules.some((r) => r.key === "disallow" && r.value === "/") &&
    !g.rules.some((r) => r.key === "allow" && r.value === "/")
  );
}

/** Extract <loc> paths from sitemap XML (host-independent). */
export function sitemapPaths(xml) {
  const paths = [];
  for (const m of (xml || "").matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
    try {
      paths.push(new URL(m[1]).pathname || "/");
    } catch {
      /* ignore malformed */
    }
  }
  return [...new Set(paths)];
}

/** axe impacts that fail the gate. */
export const A11Y_BLOCKING_IMPACTS = Object.freeze(["critical", "serious"]);

export function classifyAxeViolations(violations) {
  const blocking = [];
  const advisory = [];
  for (const v of violations || []) {
    (A11Y_BLOCKING_IMPACTS.includes(v.impact) ? blocking : advisory).push(v);
  }
  return { blocking, advisory };
}

// ---------------------------------------------------------------------------
// Content-Security-Policy (Phase 9)
// ---------------------------------------------------------------------------

/** Directives every public page must ship (value must contain the token). */
export const CSP_REQUIRED = Object.freeze([
  ["default-src", "'self'"],
  ["object-src", "'none'"],
  ["base-uri", "'self'"],
  ["form-action", "'self'"],
  ["script-src-attr", "'none'"],
  ["media-src", "https:"],
]);

/** Parse a CSP header into a Map of directive -> source list string. */
export function parseCsp(policy) {
  const map = new Map();
  for (const part of String(policy || "").split(";")) {
    const [name, ...values] = part.trim().split(/\s+/);
    if (name && !map.has(name.toLowerCase())) map.set(name.toLowerCase(), values.join(" "));
  }
  return map;
}

/**
 * @param {string} policy  Content-Security-Policy response header ("" if absent)
 * @param {{ directive: string, blocked: string, source?: string }[]} violations
 *        securitypolicyviolation events observed while the page loaded/scrolled
 */
export function evaluatePageCsp(policy, violations = []) {
  const findings = [];
  if (!policy) {
    return [{ level: "error", rule: "csp", message: "Content-Security-Policy header missing" }];
  }
  const csp = parseCsp(policy);
  for (const [directive, token] of CSP_REQUIRED) {
    const value = csp.get(directive);
    if (value === undefined) findings.push({ level: "error", rule: "csp", message: `missing ${directive}` });
    else if (!value.split(/\s+/).includes(token)) findings.push({ level: "error", rule: "csp", message: `${directive} should include ${token} (got "${value}")` });
  }
  const scriptSrc = csp.get("script-src") ?? "";
  if (/'unsafe-inline'/.test(scriptSrc) && /'(?:nonce-|sha(?:256|384|512)-)/.test(scriptSrc)) {
    findings.push({ level: "error", rule: "csp", message: "script-src mixes 'unsafe-inline' with nonce/hash (browsers then block inline Next.js scripts)" });
  }
  if (!csp.has("report-uri") && !csp.has("report-to")) {
    findings.push({ level: "warn", rule: "csp", message: "no report-uri/report-to — violations go unnoticed" });
  }
  const seen = new Set();
  for (const v of violations) {
    const key = `${v.directive} ${v.blocked}`;
    if (seen.has(key)) continue;
    seen.add(key);
    findings.push({ level: "error", rule: "csp-violation", message: `${v.directive} blocked ${v.blocked || "inline"}${v.source ? ` at ${v.source}` : ""}` });
  }
  return findings;
}

// ---------------------------------------------------------------------------
// No-JavaScript rendering (Phase 10)
// ---------------------------------------------------------------------------

/**
 * @param {{ h1Visible: boolean, textCount: number, hiddenCount: number }} sample
 *        measured with JavaScript disabled after CSS entrance animations settle
 */
export function evaluateNoJs(sample) {
  const findings = [];
  if (!sample.h1Visible) findings.push({ level: "error", rule: "nojs-h1", message: "main heading is invisible with JavaScript disabled" });
  if (sample.textCount > 0 && sample.hiddenCount / sample.textCount > 0.3) {
    findings.push({ level: "error", rule: "nojs-content", message: `${sample.hiddenCount}/${sample.textCount} text blocks stay hidden with JavaScript disabled` });
  }
  return findings;
}
