import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import {
  getCachedPageBySlug,
  getCachedPublishedServices,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { InnerPageView } from "@/features/inner-pages/InnerPageView";
import { renderSolutionsPage } from "@/features/inner-pages/views/solutions";

export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("solutions");
}

export default async function SolutionsPage() {
  const [settings, pageDoc, services] = await Promise.all([
    getCachedSiteSettings(),
    getCachedPageBySlug("solutions"),
    getCachedPublishedServices(),
  ]);

  return (
    <InnerPageView
      path="/solutions"
      render={renderSolutionsPage}
      settings={settings}
      pageDoc={pageDoc}
      data={{ services }}
    />
  );
}
