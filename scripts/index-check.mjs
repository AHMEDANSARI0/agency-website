#!/usr/bin/env node
/**
 * Montolab publish -> index check (Phase 42, C1).
 *
 *   npm run index:check -- --url https://www.montolab.com
 *
 * READ-ONLY BY DEFAULT. It only sends GET requests and checks what Google sees:
 *   - robots.txt allows crawling and points to the sitemap on the site origin
 *   - sitemap.xml (or a sitemap index) lists only canonical-origin URLs, no duplicates
 *   - EVERY sitemap URL answers 200 directly, is self-canonical, and is index,follow
 *     (no noindex/nofollow in robots meta, googlebot meta or X-Robots-Tag)
 *
 * --write (owner opt-in) ALSO runs the full publish flow with a temporary page:
 *   create draft -> 404 + not in sitemap -> publish -> 200, self-canonical,
 *   index,follow + in sitemap -> noindex -> noindex + out of sitemap ->
 *   unpublish -> 404 + out of sitemap -> delete -> 404.
 *   The temporary page is ALWAYS deleted at the end, also when a step fails.
 *   Add --include-blog to run the same flow with a temporary blog post.
 *   Sign-in: MONTOLAB_ADMIN_EMAIL + MONTOLAB_ADMIN_PASSWORD, or MONTOLAB_ADMIN_COOKIE
 *   (the value of the __Host-montolab_session cookie). Never pass a password as an argument.
 *
 * Options:
 *   --url <origin>       public site origin, e.g. https://www.montolab.com (or INDEX_CHECK_URL)
 *   --connect <origin>   send the requests to this server instead (Host header = --url host),
 *                        e.g. a local production build: --connect http://127.0.0.1:3000
 *   --allow-http         allow an http:// --url (local rehearsal only)
 *   --max-pages <n>      sitemap URLs to fetch (default 500)
 *   --wait <seconds>     how long --write waits for a change to show up (default 30)
 *   --write              run the publish flow (creates and deletes a temporary page)
 *   --include-blog       with --write: also run the flow for a temporary blog post
 * Exit codes: 0 all good · 1 problems found · 2 could not run.
 */
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  evaluateIndexable,
  evaluateNoindexPage,
  evaluateRemoved,
  evaluateRobotsTxt,
  evaluateSitemapEntries,
  parseSitemap,
  sameUrl,
  testSlug,
} from "./quality/index-rules.mjs";

const TIMEOUT_MS = 20_000;
const UA = "MontolabIndexCheck/1.0";
const SESSION_COOKIE = "__Host-montolab_session";

/**
 * Minimal HTTP client (node:http/https) so --connect can keep the public Host header.
 * @param {string} url
 * @param {{ method?: string, headers?: Record<string, string>, body?: string, connect?: string }} [options]
 * @returns {Promise<{ status: number, headers: Record<string, string>, text: string, setCookies: string[] }>}
 */
export function httpRequest(url, { method = "GET", headers = {}, body, connect } = {}) {
  const target = new URL(url);
  const via = connect ? new URL(connect) : target;
  const lib = via.protocol === "https:" ? https : http;
  return new Promise((resolve) => {
    const req = lib.request(
      {
        protocol: via.protocol,
        hostname: via.hostname,
        port: via.port || (via.protocol === "https:" ? 443 : 80),
        path: `${target.pathname}${target.search}`,
        method,
        servername: target.hostname,
        headers: { host: target.host, "user-agent": UA, accept: "text/html,application/xml,application/json;q=0.9,*/*;q=0.5", ...headers, ...(body ? { "content-length": Buffer.byteLength(body) } : {}) },
        timeout: TIMEOUT_MS,
      },
      (res) => {
        const chunks = [];
        let size = 0;
        res.on("data", (c) => {
          size += c.length;
          if (size <= 8 * 1024 * 1024) chunks.push(c);
        });
        res.on("end", () => {
          const out = {};
          for (const [k, v] of Object.entries(res.headers)) if (k !== "set-cookie") out[k.toLowerCase()] = Array.isArray(v) ? v.join(", ") : String(v ?? "");
          resolve({ status: res.statusCode || 0, headers: out, text: Buffer.concat(chunks).toString("utf8"), setCookies: res.headers["set-cookie"] || [] });
        });
      }
    );
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", (e) => resolve({ status: 0, headers: {}, text: "", setCookies: [], error: e }));
    if (body) req.write(body);
    req.end();
  });
}

