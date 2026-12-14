import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import {
  getCachedPageBySlug,
  getCachedPublishedTeamMembers,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { InnerPageView } from "@/features/inner-pages/InnerPageView";
import { renderTeamPage } from "@/features/inner-pages/views/team";

export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("team");
}

export default async function TeamPage() {
  const [members, settings, pageDoc] = await Promise.all([
    getCachedPublishedTeamMembers(),
    getCachedSiteSettings(),
    getCachedPageBySlug("team"),
  ]);

  return (
    <InnerPageView
      render={renderTeamPage}
      settings={settings}
      pageDoc={pageDoc}
      data={{ teamMembers: members }}
    />
  );
}
