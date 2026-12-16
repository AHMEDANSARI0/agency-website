import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import { getCachedPageBySlug, getCachedSiteSettings } from "@/lib/cache/public-cache";
import { InnerPageView } from "@/features/inner-pages/InnerPageView";
import { renderCookiePolicyPage } from "@/features/inner-pages/views/cookie-policy";

export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("cookie-policy");
}

export default async function CookiePolicyPage() {
  const [settings, pageDoc] = await Promise.all([
    getCachedSiteSettings(),
    getCachedPageBySlug("cookie-policy"),
  ]);

  return (
    <InnerPageView
      path="/cookie-policy"
      render={renderCookiePolicyPage}
      settings={settings}
      pageDoc={pageDoc}
    />
  );
}
