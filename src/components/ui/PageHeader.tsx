import React from "react";
import { getCachedPageBySlug } from "@/lib/cache/public-cache";
import { isPageDocumentLive } from "@/lib/pages/page-publication";
import {
  PageHeaderView,
  type InnerHeaderVariant,
  type PageHeaderProps,
} from "@/components/ui/PageHeaderView";

export type { InnerHeaderVariant };

/**
 * Inner-page header. Reads the live page's "hero" section (title, badge,
 * buttons, hideHeaderButtons, banner image…) unless a block is passed in, then
 * renders the shared synchronous PageHeaderView (Phase 36).
 */
export async function PageHeader(props: PageHeaderProps) {
  const { pageSlug, block } = props;
  const rawPageDoc = pageSlug && !block ? await getCachedPageBySlug(pageSlug) : null;
  const pageDoc = isPageDocumentLive(rawPageDoc) ? rawPageDoc : null;
  const headerBlock = block ?? pageDoc?.sections.find((s) => s.type === "hero") ?? null;
  // Hidden by the owner: render nothing (the view does the same check).
  if (headerBlock && !headerBlock.isVisible) return null;
  return <PageHeaderView {...props} headerBlock={headerBlock} />;
}

/**
 * Phase 22.1 — when the owner hides a page header in the Theme editor the page
 * would lose its only <h1> (SEO + screen readers). This renders a visually
 * hidden <h1> in that case only; otherwise it renders nothing.
 */
export async function PageHeaderFallbackTitle({ pageSlug }: { pageSlug: string }) {
  const rawPageDoc = await getCachedPageBySlug(pageSlug);
  const pageDoc = isPageDocumentLive(rawPageDoc) ? rawPageDoc : null;
  const hero = pageDoc?.sections.find((s) => s.type === "hero");
  if (!pageDoc || !hero || hero.isVisible) return null;
  const text = hero.title?.trim() || pageDoc.title?.trim();
  if (!text) return null;
  return (
    <h1 className="sr-only" data-page-header-hidden="">
      {text}
    </h1>
  );
}
