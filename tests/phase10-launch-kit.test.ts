import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as rules from "../scripts/quality/launch-rules.mjs";
import { runLaunchCheck } from "../scripts/launch-check.mjs";
import { evaluateNoJs } from "../scripts/quality/seo-rules.mjs";
import { buildPublicContentSecurityPolicy, buildReportingEndpointsHeader } from "@/lib/security/public-csp";
import { buildAdminContentSecurityPolicy } from "@/lib/security/admin-csp";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");
type Finding = { level: string; rule: string; message: string; where?: string };
const ids = (list: Finding[]) => list.map((f) => `${f.level}:${f.rule}`);

const ORIGIN = "https://montolab.test";
const publicHeaders = (overrides: Record<string, string> = {}) => ({
  "strict-transport-security": "max-age=31536000",
  "content-security-policy": buildPublicContentSecurityPolicy({ allowUnsafeEval: false, strictFrameHeaders: true }),
  "reporting-endpoints": buildReportingEndpointsHeader(),
  "x-content-type-options": "nosniff",
  "x-frame-options": "SAMEORIGIN",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=()",
  ...overrides,
});
const adminHeaders = (overrides: Record<string, string> = {}) => ({
  "content-security-policy": buildAdminContentSecurityPolicy({ nonce: "AAAAAAAAAAAAAAAAAAAAAA==", scriptHashes: [], isDevelopment: false, strictFrameHeaders: true }),
  "x-robots-tag": "noindex, nofollow, noarchive",
  "cache-control": "no-store, max-age=0",
  ...overrides,
});
const pageHtml = (p: string, extra = "") =>
  `<html lang="en"><head><title>T</title><link rel="canonical" href="${ORIGIN}${p}"/><meta property="og:image" content="${ORIGIN}/og-image.png"/><meta name="robots" content="index, follow"/></head><body><h1>Hi</h1>${extra}</body></html>`;

