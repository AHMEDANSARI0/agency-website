import type { Metadata } from "next";
import {
  getCachedPageBySlug,
  getCachedPublishedCaseStudies,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import { InnerPageView } from "@/features/inner-pages/InnerPageView";
import { renderCaseStudiesPage } from "@/features/inner-pages/views/case-studies";

export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("case-studies");
}

export default async function CaseStudiesPage() {
  const [items, settings, pageDoc] = await Promise.all([
    getCachedPublishedCaseStudies(),
    getCachedSiteSettings(),
    getCachedPageBySlug("case-studies"),
  ]);

  return (
    <InnerPageView
      path="/case-studies"
      render={renderCaseStudiesPage}
      settings={settings}
      pageDoc={pageDoc}
      data={{ caseStudies: items }}
    />
  );
}
