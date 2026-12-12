import type { Metadata } from "next";
import type { PageDocument, SiteSettings } from "@/types/content";
import type { BrandAssetConfig } from "@/types/brand";
import { resolveShareImage, shareImageMetadata } from "@/lib/og/share-image";
import { getCanonicalSiteUrl } from "@/features/seo/json-ld";
import { fitPageTitle } from "@/lib/seo/title";
import { customPagePath } from "@/features/pages/custom-pages";

/**
 * Search/social metadata for an owner-created page. The root layout adds
 * "| Montolab", so Google shows e.g. "Projects | Montolab".
 */
export function buildCustomPageMetadata(
  page: PageDocument,
  settings: SiteSettings,
  brandAssets?: Pick<BrandAssetConfig, "ogImageUrl" | "shareCard" | "updatedAt"> | null
): Metadata {
  const baseUrl = getCanonicalSiteUrl();
  const brand = settings.companyName || "Montolab";
  const seo = page.seo ?? { noIndex: false };
  const hero = page.sections.find((s) => s.type === "hero");
  const fitted = fitPageTitle(seo.seoTitle?.trim() || page.title, brand);
  const description =
    seo.seoDescription?.trim() || hero?.subtitle?.trim() || settings.tagline || "";
  const rawCanonical = seo.canonicalUrl?.trim();
  const canonical = rawCanonical
    ? /^https?:\/\//i.test(rawCanonical)
      ? rawCanonical
      : `${baseUrl}${rawCanonical.startsWith("/") ? "" : "/"}${rawCanonical}`
    : `${baseUrl}${customPagePath(page.slug)}`;
  const ogTitle = seo.ogTitle?.trim() || fitted.display;
  const ogDescription = seo.ogDescription?.trim() || description;
  const share = shareImageMetadata(
    resolveShareImage({
      key: `p/${page.slug}`,
      pageImage: seo.ogImageUrl,
      brand: brandAssets,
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
      type: "website",
      siteName: brand,
      locale: "en_US",
      images: share.openGraph,
    },
    twitter: { card: "summary_large_image", title: ogTitle, description: ogDescription, images: share.twitter },
    robots: { index: !noIndex, follow: !noIndex },
  };
}
