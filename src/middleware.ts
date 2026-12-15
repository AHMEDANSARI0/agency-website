import { readMontolabEnv } from "@/lib/env-compat";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { lookupEdgeRedirect, normalizeRedirectPath } from "@/lib/security/edge-redirect-cache";
import { canonicalHostDestination, edgeCanonicalSiteUrl, platformHostAction } from "@/lib/security/canonical-host";
import { safeRedirectDestination } from "@/lib/security/redirect-safety";

import { SESSION_COOKIE_NAME } from "@/lib/auth/session-cookie";
import { ADMIN_CSP_NONCE_HEADER, createAdminCspHeaders } from "@/lib/security/admin-csp";
import { legacyAdminRedirectPath } from "@/lib/admin/legacy-routes";
import { DEV_ONLY_SIGNING_SECRET, isUsableSigningSecret } from "@/lib/security/secret-quality";
import { classifyBotRequest, isLegacyScriptPath } from "@/lib/security/bot-policy";
const PUBLIC_ADMIN_PREFIXES = ["/admin/login", "/admin/setup", "/admin/recover"];

const BUILTIN_ROUTE_ALIASES: Record<string, string> = {
  "/about-us": "/about",
  "/contact-us": "/contact",
  "/our-work": "/case-studies",
  // Redirect before React starts streaming so the response is an actual 308.
  "/work": "/case-studies",
  "/insights": "/blog",
  "/pricing-plans": "/pricing",
};

