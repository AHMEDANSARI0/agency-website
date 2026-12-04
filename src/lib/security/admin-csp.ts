/**
 * Strict, per-request Content-Security-Policy for the admin console (Phase 5).
 *
 * Why only admin: public pages are statically generated / ISR-cached, and a
 * per-request nonce cannot be embedded in cached HTML. Admin routes are
 * `force-dynamic` and never cached, so they can carry a fresh nonce.
 *
 * script-src drops 'unsafe-inline':
 *   - Next.js framework inline scripts receive the nonce automatically (Next
 *     reads it from the forwarded `content-security-policy` request header).
 *   - Root-layout bootstrap scripts are allowed by SHA-256 hash.
 *   - Bundled chunks load from 'self'.
 * An injected <script>, inline event handler (script-src-attr 'none') or
 * javascript: URL therefore cannot execute inside the admin console.
 *
 * Operator switch: MONTOLAB_ADMIN_CSP_MODE = enforce | report-only | off
 * (default: enforce in production, report-only in development).
 *
 * Edge-safe: Web Crypto only.
 */
import { readMontolabEnv } from "@/lib/env-compat";
import { getInlineBootstrapScriptHashes } from "@/lib/security/inline-bootstrap-scripts";

export type AdminCspMode = "enforce" | "report-only" | "off";

export const ADMIN_CSP_NONCE_HEADER = "x-montolab-csp-nonce";

export interface AdminCspOptions {
  nonce: string;
  scriptHashes: readonly string[];
  isDevelopment: boolean;
  strictFrameHeaders: boolean;
}

export function resolveAdminCspMode(): AdminCspMode {
  const configured = readMontolabEnv("ADMIN_CSP_MODE")?.trim().toLowerCase();
  if (configured === "enforce" || configured === "report-only" || configured === "off") {
    return configured;
  }
  return process.env.NODE_ENV === "production" ? "enforce" : "report-only";
}

/** Mirrors next.config.ts: production (not a local-HTTP override) or explicit opt-in. */
export function resolveStrictFrameHeaders(): boolean {
  const localHttpOverride =
    readMontolabEnv("ALLOW_LOCAL_DEV_DB") === "true" &&
    readMontolabEnv("STRICT_PRODUCTION") !== "true" &&
    !process.env.VERCEL;
  const isProd = process.env.NODE_ENV === "production" && !localHttpOverride;
  return isProd || process.env.ENABLE_STRICT_FRAME_HEADERS === "true";
}

/** 128-bit, base64-encoded, cryptographically random nonce. */
export function generateCspNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary);
}

const NONCE_PATTERN = /^[A-Za-z0-9+/]{16,}={0,2}$/;

export function buildAdminContentSecurityPolicy(options: AdminCspOptions): string {
  if (!NONCE_PATTERN.test(options.nonce)) {
    throw new Error("Invalid CSP nonce.");
  }
  const scriptSources = [
    "'self'",
    `'nonce-${options.nonce}'`,
    ...options.scriptHashes,
    // React Refresh / webpack HMR evaluate code in development only.
    ...(options.isDevelopment ? ["'unsafe-eval'"] : []),
  ];

  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    `script-src ${scriptSources.join(" ")}`,
    "script-src-attr 'none'",
    // React style={{…}} attributes and the theme token <style> tag need inline styles.
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob: https:",
    "media-src 'self' data: blob: https:",
    "connect-src 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    // Live-preview iframes load same-origin public pages only.
    "frame-src 'self'",
  ];

  if (options.strictFrameHeaders) {
    directives.push("frame-ancestors 'none'");
    directives.push("upgrade-insecure-requests");
  }

  return directives.join("; ");
}

export interface AdminCspHeaders {
  mode: Exclude<AdminCspMode, "off">;
  headerName: "Content-Security-Policy" | "Content-Security-Policy-Report-Only";
  policy: string;
  nonce: string;
}

/** Builds a fresh nonce + policy for one admin request, or null when disabled. */
export async function createAdminCspHeaders(): Promise<AdminCspHeaders | null> {
  const mode = resolveAdminCspMode();
  if (mode === "off") return null;
  const nonce = generateCspNonce();
  const policy = buildAdminContentSecurityPolicy({
    nonce,
    scriptHashes: await getInlineBootstrapScriptHashes(),
    isDevelopment: process.env.NODE_ENV !== "production",
    strictFrameHeaders: resolveStrictFrameHeaders(),
  });
  return {
    mode,
    headerName: mode === "enforce" ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only",
    policy,
    nonce,
  };
}
