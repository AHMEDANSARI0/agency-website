/**
 * Phase 5 — strict per-request nonce CSP for the admin console.
 *
 * Proves: fresh nonce per admin request, no 'unsafe-inline' in admin script-src,
 * the nonce is forwarded to Next.js via the request header, client-forged CSP
 * headers are stripped, public (ISR) pages are untouched, bootstrap-script hashes
 * match the bytes actually rendered, and the operator mode switch works.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import {
  ADMIN_CSP_NONCE_HEADER,
  buildAdminContentSecurityPolicy,
  generateCspNonce,
  resolveAdminCspMode,
} from "@/lib/security/admin-csp";
import {
  MOTION_INIT_SCRIPT,
  THEME_INIT_MODES,
  buildThemeInitScript,
  getInlineBootstrapScriptHashes,
} from "@/lib/security/inline-bootstrap-scripts";
import { ThemeStyleTag } from "@/features/themes/ThemeStyleTag";
import { createDefaultThemeConfiguration } from "@/features/themes/presets";
import type { ThemeConfiguration } from "@/types/theme";

const root = process.cwd();
const sha256Source = (body: string) => `'sha256-${crypto.createHash("sha256").update(body).digest("base64")}'`;
const directive = (policy: string, name: string) =>
  policy.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name} `)) ?? "";

afterEach(() => {
  vi.unstubAllEnvs();
});

async function runMiddleware(pathname: string, init?: { headers?: Record<string, string> }) {
  const { middleware } = await import("@/middleware");
  return middleware(new NextRequest(new URL(pathname, "https://montolab.xyz"), init));
}

describe("Phase 5 — admin strict CSP", () => {
  it("1. builds a nonce policy without 'unsafe-inline' scripts and with locked-down directives", async () => {
    const nonce = generateCspNonce();
    expect(nonce).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(generateCspNonce()).not.toBe(nonce);

    const hashes = await getInlineBootstrapScriptHashes();
    const prod = buildAdminContentSecurityPolicy({ nonce, scriptHashes: hashes, isDevelopment: false, strictFrameHeaders: true });
    const scriptSrc = directive(prod, "script-src");
    expect(scriptSrc).toContain(`'nonce-${nonce}'`);
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(scriptSrc).not.toContain("'unsafe-eval'");
    expect(scriptSrc).not.toContain("googletagmanager");
    for (const hash of hashes) expect(scriptSrc).toContain(hash);
    expect(directive(prod, "script-src-attr")).toBe("script-src-attr 'none'");
    expect(directive(prod, "object-src")).toBe("object-src 'none'");
    expect(directive(prod, "connect-src")).toBe("connect-src 'self'");
    expect(directive(prod, "form-action")).toBe("form-action 'self'");
    expect(directive(prod, "frame-src")).toBe("frame-src 'self'");
    expect(directive(prod, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(prod).toContain("upgrade-insecure-requests");

    const dev = buildAdminContentSecurityPolicy({ nonce, scriptHashes: hashes, isDevelopment: true, strictFrameHeaders: false });
    expect(directive(dev, "script-src")).toContain("'unsafe-eval'");
    expect(dev).not.toContain("frame-ancestors");

    expect(() =>
      buildAdminContentSecurityPolicy({ nonce: "bad'; script-src *", scriptHashes: [], isDevelopment: false, strictFrameHeaders: false }),
    ).toThrow("Invalid CSP nonce.");
  });

  it("2. allows exactly the bootstrap script bytes that are rendered (theme ×3 modes + motion)", async () => {
    const hashes = await getInlineBootstrapScriptHashes();
    expect(hashes).toHaveLength(THEME_INIT_MODES.length + 1);

    const base = createDefaultThemeConfiguration();
    for (const mode of THEME_INIT_MODES) {
      const config = { ...base, defaultMode: mode, publishedRender: undefined } as ThemeConfiguration;
      const html = renderToStaticMarkup(React.createElement(ThemeStyleTag, { themeConfig: config }));
      const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]!);
      expect(scripts).toHaveLength(1);
      expect(scripts[0]).toBe(buildThemeInitScript(mode));
      expect(hashes).toContain(sha256Source(scripts[0]!));
    }
    // Unknown stored modes behave like "light" and reuse its hash (finite hash set).
    expect(buildThemeInitScript("sepia")).toBe(buildThemeInitScript("light"));
    expect(hashes).toContain(sha256Source(MOTION_INIT_SCRIPT));

    // The motion literal must stay inside <head> of the root layout (legacy tests) AND
    // remain byte-identical to the hashed constant.
    const layout = fs.readFileSync(path.join(root, "src/app/layout.tsx"), "utf8");
    const head = layout.match(/<head>([\s\S]*?)<\/head>/)?.[1] ?? "";
    const literal = head.match(/id="of-motion-init"[\s\S]*?__html:\s*`([\s\S]*?)`/)?.[1];
    expect(literal).toBe(MOTION_INIT_SCRIPT);
    expect(head).toContain("<ThemeStyleTag themeConfig={themeConfig} />");
    expect(head.match(/<script\b/g)).toHaveLength(1);
  });

  it("3. middleware issues a fresh enforced nonce CSP per admin request and forwards it to Next.js", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const first = await runMiddleware("/admin/login");
    const second = await runMiddleware("/admin/login");
    const policy = first.headers.get("content-security-policy") ?? "";
    const nonce = policy.match(/'nonce-([^']+)'/)?.[1];
    expect(nonce).toBeTruthy();
    expect(directive(policy, "script-src")).not.toContain("'unsafe-inline'");
    expect(first.headers.get("content-security-policy-report-only")).toBeNull();
    expect(second.headers.get("content-security-policy")).not.toBe(policy);

    // NextResponse.next({ request: { headers } }) exposes overridden request headers as x-middleware-request-*.
    expect(first.headers.get("x-middleware-request-content-security-policy")).toBe(policy);
    expect(first.headers.get(`x-middleware-request-${ADMIN_CSP_NONCE_HEADER}`)).toBe(nonce);
    expect(first.headers.get("cache-control")).toBe("no-store, max-age=0");
    expect(first.headers.get("x-robots-tag")).toBe("noindex, nofollow, noarchive");
  });

  it("4. strips client-forged CSP/nonce request headers and leaves public ISR pages untouched", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const forged = {
      "content-security-policy": "script-src 'nonce-attackerattackerAA=='",
      [ADMIN_CSP_NONCE_HEADER]: "attackerattackerAA==",
    };
    const admin = await runMiddleware("/admin/recover", { headers: forged });
    expect(admin.headers.get("x-middleware-request-content-security-policy")).not.toContain("attacker");
    expect(admin.headers.get(`x-middleware-request-${ADMIN_CSP_NONCE_HEADER}`)).not.toContain("attacker");

    const home = await runMiddleware("/", { headers: forged });
    expect(home.headers.get("content-security-policy")).toBeNull();
    expect(home.headers.get("x-middleware-request-content-security-policy")).toBeNull();
    expect(home.headers.get(`x-middleware-request-${ADMIN_CSP_NONCE_HEADER}`)).toBeNull();

    const pricing = await runMiddleware("/pricing");
    expect(pricing.headers.get("content-security-policy")).toBeNull();

    // Unauthenticated protected routes still redirect before any rendering.
    const dashboard = await runMiddleware("/admin/leads");
    expect(dashboard.status).toBe(307);
    expect(dashboard.headers.get("location")).toContain("/admin/login");
  });

  it("5. honours the MONTOLAB_ADMIN_CSP_MODE operator switch and environment defaults", async () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(resolveAdminCspMode()).toBe("report-only");
    const dev = await runMiddleware("/admin/login");
    expect(dev.headers.get("content-security-policy")).toBeNull();
    expect(dev.headers.get("content-security-policy-report-only")).toContain("'nonce-");
    // Next.js also reads the nonce from the report-only request header.
    expect(dev.headers.get("x-middleware-request-content-security-policy-report-only")).toContain("'nonce-");

    vi.stubEnv("NODE_ENV", "production");
    expect(resolveAdminCspMode()).toBe("enforce");
    vi.stubEnv("MONTOLAB_ADMIN_CSP_MODE", "report-only");
    expect(resolveAdminCspMode()).toBe("report-only");
    vi.stubEnv("MONTOLAB_ADMIN_CSP_MODE", "off");
    const off = await runMiddleware("/admin/login");
    expect(off.headers.get("content-security-policy")).toBeNull();
    expect(off.headers.get("content-security-policy-report-only")).toBeNull();
    vi.stubEnv("MONTOLAB_ADMIN_CSP_MODE", "garbage");
    expect(resolveAdminCspMode()).toBe("enforce");
  });

  it("6. keeps the static next.config admin CSP as a defence-in-depth fallback", async () => {
    const config = fs.readFileSync(path.join(root, "next.config.ts"), "utf8");
    expect(config).toContain('source: "/admin/:path*"');
    const middleware = fs.readFileSync(path.join(root, "src/middleware.ts"), "utf8");
    expect(middleware).toContain("createAdminCspHeaders");
    expect(middleware).toContain('requestHeaders.delete("content-security-policy")');
  });
});
