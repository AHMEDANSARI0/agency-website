import React from "react";
import { getCachedPageBySlug } from "@/lib/cache/public-cache";
import { isPageDocumentLive } from "@/lib/pages/page-publication";
import {
  PageConversionBannerView,
  type PageConversionBannerProps,
} from "@/components/sections/PageConversionBannerView";

/**
 * Closing banner + the page's custom editorial blocks. Reads the live page's
 * "cta_banner" / "rich_text" sections when `pageSlug` is given, then renders
 * the shared synchronous PageConversionBannerView (Phase 36).
 */
export async function PageConversionBanner(props: PageConversionBannerProps) {
  const rawPageDoc = props.pageSlug ? await getCachedPageBySlug(props.pageSlug) : null;
  const pageDoc = isPageDocumentLive(rawPageDoc) ? rawPageDoc : null;
  return <PageConversionBannerView {...props} pageDoc={pageDoc} />;
}
