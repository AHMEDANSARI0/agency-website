"use client";

/**
 * Phase 38 — the classic home's interactive parts as on-demand chunks.
 *
 * The home route serves either the classic or the new (Neural) design. Client
 * components imported straight from a server component ship with the route for
 * every visitor, so the Neural home used to download the classic hero, sliders,
 * pricing and FAQ code (~25 KB gzip) it never shows. Through these wrappers the
 * code is fetched only when the classic home is actually rendered. They still
 * render on the server (`ssr` stays on): same HTML, and the chunks are
 * preloaded from that HTML, so the classic home does not get slower.
 *
 * Their CSS stays a static import of home-sections-view.tsx (same stylesheet
 * order as before).
 *
 * The admin page builder renders the same sections inside its canvas; it wraps
 * them in <ClassicIslandsProvider value={EAGER_CLASSIC_ISLANDS}> (see
 * the "-eager" module next to this file) so the editor shows each section instantly,
 * exactly like Phase 37, instead of waiting for a chunk.
 */
import React, { createContext, useContext, type ComponentType } from "react";
import dynamic from "next/dynamic";

export type ClassicIslandName =
  | "PinnedHero"
  | "MtEditorialProof"
  | "MtServicesShowcase"
  | "MtWorkShowcase"
  | "LazyBeforeAfterWorkflowCompare"
  | "LazyHomeAutomationLabPreview"
  | "LazyIntegrationEcosystemVisualizer"
  | "LazyMtFaqAccordion"
  | "LazyMtPricingSection"
  | "LazyMtProcessSection";

export type ClassicIslandOverrides = Partial<Record<ClassicIslandName, unknown>>;

const ClassicIslandsContext = createContext<ClassicIslandOverrides | null>(null);

export const ClassicIslandsProvider = ClassicIslandsContext.Provider;

function withOverride<P extends object>(name: ClassicIslandName, Lazy: ComponentType<P>): ComponentType<P> {
  function ClassicIsland(props: P) {
    const overrides = useContext(ClassicIslandsContext);
    const Component = (overrides?.[name] as ComponentType<P> | undefined) ?? Lazy;
    return <Component {...props} />;
  }
  ClassicIsland.displayName = `ClassicIsland(${name})`;
  return ClassicIsland;
}

const DynPinnedHero = dynamic(() =>
  import("@/components/sections/PinnedHero").then((m) => m.PinnedHero)
);

const DynMtEditorialProof = dynamic(() =>
  import("@/components/sections/mt/MtEditorialProof").then((m) => m.MtEditorialProof)
);

const DynMtServicesShowcase = dynamic(() =>
  import("@/components/sections/mt/MtServicesShowcase").then((m) => m.MtServicesShowcase)
);

const DynMtWorkShowcase = dynamic(() =>
  import("@/components/sections/mt/MtWorkShowcase").then((m) => m.MtWorkShowcase)
);

const DynLazyBeforeAfterWorkflowCompare = dynamic(() =>
  import("@/components/sections/LazyClientIslands").then((m) => m.LazyBeforeAfterWorkflowCompare)
);

const DynLazyHomeAutomationLabPreview = dynamic(() =>
  import("@/components/sections/LazyClientIslands").then((m) => m.LazyHomeAutomationLabPreview)
);

const DynLazyIntegrationEcosystemVisualizer = dynamic(() =>
  import("@/components/sections/LazyClientIslands").then((m) => m.LazyIntegrationEcosystemVisualizer)
);

const DynLazyMtFaqAccordion = dynamic(() =>
  import("@/components/sections/LazyClientIslands").then((m) => m.LazyMtFaqAccordion)
);

const DynLazyMtPricingSection = dynamic(() =>
  import("@/components/sections/LazyClientIslands").then((m) => m.LazyMtPricingSection)
);

const DynLazyMtProcessSection = dynamic(() =>
  import("@/components/sections/LazyClientIslands").then((m) => m.LazyMtProcessSection)
);

export const PinnedHero = withOverride("PinnedHero", DynPinnedHero);
export const MtEditorialProof = withOverride("MtEditorialProof", DynMtEditorialProof);
export const MtServicesShowcase = withOverride("MtServicesShowcase", DynMtServicesShowcase);
export const MtWorkShowcase = withOverride("MtWorkShowcase", DynMtWorkShowcase);
export const LazyBeforeAfterWorkflowCompare = withOverride("LazyBeforeAfterWorkflowCompare", DynLazyBeforeAfterWorkflowCompare);
export const LazyHomeAutomationLabPreview = withOverride("LazyHomeAutomationLabPreview", DynLazyHomeAutomationLabPreview);
export const LazyIntegrationEcosystemVisualizer = withOverride("LazyIntegrationEcosystemVisualizer", DynLazyIntegrationEcosystemVisualizer);
export const LazyMtFaqAccordion = withOverride("LazyMtFaqAccordion", DynLazyMtFaqAccordion);
export const LazyMtPricingSection = withOverride("LazyMtPricingSection", DynLazyMtPricingSection);
export const LazyMtProcessSection = withOverride("LazyMtProcessSection", DynLazyMtProcessSection);
