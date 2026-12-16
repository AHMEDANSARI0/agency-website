import { readMontolabEnv } from "./src/lib/env-compat";
import {
  buildPublicContentSecurityPolicy,
  buildReportingEndpointsHeader,
} from "./src/lib/security/public-csp";
import { readEdgeRedirectSnapshot } from "./src/lib/security/edge-redirect-snapshot";
import type { NextConfig } from "next";
import createBundleAnalyzer from "@next/bundle-analyzer";

const withBundleAnalyzer = createBundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const isLocalHttpDevOverride =
  readMontolabEnv("ALLOW_LOCAL_DEV_DB") === "true" &&
  readMontolabEnv("STRICT_PRODUCTION") !== "true" &&
  !process.env.VERCEL;
const isProd = process.env.NODE_ENV === "production" && !isLocalHttpDevOverride;
const strictFrameHeaders = isProd || process.env.ENABLE_STRICT_FRAME_HEADERS === "true";

function buildContentSecurityPolicy(admin = false): string {
  // Phase 9: the public policy lives in one module shared with tests and the
  // /api/csp-report sink. The static admin fallback below is unchanged; the
  // admin console itself gets a per-request nonce policy from middleware.
  if (!admin) {
    return buildPublicContentSecurityPolicy({
      allowUnsafeEval: !isProd,
      strictFrameHeaders,
      turnstile: Boolean(
        process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() && process.env.TURNSTILE_SECRET_KEY?.trim()
      ),
    });
  }

  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    ["script-src 'self' 'unsafe-inline'", ...(isProd ? [] : ["'unsafe-eval'"])].join(" "),
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob: https:",
    "connect-src 'self'",
  ];

  if (strictFrameHeaders) {
    directives.push("frame-ancestors 'none'");
    directives.push("upgrade-insecure-requests");
  }

  return directives.join("; ");
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Phase 10.1: a fresh data-cache namespace per build (see public-cache.ts).
  env: {
    MONTOLAB_CACHE_EPOCH: process.env.MONTOLAB_CACHE_EPOCH || String(Date.now()),
    // Phase 31: Admin redirects from the build snapshot, baked into the middleware so
    // redirect lookups need no per-request /api/redirects call or database query.
    MONTOLAB_EDGE_REDIRECTS: readEdgeRedirectSnapshot(),
  },
  // Phase 30: keep postgres.js out of the webpack bundle so the Cloudflare adapter
  // uses its workerd build (cloudflare:sockets). The inlined Node build (node:net /
  // node:tls) builds fine but cannot connect from a Worker. Node/Vercel unaffected.
  serverExternalPackages: ["postgres"],
  poweredByHeader: false,
  compress: true,
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 86400,
  },
  experimental: {
    optimizePackageImports: ["lucide-react"],
    serverActions: {
      allowedOrigins: ["localhost:3000", "*.e2b.app", "*.vercel.app"],
    },
  },
  // Phase 32: link-preview cards are drawn at deploy into public/og/*.png (static
  // files, no Worker CPU). A card missing there (page published after the deploy)
  // goes to /og-render, which redirects to the home card. afterFiles = checked
  // after public files but before the (website)/[...missing] catch-all.
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [
        { source: "/og/:path*", destination: "/og-render/:path*" },
        // Phase 43 (C3): IndexNow key file /<INDEXNOW_KEY>.txt (unknown names are a 404).
        { source: "/:key([A-Za-z0-9-]{8,128}).txt", destination: "/api/indexnow-key/:key" },
      ],
      fallback: [],
    };
  },
  async headers() {
    const baseHeaders = [
      { key: "X-DNS-Prefetch-Control", value: "on" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
      { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value:
          "camera=(), microphone=(), geolocation=(), browsing-topics=(), interest-cohort=()",
      },
      {
        key: "Content-Security-Policy",
        value: buildContentSecurityPolicy(),
      },
      { key: "Reporting-Endpoints", value: buildReportingEndpointsHeader() },
    ];

    if (strictFrameHeaders) {
      baseHeaders.push({ key: "X-Frame-Options", value: "SAMEORIGIN" });
      baseHeaders.push({
        key: "Strict-Transport-Security",
        value: "max-age=31536000",
      });
    }

    return [
      {
        source: "/(.*)",
        headers: baseHeaders,
      },
      {
        source: "/_next/static/:path*",
        headers: [
          ...baseHeaders,
          {
            key: "Cache-Control",
            value: isProd
              ? "public, max-age=31536000, immutable"
              : "no-store, no-cache, must-revalidate, max-age=0",
          },
        ],
      },
      {
        source: "/images/:path*",
        headers: [
          ...baseHeaders,
          {
            key: "Cache-Control",
            value: isProd
              ? "public, max-age=31536000, immutable"
              : "public, max-age=3600, stale-while-revalidate=86400",
          },
        ],
      },
      {
        // Self-hosted fonts use content-hashed filenames, so they are safe to cache forever.
        source: "/fonts/:path*",
        headers: [
          ...baseHeaders,
          {
            key: "Cache-Control",
            value: isProd
              ? "public, max-age=31536000, immutable"
              : "public, max-age=3600, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/uploads/:path*",
        headers: [
          ...baseHeaders,
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        source:
          "/:asset(icon.svg|logo.svg|logo-dark.svg|favicon.svg|favicon.ico|favicon-16x16.png|favicon-32x32.png|apple-touch-icon.png|og-image.png|site.webmanifest)",
        headers: [
          ...baseHeaders,
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        source: "/admin/:path*",
        headers: [
          ...baseHeaders,
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "no-store, max-age=0" },
          ...(strictFrameHeaders
            ? [
                {
                  key: "Content-Security-Policy",
                  value: buildContentSecurityPolicy(true),
                },
                { key: "X-Frame-Options", value: "DENY" },
              ]
            : []),
        ],
      },
      {
        source: "/api/:path*",
        headers: [
          ...baseHeaders,
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "no-store, max-age=0" },
        ],
      },
      {
        source: "/api/redirects",
        headers: [
          ...baseHeaders,
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          {
            key: "Cache-Control",
            value: "no-store, max-age=0",
          },
        ],
      },
    ];
  },
};

export default withBundleAnalyzer(nextConfig);
