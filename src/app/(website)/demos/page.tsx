import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import {
  getCachedPageBySlug,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import {
  buildBreadcrumbJsonLd,
  buildInteractiveDemosJsonLd,
} from "@/features/seo/json-ld";
import { InnerPageView } from "@/features/inner-pages/InnerPageView";
import { renderDemosPage } from "@/features/inner-pages/views/demos";

export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("demos");
}

export default async function DemosPage() {
  const [settings, pageDoc] = await Promise.all([
    getCachedSiteSettings(),
    getCachedPageBySlug("demos"),
  ]);
  const demosSchema = buildInteractiveDemosJsonLd(settings);
  const breadcrumbSchema = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Interactive Demos", path: "/demos" },
  ]);

  return (
    <InnerPageView
      render={renderDemosPage}
      settings={settings}
      pageDoc={pageDoc}
      before={<JsonLdScript data={[demosSchema, breadcrumbSchema]} />}
    />
  );
}
