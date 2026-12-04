import type { Metadata } from "next";
import {
  getCachedPageBySlug,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { getCanonicalSiteUrl } from "@/features/seo/json-ld";
import { buildHomeAbsoluteTitle } from "@/lib/seo/title";

/** Home page metadata (title/OG/robots) resolved from the CMS home page + site settings. */
export async function buildHomeMetadata(): Promise<Metadata> {
  const [homePage, settings] = await Promise.all([
    getCachedPageBySlug("home"),
    getCachedSiteSettings(),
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
  const ogImage =
    homePage?.seo?.ogImageUrl?.trim() || `${baseUrl}/opengraph-image`;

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
      images: [{ url: ogImage, width: 1200, height: 630, alt: ogTitle }],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description: ogDescription,
      images: [ogImage],
    },
    robots: homePage?.seo?.noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true },
  };
}
