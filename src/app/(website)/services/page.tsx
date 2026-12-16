import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import {
  getCachedPageBySlug,
  getCachedPublishedServices,
  getCachedServicePillars,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { InnerPageView } from "@/features/inner-pages/InnerPageView";
import { renderServicesPage } from "@/features/inner-pages/views/services";

export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("services");
}

export default async function ServicesIndexPage() {
  const [services, pillars, settings, pageDoc] = await Promise.all([
    getCachedPublishedServices(),
    getCachedServicePillars(),
    getCachedSiteSettings(),
    getCachedPageBySlug("services"),
  ]);

  return (
    <InnerPageView
      path="/services"
      render={renderServicesPage}
      settings={settings}
      pageDoc={pageDoc}
      data={{ services, pillars }}
    />
  );
}
