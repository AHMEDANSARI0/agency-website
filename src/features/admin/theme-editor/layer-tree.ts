import type { PageSectionBlock, PageSectionType } from "@/types/content";
import { DEFAULT_HERO_CANVAS_CONFIG } from "@/types/hero-canvas";
import { SECTION_CATALOG } from "@/features/admin/page-builder/section-catalog";
import type { SettingsPanel } from "@/features/admin/theme-editor/editor-targets";
import { neuralBlockLabel } from "@/features/home-neural/neural-blocks";
import { createNeuralBlock } from "@/features/home-neural/neural-defaults";

/** What the right-hand inspector is currently editing. */
export type EditorSelection =
  | { kind: "section"; id: string }
  | { kind: "header" }
  | { kind: "footer" }
  | { kind: "page" }
  | { kind: "settings"; panel: SettingsPanel }
  | { kind: "none" };

export type SectionToolbarAction =
  | "move_up"
  | "move_down"
  | "duplicate"
  | "toggle_visibility"
  | "remove";

export interface LayerChildBlock {
  id: string;
  label: string;
  /** Repeatable items (cards, logos, links…) can be removed one by one. */
  removable?: boolean;
}

export interface LayerSectionNode {
  id: string;
  index: number;
  type: PageSectionType;
  label: string;
  isVisible: boolean;
  children: LayerChildBlock[];
}

/** Section types an inner (non-home) page can render. */
export const INNER_PAGE_EDITOR_TYPES: PageSectionType[] = [
  "hero",
  "rich_text",
  "cta_banner",
];

/**
 * Inner pages always render their page header and closing banner from the
 * template, so "removing" them must be stored as an explicit flag — simply
 * dropping the block would make the template fall back to its default.
 */
export const SOFT_REMOVE_TYPES: PageSectionType[] = ["hero", "cta_banner"];

export function isRemovedSection(section: PageSectionBlock): boolean {
  return section.config?.removed === true;
}

const CHILD_LABEL_KEYS = ["title", "label", "name", "heading", "question"];
const MAX_CHILDREN = 8;

/** Catalog label without the "1. " ordering prefix used by the old studio. */
/** Whether "Remove section" can act on this section (the last home section stays). */
export function canRemoveSection(
  sections: PageSectionBlock[],
  index: number,
  slug: string
): boolean {
  const target = sections[index];
  if (!target) return false;
  if (slug !== "home" && SOFT_REMOVE_TYPES.includes(target.type)) return true;
  return sections.length > 1;
}

export function catalogLabel(type: PageSectionType): string {
  if (type === "neural_block") return "New design block";
  const meta = SECTION_CATALOG.find((c) => c.type === type);
  return (meta?.label ?? type.replace(/_/g, " ")).replace(/^\d+\.\s*/, "");
}

/** Short, Shopify-like names for the layer tree (full catalog names stay in tooltips). */
const SHORT_SECTION_LABELS: Record<PageSectionType, string> = {
  hero: "Hero",
  trust_strip: "Partner strip & bento",
  problems_outcomes: "About & integrations",
  flagship_systems: "Services list",
  interactive_demos_preview: "3D feature banner",
  case_studies_highlight: "Projects showcase",
  how_it_works: "Process & team",
  faq_section: "FAQ",
  cta_banner: "Closing banner",
  roi_framing: "Pricing tiers",
  services_overview: "Practice pillars",
  workflow_demo: "Pipeline strip",
  industry_use_cases: "Industry playbooks",
  architecture_governance: "Governance",
  founder_intro: "Founder section",
  insights_preview: "Latest blog grid",
  team_preview: "Team preview",
  testimonials: "Partner feedback",
  rich_text: "Rich text",
  neural_block: "New design block",
  content_block: "Content block",
};

