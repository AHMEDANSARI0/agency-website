import type { Metadata } from "next";
import {
  getCachedBrandAssets,
  getCachedPageBySlug,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { resolveShareImage, shareImageMetadata } from "@/lib/og/share-image";
import { getCanonicalSiteUrl } from "@/features/seo/json-ld";
import { buildHomeAbsoluteTitle } from "@/lib/seo/title";

/** Home page metadata (title/OG/robots) resolved from the CMS home page + site settings. */
export async function buildHomeMetadata(): Promise<Metadata> {
  const [homePage, settings, brandAssets] = await Promise.all([
    getCachedPageBySlug("home"),
    getCachedSiteSettings(),
    getCachedBrandAssets(),
  ]);
  const baseUrl = getCanonicalSiteUrl();
  const homeTitle = buildHomeAbsoluteTitle(
    homePage?.seo?.seoTitle,
    settings.companyName,
    settings.positioning
  );

  const homeDescription =
    homePage?.seo?.seoDescription ||
    "AI workflows that answer every lead, update your CRM, and support US, UK, and Canadian service teams with human approval gates.";
  const ogTitle = homePage?.seo?.ogTitle?.trim() || homeTitle;
  const ogDescription = homePage?.seo?.ogDescription?.trim() || homeDescription;
  const share = shareImageMetadata(
    resolveShareImage({
      key: "home",
      pageImage: homePage?.seo?.ogImageUrl,
      brand: brandAssets,
      baseUrl,
      versionSeed: `${settings.tagline}|${settings.positioning}|${ogDescription}`,
    }),
    ogTitle
  );

  return {
    title: {
      absolute: homeTitle,
    },
    description: homeDescription,
    alternates: {
      canonical: homePage?.seo?.canonicalUrl || baseUrl,
    },
    openGraph: {
      title: ogTitle,
      description: ogDescription,
      url: homePage?.seo?.canonicalUrl || baseUrl,
      type: "website",
      siteName: settings.companyName || "Montolab",
      locale: "en_US",
      images: share.openGraph,
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description: ogDescription,
      images: share.twitter,
    },
    robots: homePage?.seo?.noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true },
  };
}
