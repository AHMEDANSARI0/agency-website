import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import { getCachedPageBySlug, getCachedSiteSettings } from "@/lib/cache/public-cache";
import { InnerPageView } from "@/features/inner-pages/InnerPageView";
import { renderPrivacyPolicyPage } from "@/features/inner-pages/views/privacy-policy";

export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("privacy-policy");
}

export default async function PrivacyPolicyPage() {
  const [settings, pageDoc] = await Promise.all([
    getCachedSiteSettings(),
    getCachedPageBySlug("privacy-policy"),
  ]);

  return (
    <InnerPageView
      path="/privacy-policy"
      render={renderPrivacyPolicyPage}
      settings={settings}
      pageDoc={pageDoc}
    />
  );
}
