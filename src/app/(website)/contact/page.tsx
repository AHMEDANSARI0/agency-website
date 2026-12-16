import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import { getCachedPageBySlug, getCachedSiteSettings } from "@/lib/cache/public-cache";
import { InnerPageView } from "@/features/inner-pages/InnerPageView";
import { renderContactPage } from "@/features/inner-pages/views/contact";

export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("contact");
}

export default async function ContactPage() {
  const [settings, pageDoc] = await Promise.all([
    getCachedSiteSettings(),
    getCachedPageBySlug("contact"),
  ]);

  return (
    <InnerPageView
      path="/contact"
      render={renderContactPage}
      settings={settings}
      pageDoc={pageDoc}
    />
  );
}
