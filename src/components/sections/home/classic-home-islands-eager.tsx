"use client";

/**
 * Phase 38 — direct (non-lazy) versions of the classic home islands, for the
 * admin page builder canvas only. The public website never imports this file,
 * so it adds nothing to the visitor's JavaScript.
 */
import { PinnedHero } from "@/components/sections/PinnedHero";
import { MtEditorialProof } from "@/components/sections/mt/MtEditorialProof";
import { MtServicesShowcase } from "@/components/sections/mt/MtServicesShowcase";
import { MtWorkShowcase } from "@/components/sections/mt/MtWorkShowcase";
import {
  LazyBeforeAfterWorkflowCompare,
  LazyHomeAutomationLabPreview,
  LazyIntegrationEcosystemVisualizer,
  LazyMtFaqAccordion,
  LazyMtPricingSection,
  LazyMtProcessSection,
} from "@/components/sections/LazyClientIslands";
import type { ClassicIslandOverrides } from "@/components/sections/home/classic-home-islands";

export const EAGER_CLASSIC_ISLANDS: ClassicIslandOverrides = {
  PinnedHero,
  MtEditorialProof,
  MtServicesShowcase,
  MtWorkShowcase,
  LazyBeforeAfterWorkflowCompare,
  LazyHomeAutomationLabPreview,
  LazyIntegrationEcosystemVisualizer,
  LazyMtFaqAccordion,
  LazyMtPricingSection,
  LazyMtProcessSection,
};