function getEdgeSigningSecret(): string | null {
  const envSecret =
    process.env.AUTH_SECRET?.trim() ||
    process.env.SESSION_SECRET?.trim() ||
    "";

  if (isUsableSigningSecret(envSecret)) {
    return envSecret;
  }

  // Phase 27: any production runtime (including MONTOLAB_ALLOW_LOCAL_DEV_DB=true on a VPS)
  // rejects sessions instead of trusting the public development key.
  if (
    readMontolabEnv("STRICT_PRODUCTION") === "true" ||
    process.env.NODE_ENV === "production"
  ) {
    return null;
  }

  return DEV_ONLY_SIGNING_SECRET;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToUtf8(encoded: string): string {
  const padded = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + "=".repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function constantTimeStringEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hasValidEdgeAdminSession(
  token: string | undefined
): Promise<boolean> {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [encodedPayload, providedSignature] = parts;
  if (!encodedPayload || !providedSignature) return false;

  const secret = getEdgeSigningSecret();
  if (!secret) return false;

  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sigBuf = await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(encodedPayload)
    );
    const expectedSignature = bytesToBase64Url(new Uint8Array(sigBuf));
    if (!constantTimeStringEqual(providedSignature, expectedSignature)) {
      return false;
    }

    const parsed = JSON.parse(base64UrlToUtf8(encodedPayload)) as {
      userId?: unknown;
      role?: unknown;
      expiresAt?: unknown;
    };
    if (
      typeof parsed.userId !== "string" ||
      !parsed.userId ||
      typeof parsed.role !== "string" ||
      typeof parsed.expiresAt !== "number" ||
      parsed.expiresAt <= Date.now()
    ) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

/** Tiny uncached response for blocked bots / probe paths: no page render, no DB work. */
function botBlockResponse(status: 403 | 404): NextResponse {
  return new NextResponse(status === 403 ? "Forbidden" : "Not Found", {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

function isProtectedAdminPath(pathname: string): boolean {
  if (pathname !== "/admin" && !pathname.startsWith("/admin/")) {
    return false;
  }
  return !PUBLIC_ADMIN_PREFIXES.some(
    (pub) => pathname === pub || pathname.startsWith(`${pub}/`)
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProduction = process.env.NODE_ENV === "production";
  // Phase 40 (A10): one 301 to the canonical origin. Netlify's primary domain
  // (`URL`) wins over its www/apex twin, so this can never loop against
  // Netlify's own domain redirect.
  const canonicalSiteUrl = edgeCanonicalSiteUrl(process.env.NEXT_PUBLIC_SITE_URL, process.env.URL);
  const canonical = canonicalHostDestination(
    request.nextUrl,
    canonicalSiteUrl,
    isProduction && readMontolabEnv("CANONICAL_REDIRECT") === "true",
    process.env.VERCEL_ENV,
    request.headers.get("host")
  );
  if (canonical) {
    const response = NextResponse.redirect(canonical, 301);
    response.headers.set("Cache-Control", "no-store, max-age=0");
    return response;
  }
  // Hosting-platform hostnames (montolab.netlify.app, deploy previews): the
  // primary Netlify subdomain 301s to the canonical site; previews are noindex.
  const platform = isProduction
    ? platformHostAction(request.nextUrl, canonicalSiteUrl, request.headers.get("host"), readMontolabEnv("CANONICAL_REDIRECT") !== "false")
    : null;
  if (platform?.kind === "redirect") {
    const response = NextResponse.redirect(platform.destination, 301);
    response.headers.set("Cache-Control", "no-store, max-age=0");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  }
  const platformNoindex = platform?.kind === "noindex";
  const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/");

  // Phase 27 bot policy: scanners and robots.txt-ignoring scrapers get a 403, exploit
  // probes (/wp-login.php, /.env, /.git/…) a 404, before any auth, DB or render work.
  // Search engines, social previews and AI search crawlers are never blocked here.
  const botDecision = classifyBotRequest(request.headers.get("user-agent"), pathname);
  if (botDecision.action === "block") return botBlockResponse(403);
  if (botDecision.action === "not-found") return botBlockResponse(404);

  if (isProtectedAdminPath(pathname)) {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const valid = await hasValidEdgeAdminSession(token);
    if (!valid) {
      const loginUrl = new URL("/admin/login", request.url);
      const redirectResponse = NextResponse.redirect(loginUrl, { status: 307 });
      redirectResponse.headers.set("Cache-Control", "no-store, max-age=0");
      redirectResponse.headers.set(
        "X-Robots-Tag",
        "noindex, nofollow, noarchive"
      );
      return redirectResponse;
    }
    // Phase 34: old Admin URLs → instant redirect (no layout render, no database reads).
    const legacyAdminDestination = legacyAdminRedirectPath(pathname, request.nextUrl.searchParams);
    if (legacyAdminDestination) {
      const legacyRedirect = NextResponse.redirect(new URL(legacyAdminDestination, request.url), 307);
      legacyRedirect.headers.set("Cache-Control", "no-store, max-age=0");
      return legacyRedirect;
    }
  }

  // Fast Edge redirect handling (moves redirect lookup completely out of RSC layout render)
  if (!isAdminRoute && pathname !== "/") {
    const normalizedPath = normalizeRedirectPath(pathname);
    const aliasDest = BUILTIN_ROUTE_ALIASES[normalizedPath];
    if (aliasDest) {
      return NextResponse.redirect(new URL(aliasDest, request.url), 308);
    }

    const customRule = Boolean(process.env.VITEST) || process.env.NODE_ENV === "test"
      ? null
      : await lookupEdgeRedirect(request.nextUrl.origin, pathname);
    const safeDestination = customRule ? safeRedirectDestination(customRule.destinationPath) : null;
    if (customRule && safeDestination) {
      const redirect = NextResponse.redirect(
        new URL(safeDestination, request.url),
        customRule.permanent ? 308 : 307
      );
      // Do not create new browser/CDN caches of editable redirect responses.
      redirect.headers.set("Cache-Control", "no-store, max-age=0");
      return redirect;
    }
  }

  // Old .php/.asp URLs: Admin redirects (above) win; anything left is a cheap 404.
  if (!isAdminRoute && isLegacyScriptPath(pathname)) return botBlockResponse(404);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-montolab-pathname", pathname);
  // Never trust client-supplied CSP/nonce request headers.
  requestHeaders.delete("content-security-policy");
  requestHeaders.delete("content-security-policy-report-only");
  requestHeaders.delete(ADMIN_CSP_NONCE_HEADER);

  // Phase 5: strict per-request nonce CSP for the (always dynamic) admin console.
  // Forwarding the policy as a request header lets Next.js stamp the nonce onto
  // its own inline framework scripts during rendering.
  const adminCsp = isAdminRoute ? await createAdminCspHeaders() : null;
  if (adminCsp) {
    requestHeaders.set(adminCsp.headerName.toLowerCase(), adminCsp.policy);
    requestHeaders.set(ADMIN_CSP_NONCE_HEADER, adminCsp.nonce);
  }

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  if (platformNoindex && !isAdminRoute) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  if (isAdminRoute) {
    response.headers.set("Cache-Control", "no-store, max-age=0");
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    if (adminCsp) {
      response.headers.set(adminCsp.headerName, adminCsp.policy);
    }
  }

  // One-time automatic browser HTTP cache purge in local `next dev` to evict any
  // previously `immutable`-cached `/_next/static/chunks/*` dev bundles on localhost.
  if (
    process.env.NODE_ENV === "development" &&
    request.cookies.get("of_dev_cache_v9")?.value !== "1"
  ) {
    response.headers.set("Clear-Site-Data", '"cache"');
    response.cookies.set("of_dev_cache_v9", "1", {
      path: "/",
      sameSite: "lax",
      httpOnly: true,
    });
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|uploads/|api/|.*\\.(?:ico|png|jpg|jpeg|gif|webp|svg|css|js|map|woff2?|ttf|txt|xml|webmanifest)$).*)",
  ],
};