describe("Phase 10 — launch rules", () => {
  it("accepts only a clean https origin", () => {
    expect(rules.parseLaunchOrigin("https://montolab.com/")).toBe("https://montolab.com");
    expect(() => rules.parseLaunchOrigin("http://montolab.com")).toThrow(/https/);
    expect(rules.parseLaunchOrigin("http://127.0.0.1:3199", { allowHttp: true })).toBe("http://127.0.0.1:3199");
    expect(() => rules.parseLaunchOrigin("https://montolab.com/pricing")).toThrow(/origin/);
    expect(() => rules.parseLaunchOrigin("https://user:pw@montolab.com")).toThrow(/origin/);
    expect(() => rules.parseLaunchOrigin("nope")).toThrow(/--url/);
    expect(rules.alternateHost("montolab.com")).toBe("www.montolab.com");
    expect(rules.alternateHost("www.montolab.com")).toBe("montolab.com");
    expect(rules.alternateHost("app.montolab.com")).toBeNull();
    expect(rules.alternateHost("127.0.0.1")).toBeNull();
  });

  it("passes production public headers and flags dev/missing protections", () => {
    expect(rules.evaluatePublicHeaders(publicHeaders())).toEqual([]);
    const dev = rules.evaluatePublicHeaders(publicHeaders({ "content-security-policy": buildPublicContentSecurityPolicy({ allowUnsafeEval: true, strictFrameHeaders: false }) }));
    expect(dev.some((f: Finding) => f.message.includes("'unsafe-eval'"))).toBe(true);
    const bare = ids(rules.evaluatePublicHeaders({}));
    for (const id of ["error:hsts", "error:csp", "error:headers", "warn:headers"]) expect(bare).toContain(id);
    expect(ids(rules.evaluatePublicHeaders(publicHeaders({ "strict-transport-security": "max-age=600" })))).toEqual(["warn:hsts"]);
    expect(ids(rules.evaluatePublicHeaders(publicHeaders({ "x-powered-by": "Next.js" })))).toEqual(["warn:headers"]);
  });

  it("requires the strict nonce policy, noindex and no-store on the admin console", () => {
    expect(rules.evaluateAdminHeaders(adminHeaders())).toEqual([]);
    // X-Frame-Options: DENY is an accepted alternative to frame-ancestors 'none'
    const noAncestors = buildAdminContentSecurityPolicy({ nonce: "AAAAAAAAAAAAAAAAAAAAAA==", scriptHashes: [], isDevelopment: false, strictFrameHeaders: false });
    expect(rules.evaluateAdminHeaders(adminHeaders({ "content-security-policy": noAncestors, "x-frame-options": "DENY" }))).toEqual([]);
    expect(ids(rules.evaluateAdminHeaders(adminHeaders({ "content-security-policy": noAncestors })))).toEqual(["error:admin-csp"]);
    const weak = rules.evaluateAdminHeaders({ "content-security-policy": "script-src 'self' 'unsafe-inline'" });
    expect(weak.map((f: Finding) => f.message).join(" | ")).toMatch(/no per-request nonce.*unsafe-inline/);
    expect(ids(weak)).toContain("error:admin-headers");
  });

  it("checks the http->https and www/apex redirects", () => {
    expect(rules.evaluateHttpRedirect(308, "https://montolab.test/", ORIGIN)).toEqual([]);
    expect(ids(rules.evaluateHttpRedirect(307, "https://montolab.test/", ORIGIN))).toEqual(["warn:https-redirect"]);
    expect(ids(rules.evaluateHttpRedirect(200, null, ORIGIN))).toEqual(["error:https-redirect"]);
    expect(ids(rules.evaluateHttpRedirect(301, "http://montolab.test/", ORIGIN))).toEqual(["error:https-redirect"]);
    expect(rules.evaluateAlternateHost({ status: 308, location: "https://montolab.test/" }, ORIGIN)).toEqual([]);
    expect(rules.evaluateAlternateHost({ unreachable: true }, ORIGIN)).toEqual([]);
    expect(ids(rules.evaluateAlternateHost({ status: 200 }, ORIGIN))).toEqual(["warn:canonical-host"]);
    expect(ids(rules.evaluateAlternateHost({ status: 308, location: "https://evil.test/" }, ORIGIN))).toEqual(["warn:canonical-host"]);
  });

  it("catches sitemap / robots URLs on localhost or preview hosts", () => {
    const xml = `<urlset><url><loc>${ORIGIN}/</loc></url><url><loc>http://localhost:3000/a</loc></url><url><loc>http://localhost:3000/b</loc></url></urlset>`;
    const f = rules.evaluateSitemapOrigins(xml, "Sitemap: https://x.vercel.app/sitemap.xml", ORIGIN);
    expect(f.map((x: Finding) => x.message)).toEqual([
      "2 sitemap URL(s) use http://localhost:3000 instead of https://montolab.test — set NEXT_PUBLIC_SITE_URL and redeploy",
      "robots.txt points crawlers to https://x.vercel.app instead of https://montolab.test",
    ]);
    expect(rules.evaluateSitemapOrigins(`<loc>${ORIGIN}/</loc>`, `Sitemap: ${ORIGIN}/sitemap.xml`, ORIGIN)).toEqual([]);
  });

  it("finds leftover placeholders, localhost links, wrong canonicals and noindex on live pages", () => {
    expect(rules.evaluateLivePage({ path: "/a", status: 200, html: pageHtml("/a"), canonicalOrigin: ORIGIN })).toEqual([]);
    const bad = rules.evaluateLivePage({
      path: "/a",
      status: 200,
      canonicalOrigin: ORIGIN,
      html: `<head><link href="https://montolab.vercel.app/a" rel="canonical"><meta content="noindex" name="robots"></head><p>Mail {{CONTACT_EMAIL}} from {{ PRICE_FROM }}</p><a href="http://localhost:3000/x">x</a>`,
    });
    expect(ids(bad)).toEqual(["error:placeholder", "error:localhost", "error:canonical", "error:noindex", "error:preview-domain"]);
    expect(bad[0].message).toContain("{{CONTACT_EMAIL}}");
    expect(ids(rules.evaluateLivePage({ path: "/a", status: 500, html: "", canonicalOrigin: ORIGIN }))).toEqual(["error:status"]);
    // React's {{ in normal code/JSON must not be mistaken for an owner token
    expect(rules.evaluateLivePage({ path: "/a", status: 200, html: pageHtml("/a", "<code>{{a}} {{ value }}</code>"), canonicalOrigin: ORIGIN })).toEqual([]);
  });

  it("covers soft-404s, exposed files, setup page, liveness and the social image", () => {
    expect(rules.evaluateNotFound(404)).toEqual([]);
    expect(ids(rules.evaluateNotFound(200))).toEqual(["error:soft-404"]);
    expect(ids(rules.evaluateSensitivePath("/.env", 200, "text/plain"))).toEqual(["error:exposed-file"]);
    expect(rules.evaluateSensitivePath("/.env", 404, "text/html")).toEqual([]);
    expect(rules.SENSITIVE_PATHS).toContain("/data/montolab-db.json");
    expect(ids(rules.evaluateSetupPage(200))).toEqual(["warn:admin-setup"]);
    expect(rules.evaluateSetupPage(404)).toEqual([]);
    expect(ids(rules.evaluateLiveness(503))).toEqual(["error:health"]);
    expect(rules.evaluateOgImage(200, "image/png")).toEqual([]);
    expect(ids(rules.evaluateOgImage(200, "text/html"))).toEqual(["warn:og-image"]);
  });
});

