import React from "react";
import { getCachedPageBySlug, getCachedSiteSettings } from "@/lib/cache/public-cache";
import { CONTENT_BLOCK_TYPE, blockContactInfo } from "@/features/content-blocks/content-blocks";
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
  // Phase 41: contact cards need the public email / hours (only loaded when used).
  const needsContact = !props.blockContact && pageDoc?.sections.some((s) => s.type === CONTENT_BLOCK_TYPE && s.config?.block === "contact_card");
  const blockContact = needsContact ? blockContactInfo(await getCachedSiteSettings()) : props.blockContact;
  return <PageConversionBannerView {...props} blockContact={blockContact} pageDoc={pageDoc} />;
}