export function sectionLayerLabel(
  section: PageSectionBlock,
  slug: string
): string {
  if (section.type === "neural_block") return neuralBlockLabel(section);
  if (slug !== "home" && section.type === "hero") return "Page header";
  return SHORT_SECTION_LABELS[section.type] ?? catalogLabel(section.type);
}

function readChildLabel(item: unknown, fallback: string): string {
  if (typeof item === "string") return item.trim().slice(0, 48) || fallback;
  if (item && typeof item === "object") {
    const record = item as Record<string, unknown>;
    for (const key of CHILD_LABEL_KEYS) {
      const value = record[key];
      if (typeof value === "string" && value.trim()) {
        return value.trim().slice(0, 48);
      }
    }
  }
  return fallback;
}

/**
 * Child "blocks" shown under a section in the layer tree, like Shopify's
 * nested blocks: heading / text / button plus any repeatable config items
 * (partner logos, project cards, capability columns…).
 */
export function deriveChildBlocks(section: PageSectionBlock): LayerChildBlock[] {
  const blocks: LayerChildBlock[] = [];
  const cfg = (section.config ?? {}) as Record<string, unknown>;
  if (section.title?.trim()) {
    blocks.push({ id: `${section.id}:heading`, label: "Heading" });
  }
  if (section.subtitle?.trim()) {
    blocks.push({ id: `${section.id}:text`, label: "Text" });
  }
  if (typeof cfg.ctaLabel === "string" && cfg.ctaLabel.trim()) {
    blocks.push({ id: `${section.id}:button`, label: `Button · ${cfg.ctaLabel.trim().slice(0, 32)}` });
  }
  for (const [key, value] of Object.entries(cfg)) {
    if (!Array.isArray(value) || value.length === 0) continue;
    value.forEach((item, idx) => {
      blocks.push({
        id: `${section.id}:${key}:${idx}`,
        label: readChildLabel(item, `Item ${idx + 1}`),
        removable: true,
      });
    });
  }
  return blocks.slice(0, MAX_CHILDREN);
}

export function buildLayerTree(
  sections: PageSectionBlock[],
  slug: string
): LayerSectionNode[] {
  return sections
    .map((section, index) => ({ section, index }))
    .filter(({ section }) => !isRemovedSection(section))
    .map(({ section, index }) => ({
      id: section.id,
      index,
      type: section.type,
      label: sectionLayerLabel(section, slug),
      isVisible: section.isVisible,
      children: deriveChildBlocks(section),
    }));
}

/** Removes one repeatable child block (`<sectionId>:<configKey>:<index>`). */
export function removeChildBlock(
  sections: PageSectionBlock[],
  childId: string
): PageSectionBlock[] {
  const match = /^(.*):([A-Za-z0-9_]+):(\d+)$/.exec(childId);
  if (!match) return sections;
  const [, sectionId, key, rawIdx] = match;
  const idx = Number(rawIdx);
  return sections.map((section) => {
    if (section.id !== sectionId) return section;
    const list = section.config?.[key];
    if (!Array.isArray(list) || idx >= list.length) return section;
    return {
      ...section,
      config: { ...section.config, [key]: list.filter((_, i) => i !== idx) },
    };
  });
}

function renumber(sections: PageSectionBlock[]): PageSectionBlock[] {
  return sections.map((s, idx) => ({ ...s, order: idx + 1 }));
}

/** Moves a section; out-of-range or no-op moves return the same array. */
export function moveSection(
  sections: PageSectionBlock[],
  from: number,
  to: number
): PageSectionBlock[] {
  if (
    from === to ||
    from < 0 ||
    to < 0 ||
    from >= sections.length ||
    to >= sections.length
  ) {
    return sections;
  }
  const clone = [...sections];
  const [moved] = clone.splice(from, 1);
  clone.splice(to, 0, moved);
  return renumber(clone);
}