/** In-memory fake of a deployed site for runLaunchCheck (no network). */
function fakeSite(opts: { placeholders?: boolean; sitemapHost?: string; httpRedirect?: boolean; exposeEnv?: boolean } = {}) {
  const host = opts.sitemapHost ?? ORIGIN;
  const pages = ["/", "/services", "/pricing", "/about", "/contact", "/blog", "/case-studies", "/faq", "/blog/post-1"];
  const res = (status: number, body = "", headers: Record<string, string> = {}) =>
    new Response(status === 308 || status === 204 ? null : body, { status, headers });
  const calls: string[] = [];
  const fetchImpl = async (input: string | URL) => {
    const url = new URL(String(input));
    calls.push(url.href);
    if (url.protocol === "http:") return opts.httpRedirect === false ? res(200, "plain") : res(308, "", { location: `${ORIGIN}${url.pathname}` });
    if (url.host === "www.montolab.test") return res(308, "", { location: `${ORIGIN}/` });
    const p = url.pathname;
    if (pages.includes(p)) return res(200, pageHtml(p, opts.placeholders && p === "/pricing" ? "<p>From {{PRICE_FROM}}</p>" : p === "/contact" ? '<a href="mailto:hello@montolab.test">hello@montolab.test</a>' : ""), { ...publicHeaders(), "content-type": "text/html" });
    if (p === "/admin/login") return res(200, "<html></html>", adminHeaders());
    if (p === "/api/health") return res(200, "{}");
    if (p === "/robots.txt") return res(200, `User-agent: *\nAllow: /\nSitemap: ${ORIGIN}/sitemap.xml`);
    if (p === "/sitemap.xml") return res(200, `<urlset>${pages.map((x) => `<url><loc>${host}${x}</loc></url>`).join("")}</urlset>`);
    if (p === "/og-image.png") return res(200, "png", { "content-type": "image/png" });
    if (p === "/.env" && opts.exposeEnv) return res(200, "SECRET=1", { "content-type": "text/plain" });
    return res(404, "<html>not found</html>", { "content-type": "text/html" });
  };
  return { fetchImpl: fetchImpl as unknown as typeof fetch, calls };
}

