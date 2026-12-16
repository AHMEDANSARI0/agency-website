import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import {
  getCachedPageBySlug,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { InnerPageView } from "@/features/inner-pages/InnerPageView";
import { renderHowItWorksPage } from "@/features/inner-pages/views/how-it-works";

export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("how-it-works");
}

export default async function HowItWorksPage() {
  const [settings, pageDoc] = await Promise.all([
    getCachedSiteSettings(),
    getCachedPageBySlug("how-it-works"),
  ]);

  return (
    <InnerPageView
      path="/how-it-works"
      render={renderHowItWorksPage}
      settings={settings}
      pageDoc={pageDoc}
    />
  );
}
