/**
 * Montolab launch rules (pure, dependency-free). Used by `npm run launch:check`
 * against the LIVE deployment and unit-tested in tests/phase10-launch-kit.test.ts.
 *
 * Each rule returns findings: { level: "error" | "warn", rule, message }.
 * Findings never echo header/env secrets — only directive names and hosts.
 */
import { evaluatePageCsp, parseCsp } from "./seo-rules.mjs";
import { findSampleTextInHtml } from "./sample-content.mjs";

const err = (rule, message) => ({ level: "error", rule, message });
const warn = (rule, message) => ({ level: "warn", rule, message });

/** Normalises a launch URL to a bare origin or throws a readable error. */
export function parseLaunchOrigin(input, { allowHttp = false } = {}) {
  let url;
  try {
    url = new URL(String(input || "").trim());
  } catch {
    throw new Error("Pass the live site as --url https://your-domain.com");
  }
  if (url.protocol !== "https:" && !(allowHttp && url.protocol === "http:")) {
    throw new Error("The launch URL must use https:// (use --allow-http only for a local rehearsal)");
  }
  if (url.username || url.password || (url.pathname !== "/" && url.pathname !== "") || url.search || url.hash) {
    throw new Error("Pass only the origin, e.g. https://montolab.com (no path, query or credentials)");
  }
  return url.origin;
}

/** www.example.com <-> example.com (null for IPs / localhost). */
export function alternateHost(hostname) {
  if (!hostname || hostname === "localhost" || /^[\d.]+$/.test(hostname) || hostname.includes(":")) return null;
  if (hostname.startsWith("www.")) return hostname.slice(4);
  return hostname.split(".").length === 2 ? `www.${hostname}` : null;
}

const lower = (headers) => {
  const out = {};
  for (const [k, v] of Object.entries(headers || {})) out[k.toLowerCase()] = String(v);
  return out;
};

/** Public page response headers (homepage). */
export function evaluatePublicHeaders(rawHeaders, { https = true } = {}) {
  const h = lower(rawHeaders);
  const findings = [];
  if (https) {
    const hsts = h["strict-transport-security"];
    const maxAge = Number((hsts || "").match(/max-age=(\d+)/i)?.[1] || 0);
    if (!hsts) findings.push(err("hsts", "Strict-Transport-Security header missing (production build not detected?)"));
    else if (maxAge < 31536000) findings.push(warn("hsts", `HSTS max-age=${maxAge} is below one year`));
  }
  const csp = h["content-security-policy"] || "";
  for (const f of evaluatePageCsp(csp)) findings.push({ ...f, rule: "csp" });
  const scriptSrc = parseCsp(csp).get("script-src") || "";
  if (scriptSrc.includes("'unsafe-eval'")) findings.push(err("csp", "script-src allows 'unsafe-eval' — this is a development build, not production"));
  if (https && csp && !parseCsp(csp).has("upgrade-insecure-requests")) findings.push(warn("csp", "upgrade-insecure-requests missing"));
  if ((h["x-content-type-options"] || "").toLowerCase() !== "nosniff") findings.push(err("headers", "X-Content-Type-Options: nosniff missing"));
  if (!h["x-frame-options"] && !parseCsp(csp).has("frame-ancestors")) findings.push(err("headers", "clickjacking protection missing (X-Frame-Options / frame-ancestors)"));
  if (!h["referrer-policy"]) findings.push(warn("headers", "Referrer-Policy missing"));
  if (!h["permissions-policy"]) findings.push(warn("headers", "Permissions-Policy missing"));
  if (!h["reporting-endpoints"]) findings.push(warn("headers", "Reporting-Endpoints missing — CSP reports fall back to report-uri"));
  if (h["x-powered-by"]) findings.push(warn("headers", "X-Powered-By header exposes the server stack"));
  return findings;
}

