import type { PageSectionBlock, PageSectionType } from "@/types/content";
import { SECTION_CATALOG } from "@/features/admin/page-builder/section-catalog";
import { INNER_PAGE_EDITOR_TYPES, isRemovedSection } from "@/features/admin/theme-editor/layer-tree";
import { CUSTOM_PAGE_SECTION_TYPES } from "@/features/pages/custom-pages";
import {
  NEURAL_BLOCK_KINDS,
  NEURAL_HOME_SLUG,
  NEURAL_KIND_SCHEMAS,
  isNeuralBlockKind,
  neuralBlockKind,
  type HomeVariant,
} from "@/features/home-neural/neural-blocks";
import { createNeuralBlock } from "@/features/home-neural/neural-defaults";

/** The two home designs (classic + new) both get the full, freely ordered layout. */
export function isHomeDesignSlug(slug: string): boolean {
  return slug === "home" || slug === NEURAL_HOME_SLUG;
}

/** Section types the layer tree's "Add section" offers on a page. */
export function editorAddableTypes(
  slug: string,
  isCustomPage: boolean,
  sections: PageSectionBlock[]
): PageSectionType[] {
  if (slug === NEURAL_HOME_SLUG) return ["neural_block"];
  if (slug === "home") return SECTION_CATALOG.map((c) => c.type);
  if (isCustomPage) return CUSTOM_PAGE_SECTION_TYPES;
  return SECTION_CATALOG.map((c) => c.type).filter(
    (t) =>
      INNER_PAGE_EDITOR_TYPES.includes(t) &&
      (t !== "hero" || sections.some((s) => s.type === "hero" && isRemovedSection(s)))
  );
}

/**
 * While the new design is live, "/" shows it — so the classic home is edited
 * on its admin-only preview route instead.
 */
export function homeFrameOverride(slug: string, liveHome: HomeVariant): string | null {
  return slug === "home" && liveHome === "neural" ? "/page-preview/home" : null;
}

/** "Add section" choices on the new home: one per block design. */
export const NEURAL_ADD_OPTIONS = NEURAL_BLOCK_KINDS.map((kind) => ({ id: kind, label: NEURAL_KIND_SCHEMAS[kind].label }));

/** Adds a block design (restoring a removed one of the same design first). */
export function addNeuralBlock(
  kindId: string,
  sections: PageSectionBlock[]
): { sections: PageSectionBlock[]; id: string } | null {
  if (!isNeuralBlockKind(kindId)) return null;
  const removed = sections.find(
    (s) => s.type === "neural_block" && isRemovedSection(s) && neuralBlockKind(s) === kindId
  );
  if (removed) {
    return {
      id: removed.id,
      sections: sections.map((s) => {
        if (s.id !== removed.id) return s;
        const config = { ...(s.config ?? {}) };
        delete config.removed;
        return { ...s, isVisible: true, config };
      }),
    };
  }
  const ids = new Set(sections.map((s) => s.id));
  let n = 1;
  while (ids.has(`nx_${kindId}_${n}`)) n += 1;
  const id = ids.has(`nx_${kindId}`) ? `nx_${kindId}_${n}` : `nx_${kindId}`;
  const order = sections.reduce((max, s) => Math.max(max, s.order ?? 0), 0) + 1;
  const block = createNeuralBlock(kindId, id, order);
  return { sections: [...sections, block], id };
}
