import React from "react";
import type { Metadata } from "next";
import {
  getCachedBrandAssets,
  getCachedPageBySlug,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import { buildOrganizationAndWebsiteJsonLd } from "@/features/seo/json-ld";
import { loadHomeCollections } from "@/features/home/home-content";
import { buildHomeMetadata } from "@/features/home/home-metadata";
import { NeuralHomePage, shouldRenderNeuralHome } from "@/features/home-neural/home-variant-request";
import { normalizeHomeSections } from "@/features/page-sections/home-section-order";
import { HomeSectionsView } from "@/features/page-sections/home-sections-view";

export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  return buildHomeMetadata();
}

/**
 * Classic home. Phase 36: the section markup lives in
 * features/page-sections/home-sections-view.tsx so the Puck page builder
 * canvas renders exactly what this route serves.
 */
export default async function HomePage() {
  const [settings, homePage, brand] = await Promise.all([
    getCachedSiteSettings(),
    getCachedPageBySlug("home"),
    getCachedBrandAssets(),
  ]);
  // Phase 44 (C7): Organization + WebSite only on the home page (not on every page).
  const orgJsonLd = <JsonLdScript data={buildOrganizationAndWebsiteJsonLd(settings, brand)} />;
  if (shouldRenderNeuralHome(settings)) {
    return (
      <>
        {orgJsonLd}
        <NeuralHomePage settings={settings} />
      </>
    );
  }

  const orderedSections = normalizeHomeSections(homePage?.sections);
  const allDefinedTypes = new Set(
    (homePage?.sections ?? []).map((s) => s.type)
  );
  const visibleTypes = new Set(orderedSections.map((s) => s.type));

  const collections = await loadHomeCollections({
    caseStudies: visibleTypes.has("case_studies_highlight"),
    blogPosts:
      visibleTypes.has("insights_preview") || visibleTypes.has("faq_section"),
    faqs: visibleTypes.has("faq_section"),
    testimonials:
      visibleTypes.has("testimonials") || visibleTypes.has("founder_intro"),
    team:
      visibleTypes.has("case_studies_highlight") ||
      visibleTypes.has("founder_intro") ||
      visibleTypes.has("testimonials") ||
      visibleTypes.has("team_preview") ||
      visibleTypes.has("how_it_works"),
  });

  return (
    <>
      {orgJsonLd}
      <HomeSectionsView
        settings={settings}
        collections={collections}
        orderedSections={orderedSections}
        allDefinedTypes={allDefinedTypes}
      />
    </>
  );
}