/** /admin/login must carry the strict nonce policy and never be cached or indexed. */
export function evaluateAdminHeaders(rawHeaders, { https = true } = {}) {
  const h = lower(rawHeaders);
  const findings = [];
  const csp = h["content-security-policy"] || "";
  const scriptSrc = parseCsp(csp).get("script-src") || "";
  if (!csp) findings.push(err("admin-csp", "admin Content-Security-Policy missing (MONTOLAB_ADMIN_CSP_MODE=off or report-only?)"));
  else {
    if (!/'nonce-[A-Za-z0-9+/=]+'/.test(scriptSrc)) findings.push(err("admin-csp", "admin script-src has no per-request nonce"));
    if (scriptSrc.includes("'unsafe-inline'")) findings.push(err("admin-csp", "admin script-src allows 'unsafe-inline'"));
    if (scriptSrc.includes("'unsafe-eval'")) findings.push(err("admin-csp", "admin script-src allows 'unsafe-eval' (development build)"));
    const deniesFraming = (parseCsp(csp).get("frame-ancestors") || "").includes("'none'") || /^deny$/i.test((h["x-frame-options"] || "").trim());
    if (https && !deniesFraming) findings.push(err("admin-csp", "admin pages can be framed (need frame-ancestors 'none' or X-Frame-Options: DENY)"));
  }
  if (!/noindex/i.test(h["x-robots-tag"] || "")) findings.push(err("admin-headers", "admin X-Robots-Tag noindex missing"));
  if (!/no-store/i.test(h["cache-control"] || "")) findings.push(err("admin-headers", "admin Cache-Control: no-store missing"));
  return findings;
}

/** http://host/ must permanently redirect to the https canonical origin. */
export function evaluateHttpRedirect(status, location, canonicalOrigin) {
  if (![301, 302, 307, 308].includes(status)) return [err("https-redirect", `http:// answered ${status || "no response"} instead of redirecting to https://`)];
  let target;
  try {
    target = new URL(location || "", canonicalOrigin.replace(/^https:/, "http:"));
  } catch {
    return [err("https-redirect", "http:// redirect has an invalid Location")];
  }
  if (target.protocol !== "https:") return [err("https-redirect", `http:// redirects to ${target.protocol}// instead of https://`)];
  const findings = [];
  if (status === 302 || status === 307) findings.push(warn("https-redirect", `http:// uses a temporary ${status}; prefer 301/308`));
  return findings;
}

/**
 * The www/apex twin (and any `--alias` host such as <site>.netlify.app) must
 * redirect to the canonical host — or, for preview hosts, at least answer with
 * `X-Robots-Tag: noindex` — instead of serving an indexable duplicate site.
 */
export function evaluateAlternateHost(result, canonicalOrigin) {
  if (!result || result.unreachable) return [];
  const { status, location } = result;
  if (status >= 200 && status < 300 && /\bnoindex\b/i.test(String(result.robots || ""))) return [];
  if ([301, 308, 302, 307].includes(status)) {
    try {
      if (new URL(location || "", canonicalOrigin).origin === canonicalOrigin) return [];
    } catch {
      /* fall through */
    }
    return [warn("canonical-host", `alternate host redirects to ${location || "?"} instead of ${canonicalOrigin}`)];
  }
  if (status >= 200 && status < 300) {
    return [warn("canonical-host", `alternate host serves an indexable duplicate site (HTTP ${status}, no X-Robots-Tag noindex); set NEXT_PUBLIC_SITE_URL to the canonical URL and redeploy (Netlify: keep the custom domain as primary)`)];
  }
  return [];
}

