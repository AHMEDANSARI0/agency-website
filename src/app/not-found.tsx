import React from "react";
import Link from "next/link";

/**
 * Root 404 fallback.
 *
 * Phase 24.1: public 404s render through the not-found boundaries inside the
 * (website) route group (see `components/sections/NotFoundContent.tsx`), with
 * the website navbar and footer. Next.js embeds the root not-found tree in the
 * RSC payload of every page, so this fallback stays deliberately small; it is
 * only reached for unknown /admin/* URLs and other framework-level 404s.
 */
export default function NotFoundPage() {
  return (
    <main
      id="main-content"
      className="flex min-h-screen flex-col items-center justify-center gap-5 bg-canvas px-6 text-center text-ink-body"
    >
      <p className="font-mono text-xs uppercase tracking-[0.16em] text-ink-muted">404</p>
      <h1 className="font-heading text-3xl font-semibold tracking-[-0.02em] text-ink-heading">
        Page not found
      </h1>
      <p className="max-w-md text-sm leading-relaxed">
        The link you followed may be outdated, renamed, or mistyped.
      </p>
      <Link
        href="/"
        className="rounded-full bg-[var(--mt-btn-primary-bg,var(--mt-color-primary))] px-5 py-2.5 text-sm font-semibold text-primary-foreground"
      >
        Back to Homepage
      </Link>
    </main>
  );
}
