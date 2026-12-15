import React from "react";
import type { PageDocument, SiteSettings } from "@/types/content";
import { isPageDocumentLive } from "@/lib/pages/page-publication";
import { PageHeaderView } from "@/components/ui/PageHeaderView";
import { PageConversionBannerView } from "@/components/sections/PageConversionBannerView";
import type { InnerPageData, InnerPageRenderer } from "@/features/inner-pages/inner-page-types";
import { blockContactInfo } from "@/features/content-blocks/content-blocks";

/**
 * Phase 22.1 — when the owner hides a page header the page would lose its only
 * <h1> (SEO + screen readers); keep a visually hidden one in that case only.
 */
export function HiddenHeaderTitle({ pageDoc }: { pageDoc: PageDocument | null }) {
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

interface InnerPageViewProps {
  render: InnerPageRenderer;
  settings: SiteSettings;
  /** The stored page document (drafts / unpublished pages are ignored here). */
  pageDoc: PageDocument | null | undefined;
  data?: InnerPageData;
  /** Rendered first inside the page wrapper (structured data). */
  before?: React.ReactNode;
}

/**
 * Phase 37 — a built-in inner page on the public site: header, the page's own
 * content, the owner's text blocks and the closing banner. The page builder
 * renders the very same parts, so what the owner edits is what visitors see.
 */
export function InnerPageView({ render, settings, pageDoc: rawPageDoc, data = {}, before }: InnerPageViewProps) {
  const pageDoc = isPageDocumentLive(rawPageDoc) ? rawPageDoc : null;
  const parts = render({ settings, pageDoc, data });
  const headerBlock = pageDoc?.sections.find((s) => s.type === "hero") ?? null;
  return (
    <div className={parts.className}>
      {before}
      <HiddenHeaderTitle pageDoc={pageDoc} />
      <PageHeaderView {...parts.header} headerBlock={headerBlock} />
      {parts.body}
      <PageConversionBannerView {...parts.banner} blockContact={blockContactInfo(settings)} pageDoc={pageDoc} />
    </div>
  );
}
