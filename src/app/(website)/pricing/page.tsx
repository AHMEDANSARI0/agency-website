import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import {
  getCachedPageBySlug,
  getCachedPublishedFaqs,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { InnerPageView } from "@/features/inner-pages/InnerPageView";
import { renderPricingPage } from "@/features/inner-pages/views/pricing";

export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("pricing");
}

export default async function PricingPage() {
  const [settings, faqs, pageDoc] = await Promise.all([
    getCachedSiteSettings(),
    getCachedPublishedFaqs(),
    getCachedPageBySlug("pricing"),
  ]);

  return (
    <InnerPageView
      path="/pricing"
      render={renderPricingPage}
      settings={settings}
      pageDoc={pageDoc}
      data={{ faqs }}
    />
  );
}
