import type { PageSectionBlock, PageSectionType } from "@/types/content";
import { DEFAULT_HERO_CANVAS_CONFIG } from "@/types/hero-canvas";
import { SECTION_CATALOG } from "@/features/admin/page-builder/section-catalog";
import type { SettingsPanel } from "@/features/admin/theme-editor/editor-targets";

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

const CHILD_LABEL_KEYS = ["title", "label", "name", "heading", "question"];
const MAX_CHILDREN = 8;

/** Catalog label without the "1. " ordering prefix used by the old studio. */
export function catalogLabel(type: PageSectionType): string {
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
};

export function sectionLayerLabel(
  section: PageSectionBlock,
  slug: string
): string {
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
      });
    });
  }
  return blocks.slice(0, MAX_CHILDREN);
}

export function buildLayerTree(
  sections: PageSectionBlock[],
  slug: string
): LayerSectionNode[] {
  return sections.map((section, index) => ({
    id: section.id,
    index,
    type: section.type,
    label: sectionLayerLabel(section, slug),
    isVisible: section.isVisible,
    children: deriveChildBlocks(section),
  }));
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
  index: number
): PageSectionBlock[] {
  if (sections.length <= 1 || index < 0 || index >= sections.length) {
    return sections;
  }
  return renumber(sections.filter((_, idx) => idx !== index));
}

export function createSectionBlock(
  type: PageSectionType,
  slug: string,
  sections: PageSectionBlock[]
): PageSectionBlock {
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
  action: SectionToolbarAction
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
      const next = removeSectionAt(sections, index);
      return {
        sections: next,
        selectedId: next === sections ? sectionId : next[Math.min(index, next.length - 1)]?.id ?? null,
      };
    }
    default:
      return { sections, selectedId: sectionId };
  }
}
