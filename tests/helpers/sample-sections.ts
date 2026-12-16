import type { PageSectionBlock } from "@/types/content";

/**
 * Phase 45: a fixed nine-section page used by the editor/layer-tree tests.
 * (It mirrors the removed Classic home default layout, so older assertions keep
 * their meaning without the app shipping that layout.)
 */
export const SAMPLE_NINE_SECTIONS: PageSectionBlock[] = [
  { id: "sec-hero", type: "hero", title: "Automate the work. Accelerate the business.", isVisible: true, order: 1, config: {} },
  { id: "sec-trust", type: "trust_strip", title: "Trusted tools, connected into one workflow", isVisible: true, order: 2, config: {} },
  { id: "sec-outcomes", type: "problems_outcomes", title: "Replace repetitive work with measurable outcomes", isVisible: true, order: 3, config: {} },
  { id: "sec-flagship", type: "flagship_systems", title: "Three Flagship Automation Services", isVisible: true, order: 4, config: {} },
  { id: "sec-demos-preview", type: "interactive_demos_preview", title: "Interactive Lead Scorer Preview", isVisible: true, order: 5, config: {} },
  { id: "sec-cases", type: "case_studies_highlight", title: "Workflow Blueprints & Founder Accountability", isVisible: true, order: 6, config: {} },
  { id: "sec-how", type: "how_it_works", title: "Four-Phase Delivery Process", isVisible: true, order: 7, config: {} },
  { id: "sec-faq", type: "faq_section", title: "Frequently Asked Questions", isVisible: true, order: 8, config: {} },
  { id: "sec-cta", type: "cta_banner", title: "Start with one bottleneck. Leave with a clear, written automation plan.", isVisible: true, order: 9, config: {} },
];