function uniqueSectionId(base: string, sections: PageSectionBlock[]): string {
  const taken = new Set(sections.map((s) => s.id));
  let n = Date.now().toString(36);
  let candidate = `${base}_${n}`;
  let i = 1;
  while (taken.has(candidate)) {
    n = `${Date.now().toString(36)}${i++}`;
    candidate = `${base}_${n}`;
  }
  return candidate;
}

export function duplicateSection(
  sections: PageSectionBlock[],
  index: number
): { sections: PageSectionBlock[]; newId: string | null } {
  const source = sections[index];
  if (!source) return { sections, newId: null };
  const copy: PageSectionBlock = {
    ...structuredClone(source),
    id: uniqueSectionId("sec_copy", sections),
  };
  const next = [...sections];
  next.splice(index + 1, 0, copy);
  return { sections: renumber(next), newId: copy.id };
}

export function removeSectionAt(
  sections: PageSectionBlock[],
  index: number,
  slug = "home"
): PageSectionBlock[] {
  if (index < 0 || index >= sections.length) return sections;
  const target = sections[index];
  if (slug !== "home" && SOFT_REMOVE_TYPES.includes(target.type)) {
    return sections.map((s, i) =>
      i === index ? { ...s, isVisible: false, config: { ...s.config, removed: true } } : s
    );
  }
  if (sections.length <= 1) return sections;
  return renumber(sections.filter((_, idx) => idx !== index));
}

/**
 * Adds a section of `type`, or brings back a previously removed page header /
 * closing banner instead of creating a duplicate.
 */
export function addSection(
  type: PageSectionType,
  slug: string,
  sections: PageSectionBlock[]
): { sections: PageSectionBlock[]; id: string } {
  const removed = sections.find((s) => s.type === type && isRemovedSection(s));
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
  const block = createSectionBlock(type, slug, sections);
  return { sections: [...sections, block], id: block.id };
}

export function createSectionBlock(
  type: PageSectionType,
  slug: string,
  sections: PageSectionBlock[]
): PageSectionBlock {
  if (type === "neural_block") {
    return createNeuralBlock("statement", uniqueSectionId("sec", sections), sections.length + 1);
  }
  return {
    id: uniqueSectionId("sec", sections),
    type,
    title: catalogLabel(type),
    subtitle: "",
    isVisible: true,
    order: sections.length + 1,
    config:
      type === "rich_text"
        ? {
            markdown:
              "## Operational Clarity\n\nAdd structured guidance, scope details, or executive context here.",
            ctaLabel: "Book a Free Workflow Review",
            ctaHref: "/contact?intent=call",
          }
        : type === "hero" && slug === "home"
          ? { heroCanvas: { ...DEFAULT_HERO_CANVAS_CONFIG } }
          : {},
  };
}

/** Applies a floating canvas-toolbar action to the section list. */
export function applyToolbarAction(
  sections: PageSectionBlock[],
  sectionId: string,
  action: SectionToolbarAction,
  slug = "home"
): { sections: PageSectionBlock[]; selectedId: string | null } {
  const index = sections.findIndex((s) => s.id === sectionId);
  if (index < 0) return { sections, selectedId: null };
  switch (action) {
    case "move_up":
      return { sections: moveSection(sections, index, index - 1), selectedId: sectionId };
    case "move_down":
      return { sections: moveSection(sections, index, index + 1), selectedId: sectionId };
    case "duplicate": {
      const result = duplicateSection(sections, index);
      return { sections: result.sections, selectedId: result.newId };
    }
    case "toggle_visibility":
      return {
        sections: sections.map((s, i) =>
          i === index ? { ...s, isVisible: !s.isVisible } : s
        ),
        selectedId: sectionId,
      };
    case "remove": {
      const next = removeSectionAt(sections, index, slug);
      const remaining = next.filter((s) => !isRemovedSection(s));
      return {
        sections: next,
        selectedId:
          next === sections ? sectionId : remaining[Math.min(index, remaining.length - 1)]?.id ?? null,
      };
    }
    default:
      return { sections, selectedId: sectionId };
  }
}