/** Sitemap <loc> entries and robots.txt Sitemap: line must use the canonical origin. */
export function evaluateSitemapOrigins(xml, robotsTxt, canonicalOrigin) {
  const findings = [];
  const foreign = new Map();
  for (const m of String(xml || "").matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
    let origin = "invalid";
    try {
      origin = new URL(m[1]).origin;
    } catch {
      /* keep invalid */
    }
    if (origin !== canonicalOrigin) foreign.set(origin, (foreign.get(origin) || 0) + 1);
  }
  for (const [origin, count] of foreign) {
    findings.push(err("sitemap-origin", `${count} sitemap URL(s) use ${origin} instead of ${canonicalOrigin} — set NEXT_PUBLIC_SITE_URL and redeploy`));
  }
  const declared = [...String(robotsTxt || "").matchAll(/^\s*sitemap:\s*(\S+)/gim)].map((m) => m[1]);
  for (const url of declared) {
    let origin = "invalid";
    try {
      origin = new URL(url).origin;
    } catch {
      /* keep invalid */
    }
    if (origin !== canonicalOrigin) findings.push(err("robots-sitemap", `robots.txt points crawlers to ${origin} instead of ${canonicalOrigin}`));
  }
  return findings;
}

const attr = (tag, name) => tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"))?.slice(2).find((x) => x !== undefined) ?? "";
const findTags = (html, tagName) => [...String(html || "").matchAll(new RegExp(`<${tagName}\\b[^>]*>`, "gi"))].map((m) => m[0]);

export function readHeadMeta(html) {
  const metas = findTags(html, "meta");
  const links = findTags(html, "link");
  const meta = (key, value) => attr(metas.find((t) => attr(t, key).toLowerCase() === value) || "", "content");
  return {
    canonical: attr(links.find((t) => attr(t, "rel").toLowerCase() === "canonical") || "", "href"),
    robots: meta("name", "robots"),
    ogImage: meta("property", "og:image"),
    ogUrl: meta("property", "og:url"),
  };
}

const PLACEHOLDER = /\{\{\s*[A-Z][A-Z0-9_]{2,}\s*\}\}/g;
const LOCAL_REF = /(?:https?:)?\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0)(?::\d+)?[^\s"'<>]*/gi;

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rarr: "→", rsaquo: "›" };

/**
 * Phase 39 — the text a visitor (or Google) actually reads: scripts, styles,
 * templates, comments, tags and attributes are removed, entities decoded.
 * (Input placeholders and the RSC payload are attributes / scripts, so they
 * never count — only real visible copy does.)
 */
