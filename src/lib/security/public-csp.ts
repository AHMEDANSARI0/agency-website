/**
 * Content-Security-Policy for the public website (Phase 9).
 *
 * Public pages are statically generated / ISR-cached, so a per-request nonce
 * (the admin console's Phase 5 model) would force every page to render
 * dynamically. Instead this policy hardens everything that does NOT require a
 * nonce, while inline <script> keeps 'unsafe-inline' for Next.js flight data:
 *
 *   - script-src-attr 'none'   inline event handlers (onclick="…") never run
 *   - object-src 'none', base-uri 'self', form-action 'self'
 *   - explicit media/worker/manifest/frame sources (no silent default-src gaps:
 *     a CMS hero video on a CDN used to be blocked by the default-src fallback)
 *   - connect-src only to self + Google Analytics 4 endpoints (Google's
 *     documented GA4 CSP list); no unused third-party hosts
 *   - violation reports to /api/csp-report (report-to + report-uri fallback)
 *
 * IMPORTANT: no hashes or nonces may be added to script-src here — CSP Level 2+
 * browsers ignore 'unsafe-inline' as soon as a hash/nonce is present, which
 * would block Next.js' inline flight scripts on every cached page.
 *
 * Imported by next.config.ts, so this file must only use relative imports.
 */

export const CSP_REPORT_PATH = "/api/csp-report";
export const CSP_REPORT_GROUP = "csp-endpoint";

export const GA4_SCRIPT_SOURCES = ["https://www.googletagmanager.com"] as const;
export const GA4_CONNECT_SOURCES = [
  "https://www.google-analytics.com",
  "https://*.google-analytics.com",
  "https://*.analytics.google.com",
  "https://*.googletagmanager.com",
] as const;

/** Cloudflare Turnstile (only when both Turnstile keys are configured). */
export const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com" as const;

export interface PublicCspOptions {
  /** Adds https://challenges.cloudflare.com to script-src, frame-src and connect-src. */
  turnstile?: boolean;
  /** React Refresh / webpack HMR need eval outside production builds. */
  allowUnsafeEval: boolean;
  /** Adds frame-ancestors + upgrade-insecure-requests (HTTPS deployments). */
  strictFrameHeaders: boolean;
  /** Attach report-uri / report-to directives (default true). */
  reporting?: boolean;
}

export function buildPublicContentSecurityPolicy(options: PublicCspOptions): string {
  const scriptSources = [
    "'self'",
    "'unsafe-inline'",
    ...(options.allowUnsafeEval ? ["'unsafe-eval'"] : []),
    ...GA4_SCRIPT_SOURCES,
    ...(options.turnstile ? [TURNSTILE_ORIGIN] : []),
  ];
  const turnstileSource = options.turnstile ? ` ${TURNSTILE_ORIGIN}` : "";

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
    `connect-src 'self' ${GA4_CONNECT_SOURCES.join(" ")}${turnstileSource}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    `frame-src 'self'${turnstileSource}`,
  ];

  if (options.strictFrameHeaders) {
    directives.push("frame-ancestors 'self'");
    directives.push("upgrade-insecure-requests");
  }

  if (options.reporting !== false) {
    directives.push(`report-uri ${CSP_REPORT_PATH}`);
    directives.push(`report-to ${CSP_REPORT_GROUP}`);
  }

  return directives.join("; ");
}

/** Value for the `Reporting-Endpoints` response header (Reporting API v1). */
export function buildReportingEndpointsHeader(): string {
  return `${CSP_REPORT_GROUP}="${CSP_REPORT_PATH}"`;
}

// ---------------------------------------------------------------------------
// Violation report parsing (shared by the /api/csp-report route and tests)
// ---------------------------------------------------------------------------

export interface CspViolationSummary {
  documentPath: string;
  directive: string;
  blocked: string;
  source: string;
  disposition: "enforce" | "report";
}

const MAX_REPORTS_PER_PAYLOAD = 10;
const MAX_FIELD_LENGTH = 200;
const EXTENSION_SCHEME = /^(?:chrome|moz|safari|safari-web|ms-browser)-extension:/i;

function clean(value: unknown): string {
  if (typeof value !== "string" && typeof value !== "number") return "";
  return String(value).replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, MAX_FIELD_LENGTH);
}

/** Drops query strings and fragments (they can carry personal data) and the origin. */
function stripUrl(value: unknown, keepOrigin: boolean): string {
  const text = clean(value);
  if (!text) return "";
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) return text.split(/[?#]/)[0] ?? "";
  try {
    const url = new URL(text);
    return keepOrigin ? `${url.origin}${url.pathname}` : url.pathname;
  } catch {
    return text.split(/[?#]/)[0] ?? "";
  }
}

function toSummary(raw: Record<string, unknown>, legacy: boolean): CspViolationSummary | null {
  const get = (modern: string, old: string) => (legacy ? raw[old] : raw[modern]);
  const blockedRaw = clean(get("blockedURL", "blocked-uri"));
  const sourceRaw = clean(get("sourceFile", "source-file"));
  if (EXTENSION_SCHEME.test(blockedRaw) || EXTENSION_SCHEME.test(sourceRaw)) return null;
  const directive = clean(get("effectiveDirective", "effective-directive")) || clean(get("violatedDirective", "violated-directive")).split(" ")[0] || "";
  if (!directive) return null;
  const line = clean(get("lineNumber", "line-number"));
  return {
    documentPath: stripUrl(get("documentURL", "document-uri"), false) || "/",
    directive,
    blocked: stripUrl(blockedRaw, true) || "inline",
    source: sourceRaw ? `${stripUrl(sourceRaw, true)}${line ? `:${line}` : ""}` : "",
    disposition: clean(get("disposition", "disposition")) === "report" ? "report" : "enforce",
  };
}

/**
 * Accepts both the legacy `report-uri` body ({"csp-report": {...}}) and the
 * Reporting API body ([{type: "csp-violation", body: {...}}]). Returns at most
 * 10 sanitized summaries; browser-extension noise is discarded.
 */
export function parseCspReportPayload(payload: unknown): CspViolationSummary[] {
  const out: CspViolationSummary[] = [];
  const push = (summary: CspViolationSummary | null) => {
    if (summary && out.length < MAX_REPORTS_PER_PAYLOAD) out.push(summary);
  };

  if (Array.isArray(payload)) {
    for (const item of payload.slice(0, MAX_REPORTS_PER_PAYLOAD)) {
      if (!item || typeof item !== "object") continue;
      const report = item as Record<string, unknown>;
      if (report.type !== "csp-violation" || !report.body || typeof report.body !== "object") continue;
      push(toSummary(report.body as Record<string, unknown>, false));
    }
    return out;
  }

  if (payload && typeof payload === "object") {
    const legacy = (payload as Record<string, unknown>)["csp-report"];
    if (legacy && typeof legacy === "object") push(toSummary(legacy as Record<string, unknown>, true));
  }
  return out;
}
