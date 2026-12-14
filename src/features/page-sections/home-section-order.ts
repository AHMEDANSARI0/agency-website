import type { PageSectionBlock, PageSectionType } from "@/types/content";

/**
 * Phase 36 — which classic home sections show, in which order. Shared by the
 * public "/" route and the page builder (moved out of app/(website)/page.tsx).
 */

export const CANONICAL_HOME_TYPES: PageSectionType[] = [
  "hero",
  "trust_strip",
  "problems_outcomes",
  "flagship_systems",
  "interactive_demos_preview",
  "case_studies_highlight",
  "how_it_works",
  "faq_section",
  "cta_banner",
];

export const LEGACY_SIX_SECTION_TYPES = [
  "hero",
  "flagship_systems",
  "interactive_demos_preview",
  "case_studies_highlight",
  "how_it_works",
  "cta_banner",
];

export function normalizeHomeSections(
  rawSections?: PageSectionBlock[]
): PageSectionBlock[] {
  if (!rawSections || rawSections.length === 0) {
    return CANONICAL_HOME_TYPES.map((type, idx) => ({
      id: `default_${type}`,
      type,
      title: type,
      isVisible: true,
      order: idx + 1,
      config: {},
    }));
  }

  const sortedRaw = [...rawSections].sort((a, b) => a.order - b.order);
  const isLegacySixSeed =
    sortedRaw.length === 6 &&
    sortedRaw.every((sec, idx) => sec.type === LEGACY_SIX_SECTION_TYPES[idx]);

  if (isLegacySixSeed) {
    const byType = new Map(sortedRaw.map((sec) => [sec.type, sec]));
    return CANONICAL_HOME_TYPES.map((type, idx) => {
      const existing = byType.get(type);
      if (existing) {
        return { ...existing, order: idx + 1 };
      }
      return {
        id: `default_${type}`,
        type,
        title: type,
        isVisible: true,
        order: idx + 1,
        config: {},
      };
    }).filter((s) => s.isVisible);
  }

  return sortedRaw.filter((s) => s.isVisible);
}
