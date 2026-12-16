import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import { getCachedPageBySlug, getCachedSiteSettings } from "@/lib/cache/public-cache";
import { InnerPageView } from "@/features/inner-pages/InnerPageView";
import { renderTermsOfServicePage } from "@/features/inner-pages/views/terms-of-service";

export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("terms-of-service");
}

export default async function TermsOfServicePage() {
  const [settings, pageDoc] = await Promise.all([
    getCachedSiteSettings(),
    getCachedPageBySlug("terms-of-service"),
  ]);

  return (
    <InnerPageView
      path="/terms-of-service"
      render={renderTermsOfServicePage}
      settings={settings}
      pageDoc={pageDoc}
    />
  );
}