describe("Phase 10 — runLaunchCheck end to end (fake site, no network)", () => {
  it("reports READY for a correctly configured deployment and only uses GET", async () => {
    const site = fakeSite();
    const result = await runLaunchCheck({ origin: ORIGIN, fetchImpl: site.fetchImpl });
    expect(result.findings).toEqual([]);
    expect(result.pages.map((p: { path: string }) => p.path)).toContain("/blog/post-1");
    expect(site.calls).toContain("http://montolab.test/");
    expect(site.calls).toContain("https://www.montolab.test/");
    expect(site.calls.some((u) => u.includes("/api/leads"))).toBe(false);
  });

  it("fails on placeholders, wrong sitemap host, missing https redirect and exposed files", async () => {
    const site = fakeSite({ placeholders: true, sitemapHost: "http://localhost:3000", httpRedirect: false, exposeEnv: true });
    const result = await runLaunchCheck({ origin: ORIGIN, fetchImpl: site.fetchImpl });
    const got = result.findings.map((f: Finding) => `${f.where} ${f.rule}`);
    expect(got).toEqual(expect.arrayContaining(["/pricing placeholder", "/sitemap.xml sitemap-origin", "http:// https-redirect", "/.env exposed-file"]));
    // pages from a localhost sitemap are still fetched on the canonical origin by path
    expect(site.calls).toContain(`${ORIGIN}/blog/post-1`);
  });

  it("stops early with a readable error when the site is unreachable", async () => {
    const failing = (async () => {
      throw Object.assign(new Error("fetch failed"), { cause: { code: "ENOTFOUND" } });
    }) as unknown as typeof fetch;
    const result = await runLaunchCheck({ origin: ORIGIN, fetchImpl: failing });
    expect(result.findings).toEqual([{ where: "/", level: "error", rule: "reachable", message: "site unreachable: ENOTFOUND" }]);
  });
});

describe("Phase 10 — production preflight is usable", () => {
  const run = (args: string[], env: Record<string, string>) => {
    const p = spawnSync(process.execPath, ["scripts/preflight-check.mjs", ...args], { cwd: root, encoding: "utf8", env: { ...process.env, NODE_ENV: "test", ...env } });
    return { status: p.status, text: p.stdout + p.stderr };
  };
  const goodEnv = {
    NEXT_PUBLIC_SITE_URL: "https://agency.invalid",
    AUTH_SECRET: "c".repeat(64),
    DATABASE_URL: "postgres://SYNTHETIC_SECRET@invalid/db",
    MONTOLAB_ALLOWED_WRITE_HOSTS: "agency.invalid",
    MONTOLAB_TRUSTED_CLIENT_IP_HEADER: "x-real-ip",
    MONTOLAB_ALLOW_LOCAL_DEV_DB: "false",
  };

  it("treats seed-template placeholders as a warning pointing to launch:check in production mode", () => {
    const r = run(["--mode=production"], goodEnv);
    expect(r.text).not.toContain("Unfilled owner content placeholders remain");
    expect(r.text).toContain("npm run launch:check -- --url");
    expect(r.text).not.toContain("SYNTHETIC_SECRET");
    expect(r.status).toBe(0);
  });

  it("still fails when --strict-placeholders is requested explicitly", () => {
    const r = run(["--strict-placeholders"], {});
    expect(r.status).toBe(1);
    expect(r.text).toContain("Unfilled owner content placeholders remain");
  });
});

