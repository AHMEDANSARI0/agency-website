import type React from "react";
import type { PageSectionBlock, PageSectionType } from "@/types/content";
import {
  DEFAULT_HERO_CANVAS_CONFIG,
  normalizeHeroCanvasConfig,
  type HeroCanvasConfig,
} from "@/types/hero-canvas";
import {
  CLEAN_HOME_9_SECTIONS,
  SECTION_CATALOG,
} from "@/features/admin/page-builder/section-catalog";
import type { StudioFeedback } from "@/features/admin/page-builder/studio-routes";

export interface SectionOperationDeps {
  sections: PageSectionBlock[];
  setSections: React.Dispatch<React.SetStateAction<PageSectionBlock[]>>;
  setSelectedSectionId: React.Dispatch<React.SetStateAction<string | null>>;
  setIsDirty: React.Dispatch<React.SetStateAction<boolean>>;
  setFeedback: React.Dispatch<React.SetStateAction<StudioFeedback | null>>;
  setShowAddDrawer: React.Dispatch<React.SetStateAction<boolean>>;
  addSectionType: PageSectionType;
  selectedSlug: string;
}

/**
 * Section list mutations (hero canvas, reorder, visibility, field edits,
 * add/remove, restore default home). Recreated each render, exactly like the
 * inline closures they replace.
 */
export function createSectionOperations({
  sections,
  setSections,
  setSelectedSectionId,
  setIsDirty,
  setFeedback,
  setShowAddDrawer,
  addSectionType,
  selectedSlug,
}: SectionOperationDeps) {
  const updateHeroCanvas = (patch: Partial<HeroCanvasConfig>) => {
    setIsDirty(true);
    setSections((prev) => {
      const hasHero = prev.some((s) => s.type === "hero");
      if (!hasHero) {
        const createdHero: PageSectionBlock = {
          id: "sec-hero",
          type: "hero",
          title: "Automate the work. Accelerate the business.",
          isVisible: true,
          order: 1,
          config: {
            heroCanvas: normalizeHeroCanvasConfig({
              ...DEFAULT_HERO_CANVAS_CONFIG,
              ...patch,
            }),
          },
        };
        return [createdHero, ...prev].map((s, idx) => ({
          ...s,
          order: idx + 1,
        }));
      }

      return prev.map((sec) => {
        if (sec.type !== "hero") return sec;
        const current = normalizeHeroCanvasConfig(sec.config?.heroCanvas);
        return {
          ...sec,
          config: {
            ...sec.config,
            heroCanvas: normalizeHeroCanvasConfig({ ...current, ...patch }),
          },
        };
      });
    });
  };

  const reorderSections = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex || toIndex < 0 || toIndex >= sections.length) {
      return;
    }
    const clone = [...sections];
    const [moved] = clone.splice(fromIndex, 1);
    clone.splice(toIndex, 0, moved);
    setSections(clone.map((s, idx) => ({ ...s, order: idx + 1 })));
    setSelectedSectionId(moved.id);
    setIsDirty(true);
  };

  const toggleVisibility = (index: number) => {
    setIsDirty(true);
    setSections((prev) =>
      prev.map((sec, idx) =>
        idx === index ? { ...sec, isVisible: !sec.isVisible } : sec
      )
    );
  };

  const updateSectionField = (
    index: number,
    patch: Partial<PageSectionBlock>
  ) => {
    setIsDirty(true);
    setSections((prev) =>
      prev.map((sec, idx) => (idx === index ? { ...sec, ...patch } : sec))
    );
  };

  const removeSection = (index: number) => {
    if (sections.length <= 1) return;
    setIsDirty(true);
    setSections((prev) =>
      prev
        .filter((_, idx) => idx !== index)
        .map((s, idx) => ({ ...s, order: idx + 1 }))
    );
  };

  const addNewSection = () => {
    const meta = SECTION_CATALOG.find((c) => c.type === addSectionType);
    const id = `sec_${Date.now().toString(36)}`;
    const newBlock: PageSectionBlock = {
      id,
      type: addSectionType,
      title: meta?.label ?? "Editorial Section",
      subtitle: "",
      isVisible: true,
      order: sections.length + 1,
      config:
        addSectionType === "rich_text"
          ? {
              markdown:
                "## Operational Clarity\n\nAdd structured guidance, scope details, or executive context here.",
              ctaLabel: "Book a Free Workflow Review",
              ctaHref: "/contact?intent=call",
            }
          : addSectionType === "hero" && selectedSlug === "home"
            ? { heroCanvas: { ...DEFAULT_HERO_CANVAS_CONFIG } }
            : {},
    };
    setIsDirty(true);
    setSections((prev) => [...prev, newBlock]);
    setSelectedSectionId(id);
    setShowAddDrawer(false);
  };

  const resetCleanHomeLayout = () => {
    const fresh = structuredClone(CLEAN_HOME_9_SECTIONS);
    setSections(fresh);
    setSelectedSectionId(fresh[0]?.id ?? null);
    setIsDirty(true);
    setFeedback({
      type: "success",
      message:
        "Restored the recommended 9-section homepage flow. Click 'Publish Live' to apply publicly.",
    });
  };

  return {
    updateHeroCanvas,
    reorderSections,
    toggleVisibility,
    updateSectionField,
    removeSection,
    addNewSection,
    resetCleanHomeLayout,
  };
}