export function visiblePageText(html) {
  return String(html || "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|template|noscript|svg)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
      if (e[0] === "#") {
        const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : " ";
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    })
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Admin-facing / unfinished text that must never reach a public page.
 * (Owner tokens such as {{CONTACT_EMAIL}} are covered by the PLACEHOLDER rule.)
 */
export const PUBLIC_TEXT_LEAKS = [
  { label: "Admin ->", re: /\bAdmin\s*(?:->|→|›|>)/ },
  { label: "Storefront Studio", re: /storefront studio/i },
  { label: "Content Library", re: /content library/i },
  { label: "TODO", re: /\bTODO\b/ },
  { label: "Lorem", re: /\blorem\b/i },
  { label: "Leave this field blank", re: /leave this field blank/i },
];

/** Every forbidden phrase found in the visible text, with a short excerpt. */
export function findPublicTextLeaks(html) {
  const text = visiblePageText(html);
  const out = [];
  for (const { label, re } of PUBLIC_TEXT_LEAKS) {
    const m = re.exec(text);
    if (m) out.push({ label, excerpt: text.slice(Math.max(0, m.index - 50), m.index + 70).trim() });
  }
  return out;
}

/** Headings (h1–h3) rendered with no text at all. */
export function findEmptyHeadings(html) {
  const out = [];
  const src = String(html || "").replace(/<(script|style|template)\b[\s\S]*?<\/\1>/gi, " ");
  for (const m of src.matchAll(/<(h[1-3])\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    if (!visiblePageText(m[2])) out.push(m[1].toLowerCase());
  }
  return out;
}

/** One live public page from the sitemap. */
/**
 * Phase 40 (A7): the public site hides an unset contact email / phone instead
 * of printing {{CONTACT_EMAIL}} — so the launch gate warns when /contact offers
 * no direct email or phone at all (the form still works).
 */
export function evaluateContactMethods(path, html) {
  if (path !== "/contact") return [];
  if (/href="(?:mailto|tel):[^"]+"/i.test(String(html || ""))) return [];
  return [warn("contact-method", "the contact page shows no email or phone — set the contact email in Admin → Site settings → Business details (owner value)")];
}

export function evaluateLivePage({ path, status, html, canonicalOrigin }) {
  if (status !== 200) return [err("status", `${path} answered HTTP ${status}`)];
  const findings = [...evaluateContactMethods(path, html)];
  for (const leak of findPublicTextLeaks(html)) {
    findings.push(err("public-text", `visible text contains "${leak.label}" (…${leak.excerpt}…) — remove it in Admin (page builder / Content)`));
  }
  // Phase 47: builder sample text (shared list: scripts/quality/sample-content.mjs) must never be public.
  const samples = findSampleTextInHtml(html);
  if (samples.length) {
    findings.push(err("sample-text", `page shows builder sample text ${samples.slice(0, 3).map((p) => `"${p}"`).join(", ")} — replace it in Admin → Pages → page builder`));
  }
  const empty = findEmptyHeadings(html);
  if (empty.length) findings.push(err("empty-heading", `${empty.length} empty heading(s) (${[...new Set(empty)].join(", ")})`));
  const placeholders = [...new Set(String(html).match(PLACEHOLDER) || [])];
  if (placeholders.length) findings.push(err("placeholder", `unfilled owner content ${placeholders.slice(0, 5).join(", ")} — edit it in Admin Settings / CMS`));
  const locals = [...new Set(String(html).match(LOCAL_REF) || [])];
  if (locals.length) findings.push(err("localhost", `page references ${locals.slice(0, 3).join(", ")}`));
  const head = readHeadMeta(html);
  if (!head.canonical) findings.push(err("canonical", "canonical link missing"));
  else {
    let origin = "invalid";
    try {
      origin = new URL(head.canonical, canonicalOrigin).origin;
    } catch {
      /* keep invalid */
    }
    if (origin !== canonicalOrigin) findings.push(err("canonical", `canonical points to ${origin} instead of ${canonicalOrigin}`));
  }
  if (/noindex/i.test(head.robots)) findings.push(err("noindex", "page is listed in the sitemap but marked noindex"));
  if (/\.vercel\.app\b/i.test(head.ogUrl) || /\.vercel\.app\b/i.test(head.canonical)) findings.push(err("preview-domain", "metadata points to a *.vercel.app preview domain"));
  return findings;
}

/** Unknown URLs must return a real 404 (soft-404s waste crawl budget). */
export function evaluateNotFound(status) {
  return status === 404 ? [] : [err("soft-404", `an unknown URL answered HTTP ${status} instead of 404`)];
}

/** Files that must never be publicly downloadable. */
export const SENSITIVE_PATHS = Object.freeze(["/.env", "/.env.local", "/.env.production", "/.git/config", "/data/montolab-db.json", "/package-lock.json"]);

export function evaluateSensitivePath(path, status, contentType = "") {
  if (status === 200 && !/text\/html/i.test(contentType)) return [err("exposed-file", `${path} is publicly downloadable`)];
  return [];
}

/** After the first admin exists /admin/setup should be closed (404). */
export function evaluateSetupPage(status) {
  if (status === 200) return [warn("admin-setup", "/admin/setup is still open — create the first admin now, then remove ADMIN_SETUP_TOKEN")];
  return [];
}

export function evaluateLiveness(status) {
  return status === 200 ? [] : [err("health", `/api/health?probe=liveness answered HTTP ${status}`)];
}

export function evaluateOgImage(status, contentType = "") {
  if (status !== 200) return [warn("og-image", `og:image answered HTTP ${status}`)];
  if (!/^image\//i.test(contentType)) return [warn("og-image", `og:image is served as ${contentType || "unknown type"}, not an image`)];
  return [];
}