describe("Phase 10 — no-JavaScript gate, regressions and launch docs", () => {
  it("fails when the heading or most content is invisible without JavaScript", () => {
    expect(evaluateNoJs({ h1Visible: true, textCount: 40, hiddenCount: 4 })).toEqual([]);
    expect(evaluateNoJs({ h1Visible: false, textCount: 40, hiddenCount: 0 }).map((f: Finding) => f.rule)).toEqual(["nojs-h1"]);
    expect(evaluateNoJs({ h1Visible: true, textCount: 10, hiddenCount: 4 }).map((f: Finding) => f.rule)).toEqual(["nojs-content"]);
    const audit = read("scripts/quality/site-audit.mjs");
    expect(audit).toContain("javaScriptEnabled: false");
    expect(audit.indexOf("no-JavaScript pass")).toBeLessThan(audit.indexOf("await browser.close()"));
  });

  it("uses next/link for in-app admin links (fresh-checkout lint, Phase 9 catch-all)", () => {
    const modal = read("src/features/admin/cms/MediaPickerModal.tsx");
    expect(modal).toContain('import Link from "next/link";');
    expect(modal).not.toMatch(/<a\s+href="\/admin/);
  });

  it("ships the launch kit: scripts, manual workflow, owner guide and deployment checklist", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts["launch:check"]).toBe("node scripts/launch-check.mjs");
    expect(pkg.scripts["preflight:production"]).toBe("node scripts/preflight-check.mjs --mode=production");

    const wf = read(".github/workflows/launch-check.yml");
    expect(wf).toContain("workflow_dispatch:");
    expect(wf).toContain("permissions:\n  contents: read");
    expect(wf).toContain("LAUNCH_URL: ${{ inputs.url }}");
    expect(wf).not.toMatch(/\$\{\{\s*secrets\./);
    expect(wf).not.toMatch(/run: .*\$\{\{\s*inputs\./); // input passed via env, never interpolated into the shell

    const owner = read("OWNER_VALUES_NEEDED.md");
    for (const token of ["{{CONTACT_EMAIL}}", "{{PRICE_FROM}}", "OWNER_CONTACT_EMAIL", "OWNER_PRICE_FROM", "OWNER_FOUNDER_PHOTO_URL", "Owner launch information"]) expect(owner).toContain(token);
    expect(read("src/lib/owner-config.ts")).toContain("See OWNER_VALUES_NEEDED.md.");

    const envExample = read(".env.example");
    for (const name of ["OWNER_CONTACT_EMAIL", "OWNER_PRICE_FROM", "OWNER_FOUNDER_PHOTO_URL"]) expect(envExample).toContain(name);

    const handover = read("DEPLOYMENT_AND_HANDOVER.md");
    for (const text of ["npm run launch:check -- --url", "Launch Day Checklist", "/api/csp-report", "csp-violation", "vercel.json", "OWNER_VALUES_NEEDED.md", "Post-deploy health check: `GET /api/health?probe=liveness`"]) {
      expect(handover).toContain(text);
    }
    expect(handover).not.toMatch(/Post-deploy health check:\s*\n\s*\n---/);
  });
});

describe("Phase 10 — dev-toolchain audit stays clean without an ESLint major upgrade", () => {
  it("routes flat-cache onto a patched rimraf/glob and keeps every glob copy past GHSA-c6wh-w8c3-cv3g", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.overrides["flat-cache"]).toEqual({ rimraf: "6.1.4" });
    expect(pkg.overrides.postcss).toBe("8.5.34");
    const lock = JSON.parse(read("package-lock.json"));
    const versions = (name: string) =>
      Object.entries(lock.packages as Record<string, { version?: string }>)
        .filter(([key]) => key === `node_modules/${name}` || key.endsWith(`/node_modules/${name}`))
        .map(([, value]) => value.version ?? "");
    const newer = (v: string, floor: number[]) => {
      const parts = v.split(".").map(Number);
      for (let i = 0; i < 3; i += 1) if ((parts[i] ?? 0) !== floor[i]) return (parts[i] ?? 0) > floor[i]!;
      return true;
    };
    expect(versions("glob").length).toBeGreaterThan(0);
    for (const v of versions("glob")) expect(newer(v, [14, 0, 6]), `glob ${v}`).toBe(true);
    for (const v of versions("rimraf")) expect(newer(v, [6, 1, 4]), `rimraf ${v}`).toBe(true);
    for (const v of versions("minimatch").filter((x) => x.startsWith("11."))) expect(newer(v, [11, 0, 10]), `minimatch ${v}`).toBe(true);
  });
});
