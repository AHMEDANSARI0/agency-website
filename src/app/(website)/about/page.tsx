import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import {
  getCachedPageBySlug,
  getCachedPublishedTeamMembers,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { InnerPageView } from "@/features/inner-pages/InnerPageView";
import { renderAboutPage } from "@/features/inner-pages/views/about";

export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("about");
}

export default async function AboutPage() {
  const [settings, pageDoc, teamMembers] = await Promise.all([
    getCachedSiteSettings(),
    getCachedPageBySlug("about"),
    getCachedPublishedTeamMembers(),
  ]);

  return (
    <InnerPageView
      path="/about"
      render={renderAboutPage}
      settings={settings}
      pageDoc={pageDoc}
      data={{ teamMembers }}
    />
  );
}
