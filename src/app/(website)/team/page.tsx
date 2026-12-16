import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import {
  getCachedPageBySlug,
  getCachedPublishedTeamMembers,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { InnerPageView } from "@/features/inner-pages/InnerPageView";
import { renderTeamPage } from "@/features/inner-pages/views/team";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import { buildTeamPersonsJsonLd } from "@/features/seo/json-ld";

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
  // Phase 40 (A8): no published team member = no team page (404, out of the
  // sitemap, and every /team link is hidden by the layout).
  if (!Array.isArray(members) || members.length === 0) notFound();
  const persons = buildTeamPersonsJsonLd(members);

  return (
    <InnerPageView
      path="/team"
      render={renderTeamPage}
      settings={settings}
      pageDoc={pageDoc}
      data={{ teamMembers: members }}
      before={persons.length ? <JsonLdScript data={persons} /> : undefined}
    />
  );
}
