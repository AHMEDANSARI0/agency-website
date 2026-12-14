import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as quality from "../scripts/quality/seo-rules.mjs";
import {
  CSP_REPORT_PATH,
  buildPublicContentSecurityPolicy,
  buildReportingEndpointsHeader,
  parseCspReportPayload,
} from "@/lib/security/public-csp";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetModules();
});

async function loadGlobalHeaders(env: "production" | "development") {
  vi.stubEnv("NODE_ENV", env);
  vi.stubEnv("ENABLE_STRICT_FRAME_HEADERS", "false");
  vi.stubEnv("MONTOLAB_ALLOW_LOCAL_DEV_DB", "false");
  vi.resetModules();
  const { default: config } = await import("../next.config");
  const rules = await config.headers!();
  const global = rules.find((r) => r.source === "/(.*)")!.headers;
  const value = (key: string) => global.filter((h) => h.key.toLowerCase() === key.toLowerCase()).at(-1)?.value ?? "";
  return { csp: value("Content-Security-Policy"), reporting: value("Reporting-Endpoints") };
}

const directive = (csp: string, name: string) =>
  csp.split(";").map((x) => x.trim()).find((x) => x === name || x.startsWith(`${name} `)) ?? "";

describe("Phase 9 — hardened public CSP (cache-friendly, no nonce)", () => {
  it("ships the hardened directive set from next.config in production", async () => {
    const { csp, reporting } = await loadGlobalHeaders("production");
    expect(directive(csp, "script-src")).toBe("script-src 'self' 'unsafe-inline' https://www.googletagmanager.com");
    expect(directive(csp, "script-src-attr")).toBe("script-src-attr 'none'");
    expect(directive(csp, "media-src")).toBe("media-src 'self' data: blob: https:");
    expect(directive(csp, "worker-src")).toBe("worker-src 'self' blob:");
    expect(directive(csp, "manifest-src")).toBe("manifest-src 'self'");
    expect(directive(csp, "frame-src")).toBe("frame-src 'self'");
    expect(directive(csp, "frame-ancestors")).toBe("frame-ancestors 'self'");
    expect(directive(csp, "report-uri")).toBe(`report-uri ${CSP_REPORT_PATH}`);
    expect(directive(csp, "report-to")).toBe("report-to csp-endpoint");
    expect(reporting).toBe(`csp-endpoint="${CSP_REPORT_PATH}"`);
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).not.toContain("supabase");
    expect(quality.evaluatePageCsp(csp)).toEqual([]);
  });

  it("allows GA4 per Google's documented endpoints and nothing else external", () => {
    const csp = buildPublicContentSecurityPolicy({ allowUnsafeEval: false, strictFrameHeaders: true });
    const connect = directive(csp, "connect-src").split(/\s+/).slice(1);
    expect(connect).toEqual([
      "'self'",
      "https://www.google-analytics.com",
      "https://*.google-analytics.com",
      "https://*.analytics.google.com",
      "https://*.googletagmanager.com",
    ]);
  });

  it("never mixes 'unsafe-inline' with a nonce/hash (would break cached Next.js pages)", () => {
    for (const allowUnsafeEval of [true, false]) {
      const scriptSrc = directive(buildPublicContentSecurityPolicy({ allowUnsafeEval, strictFrameHeaders: true }), "script-src");
      expect(scriptSrc).toContain("'unsafe-inline'");
      expect(scriptSrc).not.toMatch(/'(nonce-|sha256-|sha384-|sha512-)/);
    }
    const mixed = "default-src 'self'; script-src 'self' 'unsafe-inline' 'sha256-abc'";
    expect(quality.evaluatePageCsp(mixed).some((f: { message: string }) => f.message.includes("mixes"))).toBe(true);
  });

  it("keeps development compatibility (eval for HMR, no frame-ancestors on http)", async () => {
    const { csp } = await loadGlobalHeaders("development");
    expect(directive(csp, "script-src")).toContain("'unsafe-eval'");
    expect(csp).not.toContain("frame-ancestors");
    expect(directive(csp, "script-src-attr")).toBe("script-src-attr 'none'");
  });

  it("can drop reporting directives and exposes the Reporting-Endpoints value", () => {
    const csp = buildPublicContentSecurityPolicy({ allowUnsafeEval: false, strictFrameHeaders: false, reporting: false });
    expect(csp).not.toContain("report-");
    expect(buildReportingEndpointsHeader()).toBe('csp-endpoint="/api/csp-report"');
  });

  it("keeps public pages statically cacheable (no nonce plumbing for public routes)", () => {
    const middleware = fs.readFileSync(path.join(process.cwd(), "src/middleware.ts"), "utf8");
    expect(middleware).toContain("const adminCsp = isAdminRoute ? await createAdminCspHeaders() : null;");
    expect(middleware).not.toContain("public-csp");
    const home = fs.readFileSync(path.join(process.cwd(), "src/app/(website)/page.tsx"), "utf8");
    expect(home).toContain("export const revalidate = 86400");
  });
});

