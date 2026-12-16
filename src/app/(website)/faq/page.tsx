import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import {
  getCachedPageBySlug,
  getCachedPublishedFaqs,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { InnerPageView } from "@/features/inner-pages/InnerPageView";
import { renderFaqPage } from "@/features/inner-pages/views/faq";

export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("faq");
}

export default async function FaqPage() {
  const [faqs, settings, pageDoc] = await Promise.all([
    getCachedPublishedFaqs(),
    getCachedSiteSettings(),
    getCachedPageBySlug("faq"),
  ]);
  return (
    <InnerPageView
      path="/faq"
      render={renderFaqPage}
      settings={settings}
      pageDoc={pageDoc}
      data={{ faqs }}
    />
  );
}
