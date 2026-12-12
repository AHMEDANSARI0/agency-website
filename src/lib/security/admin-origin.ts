import { NextResponse } from "next/server";
import { readMontolabEnv } from "@/lib/env-compat";
import { isAllowedProductionWriteHost, platformWriteHosts } from "@/lib/security/write-host";

export type AdminOriginRejection =
  | "cross_site"
  | "bad_host"
  | "missing_origin"
  | "bad_origin"
  | "origin_host_mismatch"
  | "insecure_origin"
  | "host_not_allowed";

export type AdminOriginCheck = { ok: true } | { ok: false; reason: AdminOriginRejection; host: string | null };

function isLoopbackHost(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase();
  return (
    clean === "localhost" ||
    clean === "127.0.0.1" ||
    clean === "[::1]" ||
    clean === "::1"
  );
}

function isLocalLoopbackModeAllowed(): boolean {
  if (readMontolabEnv("STRICT_PRODUCTION") === "true") return false;
  if (process.env.NODE_ENV !== "production") return true;
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) return false;
  if (process.env.NETLIFY || process.env.SITE_ID) return false; // Netlify (build + functions)
  if (readMontolabEnv("ALLOW_LOCAL_DEV_DB") === "false") return false;
  if (readMontolabEnv("ALLOW_LOCAL_DEV_DB") === "true") return true;
  return !readMontolabEnv("ALLOWED_WRITE_HOSTS")?.trim();
}

const OK: AdminOriginCheck = { ok: true };

/** Strict Origin gate for browser-facing admin writes. Never trusts X-Forwarded-Host. */
export function checkAdminWriteOrigin(request: Request): AdminOriginCheck {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return OK;
  const requestUrl = new URL(request.url);
  const hostHeader = request.headers.get("host")?.trim() || null;
  // Netlify's Next.js adapter can hand the server a request without a Host header; the
  // request URL then carries the public address Netlify routed to this site.
  let rawHost = hostHeader || requestUrl.host;
  const reject = (reason: AdminOriginRejection): AdminOriginCheck => ({
    ok: false,
    reason,
    host: rawHost ? rawHost.slice(0, 255) : null,
  });

  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site") return reject("cross_site");

  if (!rawHost || /[\s,\\/@?#]/.test(rawHost)) return reject("bad_host");

  const originHeader = request.headers.get("origin")?.trim();
  if (!originHeader || originHeader.toLowerCase() === "null") {
    // Allow same-origin local loopback writes when privacy shields/Firefox/proxies omit Origin
    if (secFetchSite === "same-origin" && isLocalLoopbackModeAllowed()) {
      try {
        const parsedHost = new URL(`http://${rawHost}`);
        if (isLoopbackHost(parsedHost.hostname)) return OK;
      } catch {
        return reject("bad_host");
      }
    }
    return reject("missing_origin");
  }

  try {
    const origin = new URL(originHeader);
    if (
      (origin.protocol !== "https:" && origin.protocol !== "http:") ||
      origin.username ||
      origin.password ||
      origin.pathname !== "/" ||
      origin.search ||
      origin.hash
    ) {
      return reject("bad_origin");
    }

    const configuredHosts = readMontolabEnv("ALLOWED_WRITE_HOSTS");
    if (
      !hostHeader &&
      process.env.NODE_ENV === "production" &&
      secFetchSite === "same-origin" &&
      origin.protocol === "https:" &&
      isAllowedProductionWriteHost(origin.host, configuredHosts, platformWriteHosts())
    ) {
      // No Host header reached the app (serverless adapter). The browser itself states
      // that the page and this request share one origin (Sec-Fetch-Site cannot be set by
      // page script), and that origin is one this deployment trusts.
      rawHost = origin.host;
    }

    const hostUrl = new URL(`${origin.protocol}//${rawHost}`);
    if (
      hostUrl.username ||
      hostUrl.password ||
      hostUrl.pathname !== "/" ||
      hostUrl.search ||
      hostUrl.hash
    ) {
      return reject("bad_host");
    }

    const bothLoopbackSamePort =
      isLocalLoopbackModeAllowed() &&
      origin.protocol === "http:" &&
      isLoopbackHost(origin.hostname) &&
      isLoopbackHost(hostUrl.hostname) &&
      (origin.port || "80") === (hostUrl.port || "80");

    if (origin.host !== hostUrl.host && !bothLoopbackSamePort) {
      return reject("origin_host_mismatch");
    }

    if (process.env.NODE_ENV === "production") {
      const localDev =
        isLocalLoopbackModeAllowed() && isLoopbackHost(origin.hostname);
      if (origin.protocol !== "https:" && !localDev) return reject("insecure_origin");
      // Local HTTP override is for isolated development only, never a public deployment.
      if (
        !localDev &&
        !isAllowedProductionWriteHost(hostUrl.host, configuredHosts, platformWriteHosts())
      ) {
        return reject("host_not_allowed");
      }
    } else if (
      !bothLoopbackSamePort &&
      requestUrl.host === hostUrl.host &&
      requestUrl.protocol !== origin.protocol
    ) {
      return reject("insecure_origin");
    }
    return OK;
  } catch {
    return reject("bad_origin");
  }
}

export function verifyAdminWriteOrigin(request: Request): boolean {
  return checkAdminWriteOrigin(request).ok;
}

/**
 * 403 for a rejected admin write. A real cross-site request gets the generic text;
 * a same-site request on a domain that is missing from MONTOLAB_ALLOWED_WRITE_HOSTS
 * gets an actionable message (the host is the one the browser itself sent, and the
 * configured list is never echoed). Details also go to the server log.
 */
export function adminOriginRejectedResponse(
  request: Request,
  headers?: Record<string, string>
): NextResponse {
  const check = checkAdminWriteOrigin(request);
  const reason = check.ok ? "bad_origin" : check.reason;
  const host = check.ok ? null : check.host;
  const safeHost = host && /^[a-z0-9.:[\]-]{1,255}$/i.test(host) ? host.toLowerCase() : null;
  console.warn(
    `[admin-origin] write rejected: reason=${reason} host=${safeHost ?? "-"} origin=${
      (request.headers.get("origin") || "-").slice(0, 255)
    } sec-fetch-site=${request.headers.get("sec-fetch-site") || "-"}`
  );
  const error =
    reason === "host_not_allowed" && safeHost
      ? `Cross-origin request rejected: this address (${safeHost}) is not in MONTOLAB_ALLOWED_WRITE_HOSTS (or that list has an invalid entry). Add it in your hosting environment variables (runtime/Functions scope) and redeploy.`
      : `Cross-origin request rejected (${`ORIGIN_${reason.toUpperCase()}`}).`;
  return NextResponse.json({ error, code: `ORIGIN_${reason.toUpperCase()}` }, { status: 403, headers });
}