describe("Phase 9 — CSP report parsing", () => {
  it("parses legacy report-uri bodies and strips query strings / origins", () => {
    const [v] = parseCspReportPayload({
      "csp-report": {
        "document-uri": "https://montolab.com/pricing?email=a@b.com#x",
        "violated-directive": "script-src-attr 'none'",
        "blocked-uri": "inline",
        "source-file": "https://montolab.com/_next/static/chunks/app.js?v=2",
        "line-number": 7,
      },
    });
    expect(v).toEqual({
      documentPath: "/pricing",
      directive: "script-src-attr",
      blocked: "inline",
      source: "https://montolab.com/_next/static/chunks/app.js:7",
      disposition: "enforce",
    });
  });

  it("parses Reporting API batches, ignores other report types and extension noise", () => {
    const out = parseCspReportPayload([
      { type: "csp-violation", body: { documentURL: "https://montolab.com/", effectiveDirective: "media-src", blockedURL: "https://cdn.x.com/v.mp4?token=s3cret", disposition: "report" } },
      { type: "csp-violation", body: { documentURL: "https://montolab.com/", effectiveDirective: "script-src-elem", blockedURL: "chrome-extension://abc/inject.js" } },
      { type: "deprecation", body: { id: "x" } },
      null,
      "junk",
    ]);
    expect(out).toEqual([{ documentPath: "/", directive: "media-src", blocked: "https://cdn.x.com/v.mp4", source: "", disposition: "report" }]);
  });

  it("caps batches at 10, truncates fields and rejects junk", () => {
    const many = Array.from({ length: 50 }, () => ({ type: "csp-violation", body: { effectiveDirective: "img-src", blockedURL: `https://x.com/${"a".repeat(500)}`, documentURL: "https://m.com/" } }));
    const out = parseCspReportPayload(many);
    expect(out).toHaveLength(10);
    expect(out[0]!.blocked.length).toBeLessThanOrEqual(200);
    expect(parseCspReportPayload("x")).toEqual([]);
    expect(parseCspReportPayload({ "csp-report": { "blocked-uri": "inline" } })).toEqual([]);
    expect(parseCspReportPayload({ "csp-report": { "effective-directive": "img-src\n[fake] log" } })[0]!.directive).not.toContain("\n");
  });
});

describe("Phase 9 — /api/csp-report route", () => {
  const post = (body: string, type = "application/csp-report") =>
    new Request("http://localhost/api/csp-report", { method: "POST", headers: { "content-type": type }, body });
  const legacy = JSON.stringify({ "csp-report": { "document-uri": "https://m.com/a?q=1", "effective-directive": "img-src", "blocked-uri": "https://evil.example/p.gif?id=7" } });

  it("logs sanitized violations and answers 204 without persisting anything", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { POST } = await import("@/app/api/csp-report/route");
    const res = await POST(post(legacy));
    expect(res.status).toBe(204);
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(warn).toHaveBeenCalledTimes(1);
    const line = String(warn.mock.calls[0]![0]);
    expect(line).toContain("[csp-violation]");
    expect(line).toContain('"blocked":"https://evil.example/p.gif"');
    expect(line).not.toContain("id=7");
    expect(line).not.toContain("q=1");
    const source = fs.readFileSync(path.join(process.cwd(), "src/app/api/csp-report/route.ts"), "utf8");
    expect(source).not.toMatch(/@\/lib\/database|\bdb\./);
  });

  it("rejects wrong content types, malformed and oversized bodies, and GET", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { POST, GET } = await import("@/app/api/csp-report/route");
    expect((await POST(post(legacy, "text/plain"))).status).toBe(415);
    expect((await POST(post("{oops"))).status).toBe(400);
    expect((await POST(post(JSON.stringify({ pad: "a".repeat(9000) }), "application/json"))).status).toBe(413);
    expect(GET().status).toBe(405);
  });

  it("rate-limits per client and silently drops excess reports", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { POST } = await import("@/app/api/csp-report/route");
    const statuses: number[] = [];
    for (let i = 0; i < 30; i += 1) statuses.push((await POST(post(legacy))).status);
    expect(new Set(statuses)).toEqual(new Set([204]));
    expect(warn.mock.calls.length).toBeLessThanOrEqual(20);
    expect(warn.mock.calls.length).toBeGreaterThan(0);
  });
});

describe("Phase 9 — site audit enforces the real CSP", () => {
  const audit = fs.readFileSync(path.join(process.cwd(), "scripts/quality/site-audit.mjs"), "utf8");

  it("does not bypass CSP and records securitypolicyviolation events", () => {
    expect(audit).not.toContain("bypassCSP");
    expect(audit).toContain('document.addEventListener("securitypolicyviolation"');
    expect(audit).toContain("evaluatePageCsp(cspHeader");
  });

  it("flags a missing header, missing directives and observed violations", () => {
    expect(quality.evaluatePageCsp("")).toEqual([{ level: "error", rule: "csp", message: "Content-Security-Policy header missing" }]);
    const weak = quality.evaluatePageCsp("default-src 'self'; script-src 'self' 'unsafe-inline'");
    expect(weak.filter((f: { level: string }) => f.level === "error").length).toBe(5);
    const good = buildPublicContentSecurityPolicy({ allowUnsafeEval: true, strictFrameHeaders: false });
    const v = quality.evaluatePageCsp(good, [
      { directive: "script-src-elem", blocked: "https://evil.example/x.js" },
      { directive: "script-src-elem", blocked: "https://evil.example/x.js" },
    ]);
    expect(v).toEqual([{ level: "error", rule: "csp-violation", message: "script-src-elem blocked https://evil.example/x.js" }]);
  });
});

describe("Phase 9 — unknown admin URLs render a nonce-compatible 404", () => {
  it("routes unmatched /admin/* through a dynamic catch-all that calls notFound()", async () => {
    const file = path.join(process.cwd(), "src/app/admin/[...missing]/page.tsx");
    const source = fs.readFileSync(file, "utf8");
    expect(source).toContain('export const dynamic = "force-dynamic";');
    const mod = await import("@/app/admin/[...missing]/page");
    expect(() => mod.default()).toThrow();
  });
});