/**
 * @typedef {{ status: number, headers: Record<string, string>, text: string, setCookies?: string[] }} HttpResult
 * @typedef {(url: string, init?: { method?: string, headers?: Record<string, string>, body?: string }) => Promise<HttpResult>} RequestFn
 * @typedef {{ where: string, level: string, rule: string, message: string }} Finding
 */

/** @param {number} ms */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Read-only audit of robots.txt, the sitemap and every sitemap URL.
 * @param {{ origin: string, request: RequestFn, maxPages?: number, log?: (line: string) => void, concurrency?: number }} options
 * @returns {Promise<{ findings: Finding[], pages: { url: string, status: number, problems: number }[], sitemapUrls: string[] }>}
 */
export async function runReadOnlyAudit({ origin, request, maxPages = 500, log = () => {}, concurrency = 4 }) {
  const findings = [];
  const add = (where, list) => list.forEach((f) => findings.push({ where, ...f }));

  log("· robots.txt");
  const robots = await request(`${origin}/robots.txt`);
  if (robots.status !== 200) add("/robots.txt", [{ level: "error", rule: "robots", message: `robots.txt answered HTTP ${robots.status}` }]);
  else add("/robots.txt", evaluateRobotsTxt(robots.text, origin));

  log("· sitemap.xml");
  const root = await request(`${origin}/sitemap.xml`);
  if (root.status !== 200) {
    add("/sitemap.xml", [{ level: "error", rule: "sitemap", message: `sitemap.xml answered HTTP ${root.status}` }]);
    return { findings, pages: [], sitemapUrls: [] };
  }
  let { isIndex, entries } = parseSitemap(root.text);
  if (isIndex) {
    const children = entries.slice(0, 50);
    entries = [];
    for (const child of children) {
      let childUrl = child.loc;
      try {
        const u = new URL(child.loc);
        childUrl = `${origin}${u.pathname}${u.search}`;
      } catch { /* reported below */ }
      const res = await request(childUrl);
      if (res.status !== 200) add(child.loc, [{ level: "error", rule: "sitemap", message: `child sitemap answered HTTP ${res.status}` }]);
      else entries.push(...parseSitemap(res.text).entries);
    }
  }
  add("/sitemap.xml", evaluateSitemapEntries(entries, origin));

  const urls = [...new Set(entries.map((e) => e.loc))].slice(0, maxPages);
  if (entries.length > maxPages) add("/sitemap.xml", [{ level: "warn", rule: "max-pages", message: `only the first ${maxPages} of ${entries.length} URLs were checked (--max-pages)` }]);
  log(`· ${urls.length} sitemap URLs`);
  const pages = [];
  let next = 0;
  const worker = async () => {
    while (next < urls.length) {
      const loc = urls[next++];
      let fetchUrl = loc;
      try {
        const u = new URL(loc);
        fetchUrl = `${origin}${u.pathname}${u.search}`; // a wrong sitemap host is reported once above
      } catch {
        continue;
      }
      const res = await request(fetchUrl);
      const list = evaluateIndexable({ url: fetchUrl, status: res.status, location: res.headers.location, headers: res.headers, html: res.text });
      pages.push({ url: fetchUrl, status: res.status, problems: list.length });
      add(new URL(fetchUrl).pathname, list);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length || 1) }, worker));
  pages.sort((a, b) => a.url.localeCompare(b.url));
  return { findings, pages, sitemapUrls: urls };
}

/**
 * Signs in through the admin login API and returns the session cookie header.
 * @param {{ origin: string, request: RequestFn, email?: string, password?: string, cookie?: string }} options
 * @returns {Promise<string>}
 */
