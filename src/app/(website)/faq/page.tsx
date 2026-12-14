import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import {
  getCachedPageBySlug,
  getCachedPublishedFaqs,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import {
  buildBreadcrumbJsonLd,
  buildFaqPageJsonLd,
} from "@/features/seo/json-ld";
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
  const structuredData = [
    ...(faqs.length > 0 ? [buildFaqPageJsonLd(faqs)] : []),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "FAQ", path: "/faq" },
    ]),
  ];

  return (
    <InnerPageView
      render={renderFaqPage}
      settings={settings}
      pageDoc={pageDoc}
      data={{ faqs }}
      before={<JsonLdScript data={structuredData} />}
    />
  );
}
