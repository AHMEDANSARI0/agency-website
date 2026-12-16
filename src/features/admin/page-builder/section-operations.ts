import type React from "react";
import type { PageSectionBlock } from "@/types/content";

export interface SectionOperationDeps {
  setSections: React.Dispatch<React.SetStateAction<PageSectionBlock[]>>;
}

/**
 * Section field edits used by the theme editor (visibility + field patches).
 * Phase 45: the legacy Storefront Studio operations (hero globe canvas,
 * "restore the 9-section Classic home", add/reorder) were removed with the
 * Classic home.
 */
export function createSectionOperations({ setSections }: SectionOperationDeps) {
  const toggleVisibility = (index: number) => {
    setSections((prev) =>
      prev.map((sec, idx) => (idx === index ? { ...sec, isVisible: !sec.isVisible } : sec))
    );
  };

  const updateSectionField = (index: number, patch: Partial<PageSectionBlock>) => {
    setSections((prev) => prev.map((sec, idx) => (idx === index ? { ...sec, ...patch } : sec)));
  };

  return { toggleVisibility, updateSectionField };
}