export async function adminSession({ origin, request, email, password, cookie }) {
  if (cookie) return cookie.includes("=") ? cookie : `${SESSION_COOKIE}=${cookie}`;
  if (!email || !password) throw new Error("--write needs MONTOLAB_ADMIN_EMAIL + MONTOLAB_ADMIN_PASSWORD (or MONTOLAB_ADMIN_COOKIE) in the environment");
  const res = await request(`${origin}/api/admin/auth/login`, {
    method: "POST",
    headers: { origin, "sec-fetch-site": "same-origin", "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const set = (res.setCookies || []).find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  if (res.status !== 200 || !set) {
    let reason = "";
    try { reason = JSON.parse(res.text).error || ""; } catch { /* not JSON */ }
    throw new Error(`admin sign-in failed (HTTP ${res.status})${reason ? `: ${reason}` : ""}`);
  }
  return set.split(";")[0];
}

/**
 * The opt-in publish -> index flow (pages, optionally a blog post). Every step is a
 * finding-free "pass" or an error finding. Cleans up in `finally`.
 * @param {{ origin: string, request: RequestFn, cookie: string, waitSeconds?: number, includeBlog?: boolean, log?: (line: string) => void, nowMs?: number, pollMs?: number }} options
 * @returns {Promise<{ findings: Finding[], steps: { step: string, ok: boolean, attempts?: number, status?: number }[], slug: string }>}
 */
export async function runPublishFlow({ origin, request, cookie, waitSeconds = 30, includeBlog = false, log = () => {}, nowMs = Date.now(), pollMs = 1000 }) {
  const findings = [];
  const steps = [];
  const admin = { cookie, origin, "sec-fetch-site": "same-origin", "content-type": "application/json" };
  const api = async (method, apiPath, body) => {
    const res = await request(`${origin}${apiPath}`, { method, headers: admin, body: body ? JSON.stringify(body) : undefined });
    let json = {};
    try { json = JSON.parse(res.text || "{}"); } catch { /* not JSON */ }
    return { status: res.status, json };
  };
  const inSitemap = async (url) => {
    const res = await request(`${origin}/sitemap.xml`);
    return parseSitemap(res.text).entries.some((e) => sameUrl(e.loc, url));
  };
  /** Polls until `evaluate` returns no findings (the CDN / ISR cache may need a moment). */
  const expect = async (name, url, evaluate) => {
    const deadline = Date.now() + waitSeconds * 1000;
    let last = [];
    let attempt = 0;
    for (;;) {
      attempt += 1;
      const res = await request(url);
      const listed = await inSitemap(url);
      last = evaluate({ url, status: res.status, location: res.headers.location, headers: res.headers, html: res.text, inSitemap: listed });
      if (!last.length || Date.now() >= deadline) break;
      await sleep(pollMs);
    }
    steps.push({ step: name, ok: !last.length, attempts: attempt });
    log(`  ${last.length ? "FAIL" : "ok  "} ${name}${attempt > 1 ? ` (${attempt} tries)` : ""}`);
    last.forEach((f) => findings.push({ where: name, ...f }));
    return !last.length;
  };
  const mustApi = (name, res) => {
    const ok = res.status >= 200 && res.status < 300;
    steps.push({ step: name, ok, status: res.status });
    log(`  ${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : ` (HTTP ${res.status}${res.json?.error ? `: ${res.json.error}` : ""})`}`);
    if (!ok) findings.push({ where: name, level: "error", rule: "admin-api", message: `HTTP ${res.status}${res.json?.error ? ` — ${res.json.error}` : ""}` });
    return ok;
  };
  const indexable = (p) => [...evaluateIndexable(p), ...(p.inSitemap ? [] : [{ level: "error", rule: "sitemap-missing", message: `${p.url} is live but not in the sitemap` }])];
  const notListedAnd404 = (p) => [
    ...(p.status === 404 || p.status === 410 ? [] : [{ level: "error", rule: "draft-live", message: `${p.url} answered HTTP ${p.status} while it is a draft` }]),
    ...(p.inSitemap ? [{ level: "error", rule: "sitemap-stale", message: `${p.url} is in the sitemap while it is a draft` }] : []),
  ];

  const slug = testSlug(nowMs);
  const pageUrl = `${origin}/${slug}`;
  log(`· page flow: /${slug}`);
  let created = false;
  try {
    const section = { id: "sec_index_check", type: "rich_text", title: "Index check", isVisible: true, order: 1, config: { markdown: "Temporary page created by npm run index:check. It is deleted automatically." } };
    const create = await api("PUT", "/api/admin/pages", { slug, title: "Index check (temporary)", sections: [section], seo: { seoTitle: "Index check (temporary)", seoDescription: "Temporary page used to verify publishing and indexing. Deleted automatically." } });
    created = create.status === 200;
    if (mustApi("page: create draft", create)) {
      await expect("page: draft is 404 + not in sitemap", pageUrl, notListedAnd404);
      if (mustApi("page: publish", await api("PATCH", "/api/admin/pages", { slug, action: "publish" }))) {
        await expect("page: live, self-canonical, index,follow + in sitemap", pageUrl, indexable);
      }
      if (mustApi("page: set noindex", await api("PATCH", "/api/admin/pages", { slug, action: "publish", seo: { noIndex: true } }))) {
        await expect("page: noindex + out of sitemap", pageUrl, evaluateNoindexPage);
      }
      if (mustApi("page: unpublish", await api("PATCH", "/api/admin/pages", { slug, action: "unpublish" }))) {
        await expect("page: unpublished is 404 + out of sitemap", pageUrl, (p) => [...evaluateRemoved(p), ...(p.status === 404 || p.status === 410 ? [] : [{ level: "error", rule: "unpublished-live", message: `${p.url} answered HTTP ${p.status} after unpublish` }])]);
      }
    }
  } finally {
    if (created) {
      const del = await api("DELETE", `/api/admin/pages?slug=${encodeURIComponent(slug)}`);
      if (mustApi("page: delete (cleanup)", del)) await expect("page: deleted is 404 + out of sitemap", pageUrl, evaluateRemoved);
    }
  }

  if (includeBlog) {
    const postSlug = `${slug}-post`;
    const postUrl = `${origin}/blog/${postSlug}`;
    log(`· blog flow: /blog/${postSlug}`);
    const post = {
      entity: "blog",
      slug: postSlug,
      title: "Index check (temporary post)",
      excerpt: "Temporary post used to verify publishing and indexing.",
      contentMarkdown: "## Index check\n\nThis temporary post was created by npm run index:check and is deleted automatically.",
      category: "Index check",
      tags: [],
      status: "published",
      seo: { seoTitle: "Index check (temporary post)", seoDescription: "Temporary post. Deleted automatically." },
    };
    let id = "";
    try {
      const made = await api("POST", "/api/admin/cms", post);
      id = made.json?.item?.id || "";
      if (mustApi("blog: create + publish", made) && id) {
        await expect("blog: live, self-canonical, index,follow + in sitemap", postUrl, indexable);
        if (mustApi("blog: back to draft", await api("POST", "/api/admin/cms", { ...post, id, status: "draft" }))) {
          await expect("blog: draft is 404 + out of sitemap", postUrl, (p) => [...evaluateRemoved(p), ...(p.status === 404 || p.status === 410 ? [] : [{ level: "error", rule: "draft-live", message: `${p.url} answered HTTP ${p.status} as a draft` }])]);
        }
      }
    } finally {
      if (id) {
        const del = await api("DELETE", `/api/admin/cms?entity=blog&id=${encodeURIComponent(id)}`);
        if (mustApi("blog: delete (cleanup)", del)) await expect("blog: deleted is 404 + out of sitemap", postUrl, evaluateRemoved);
      }
    }
  }
  return { findings, steps, slug };
}

/**
 * @param {string[]} argv
 * @param {Record<string, string | undefined>} [env]
 */
export function parseArgs(argv, env = process.env) {
  const opts = { url: env.INDEX_CHECK_URL || "", connect: "", allowHttp: false, maxPages: 500, waitSeconds: 30, write: false, includeBlog: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--url") opts.url = argv[++i] || "";
    else if (a.startsWith("--url=")) opts.url = a.slice(6);
    else if (a === "--connect") opts.connect = argv[++i] || "";
    else if (a === "--allow-http") opts.allowHttp = true;
    else if (a === "--max-pages") opts.maxPages = Math.max(1, Number(argv[++i]) || 500);
    else if (a === "--wait") opts.waitSeconds = Math.max(1, Number(argv[++i]) || 30);
    else if (a === "--write") opts.write = true;
    else if (a === "--include-blog") opts.includeBlog = true;
    else if (a === "--help" || a === "-h") opts.help = true;
    else if (a === "--password" || a.startsWith("--password=")) throw new Error("never pass a password on the command line — set MONTOLAB_ADMIN_PASSWORD instead");
  }
  return opts;
}

/**
 * Bare origin or a readable error.
 * @param {string} input
 * @param {{ allowHttp?: boolean }} [options]
 */
export function parseOrigin(input, { allowHttp = false } = {}) {
  let url;
  try {
    url = new URL(String(input || "").trim());
  } catch {
    throw new Error("Pass the live site as --url https://www.montolab.com");
  }
  if (url.protocol !== "https:" && !(allowHttp && url.protocol === "http:")) throw new Error("--url must use https:// (use --allow-http only for a local rehearsal)");
  if (url.username || url.password || (url.pathname !== "/" && url.pathname !== "") || url.search || url.hash) throw new Error("Pass only the origin, e.g. https://www.montolab.com");
  return url.origin;
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`[SETUP] ${e.message}`);
    process.exit(2);
  }
  if (opts.help || !opts.url) {
    console.log("Usage: npm run index:check -- --url https://www.montolab.com [--write [--include-blog]] [--connect http://127.0.0.1:3000 --allow-http]");
    process.exit(opts.help ? 0 : 2);
  }
  let origin;
  try {
    origin = parseOrigin(opts.url, { allowHttp: opts.allowHttp });
    if (opts.connect) parseOrigin(opts.connect, { allowHttp: true });
  } catch (e) {
    console.error(`[SETUP] ${e.message}`);
    process.exit(2);
  }
  const request = (url, init = {}) => httpRequest(url, { ...init, connect: opts.connect || undefined });

  console.log("======================================================================");
  console.log(` Montolab publish -> index check — ${origin}${opts.connect ? ` (via ${opts.connect})` : ""}`);
  console.log(` Mode: ${opts.write ? "WRITE (creates + deletes a temporary page)" : "read-only (GET requests only)"}`);
  console.log("======================================================================");
  const audit = await runReadOnlyAudit({ origin, request, maxPages: opts.maxPages, log: (l) => console.log(l) });
  if (audit.pages.length && audit.pages.every((p) => p.status === 0)) {
    console.error("[SETUP] the site did not answer — check --url / --connect");
    process.exit(2);
  }
  let flow = { findings: [], steps: [] };
  if (opts.write) {
    let cookie;
    try {
      cookie = await adminSession({ origin, request, email: process.env.MONTOLAB_ADMIN_EMAIL, password: process.env.MONTOLAB_ADMIN_PASSWORD, cookie: process.env.MONTOLAB_ADMIN_COOKIE });
    } catch (e) {
      console.error(`[SETUP] ${e.message}`);
      process.exit(2);
    }
    flow = await runPublishFlow({ origin, request, cookie, waitSeconds: opts.waitSeconds, includeBlog: opts.includeBlog, log: (l) => console.log(l) });
  }

  const findings = [...audit.findings, ...flow.findings];
  const errors = findings.filter((f) => f.level === "error");
  const warnings = findings.filter((f) => f.level === "warn");
  const report = path.join(process.cwd(), "reports", "index-check.json");
  fs.mkdirSync(path.dirname(report), { recursive: true });
  fs.writeFileSync(report, JSON.stringify({ origin, mode: opts.write ? "write" : "read-only", generatedAt: new Date().toISOString(), errors, warnings, pages: audit.pages, flow: flow.steps }, null, 2));

  console.log("----------------------------------------------------------------------");
  for (const f of errors) console.log(`  [FAIL] ${String(f.where).padEnd(28)} ${f.rule}: ${f.message}`);
  for (const f of warnings) console.log(`  [WARN] ${String(f.where).padEnd(28)} ${f.rule}: ${f.message}`);
  console.log("----------------------------------------------------------------------");
  const okPages = audit.pages.filter((p) => !p.problems).length;
  console.log(` Sitemap: ${okPages}/${audit.pages.length} URLs indexable${opts.write ? ` · Flow: ${flow.steps.filter((s) => s.ok).length}/${flow.steps.length} steps` : ""} · ${errors.length} error(s) · ${warnings.length} warning(s)`);
  console.log(` Report : ${path.relative(process.cwd(), report)}`);
  console.log(errors.length ? " RESULT : PROBLEMS FOUND — fix the [FAIL] items, redeploy, run again." : " RESULT : OK — every sitemap URL is indexable.");
  process.exit(errors.length ? 1 : 0);
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main();
}
