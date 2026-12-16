import React from "react";
import type { Metadata } from "next";
import { getCachedBrandAssets, getCachedSiteSettings } from "@/lib/cache/public-cache";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import { buildOrganizationAndWebsiteJsonLd } from "@/features/seo/json-ld";
import { buildHomeMetadata } from "@/features/home/home-metadata";
import { NeuralHomePage } from "@/features/home-neural/NeuralHomePage";

export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  return buildHomeMetadata();
}

/**
 * The home page. Phase 45: the site has ONE home design (the block-based
 * design edited in Theme editor → Home). The old "Classic" home and the
 * design switcher were removed. Title / SEO still come from the "home" page
 * record in Admin → Pages.
 */
export default async function HomePage() {
  const [settings, brand] = await Promise.all([getCachedSiteSettings(), getCachedBrandAssets()]);
  return (
    <>
      {/* Phase 44 (C7): Organization + WebSite only on the home page. */}
      <JsonLdScript data={buildOrganizationAndWebsiteJsonLd(settings, brand)} />
      <NeuralHomePage settings={settings} />
    </>
  );
}
