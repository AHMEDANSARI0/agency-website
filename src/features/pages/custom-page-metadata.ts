import type { Metadata } from "next";
import type { PageDocument, SiteSettings } from "@/types/content";
import { getCanonicalSiteUrl } from "@/features/seo/json-ld";
import { stripTrailingBrand } from "@/lib/seo/title";
import { customPagePath } from "@/features/pages/custom-pages";

/**
 * Search/social metadata for an owner-created page. The root layout adds
 * "| Montolab", so Google shows e.g. "Projects | Montolab".
 */
export function buildCustomPageMetadata(page: PageDocument, settings: SiteSettings): Metadata {
  const baseUrl = getCanonicalSiteUrl();
  const brand = settings.companyName || "Montolab";
  const seo = page.seo ?? { noIndex: false };
  const hero = page.sections.find((s) => s.type === "hero");
  const title = stripTrailingBrand(seo.seoTitle?.trim() || page.title, brand);
  const description =
    seo.seoDescription?.trim() || hero?.subtitle?.trim() || settings.tagline || "";
  const rawCanonical = seo.canonicalUrl?.trim();
  const canonical = rawCanonical
    ? /^https?:\/\//i.test(rawCanonical)
      ? rawCanonical
      : `${baseUrl}${rawCanonical.startsWith("/") ? "" : "/"}${rawCanonical}`
    : `${baseUrl}${customPagePath(page.slug)}`;
  const ogTitle = seo.ogTitle?.trim() || `${title} | ${brand}`;
  const ogDescription = seo.ogDescription?.trim() || description;
  const ogImage = seo.ogImageUrl?.trim() || `${baseUrl}/opengraph-image`;
  const noIndex = Boolean(seo.noIndex);
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title: ogTitle,
      description: ogDescription,
      url: canonical,
      type: "website",
      siteName: brand,
      images: [{ url: ogImage, width: 1200, height: 630, alt: ogTitle }],
    },
    twitter: { card: "summary_large_image", title: ogTitle, description: ogDescription, images: [ogImage] },
    robots: { index: !noIndex, follow: !noIndex },
  };
}
