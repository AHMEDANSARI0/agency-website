import type { Metadata } from "next";
import type { SeoMetadataFields } from "@/types/content";
import type { BrandAssetConfig } from "@/types/brand";
import { resolveShareImage, shareImageMetadata } from "@/lib/og/share-image";
import { getCanonicalSiteUrl } from "@/features/seo/json-ld";
import { fitPageTitle } from "@/lib/seo/title";

/**
 * Phase 28: one metadata builder for service / blog / case-study detail pages.
 * Before this, those pages had no own Open Graph block (shares showed the site
 * default title/description) and the case-study page could emit an empty robots tag.
 */
export function buildEntryMetadata(input: {
  title: string;
  description: string;
  path: string;
  seo?: SeoMetadataFields | null;
  brand?: string;
  ogType?: "website" | "article";
  /** Phase 32: auto share card key, e.g. "blog/my-post". */
  shareKey?: string;
  brandAssets?: Pick<BrandAssetConfig, "ogImageUrl" | "shareCard" | "updatedAt"> | null;
}): Metadata {
  const baseUrl = getCanonicalSiteUrl();
  const seo = input.seo ?? {};
  const brand = input.brand?.trim() || "Montolab";
  const fitted = fitPageTitle(seo.seoTitle?.trim() || input.title, brand);
  const description = seo.seoDescription?.trim() || input.description;
  const rawCanonical = seo.canonicalUrl?.trim();
  const canonical = rawCanonical
    ? /^https?:\/\//i.test(rawCanonical)
      ? rawCanonical
      : `${baseUrl}${rawCanonical.startsWith("/") ? "" : "/"}${rawCanonical}`
    : `${baseUrl}${input.path}`;
  const ogTitle = seo.ogTitle?.trim() || fitted.display;
  const ogDescription = seo.ogDescription?.trim() || description;
  const share = shareImageMetadata(
    resolveShareImage({
      key: input.shareKey ?? "home",
      pageImage: seo.ogImageUrl,
      brand: input.brandAssets,
      baseUrl,
      versionSeed: `${ogTitle}|${ogDescription}`,
    }),
    ogTitle
  );
  const noIndex = Boolean(seo.noIndex);
  return {
    title: fitted.title,
    description,
    alternates: { canonical },
    openGraph: {
      title: ogTitle,
      description: ogDescription,
      url: canonical,
      type: input.ogType ?? "website",
      siteName: brand,
      locale: "en_US",
      images: share.openGraph,
    },
    twitter: { card: "summary_large_image", title: ogTitle, description: ogDescription, images: share.twitter },
    robots: { index: !noIndex, follow: !noIndex },
  };
}
