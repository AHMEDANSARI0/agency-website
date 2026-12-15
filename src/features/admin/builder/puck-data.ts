import type { Data } from "@puckeditor/core";
import type { PageSectionBlock, PageSectionType } from "@/types/content";
import { CLEAN_HOME_9_SECTIONS } from "@/features/admin/page-builder/section-catalog";
import {
  CANONICAL_HOME_TYPES,
  LEGACY_SIX_SECTION_TYPES,
} from "@/features/page-sections/home-section-order";
import { HOME_SECTION_DEFAULTS, resolveHomeTitle } from "@/features/home/home-defaults";
import {
  CONTENT_BLOCK_TYPE,
  contentBlockMeta,
  kindFromPuckType,
  puckTypeForSection,
} from "@/features/content-blocks/content-blocks";

/**
 * Phase 36 — Puck page builder <-> page sections.
 *
 * The site keeps storing pages as `PageSectionBlock[]` (same API, same
 * server-side sanitising, same public rendering), so nothing has to be
 * migrated in the database: old pages open in the builder as they are and are
 * saved back in the same format.
 *
 * One section = one Puck component:
 *   { type: section.type, props: { id, title, subtitle, visible, ...config } }
 */

/** Phase 37: "inner" = the built-in pages (About, Services, …). */
export type BuilderPageKind = "home" | "custom" | "inner";

/** Props owned by the section itself — everything else is `config`. */
export const RESERVED_PROPS = ["id", "title", "subtitle", "visible"] as const;

/** The server accepts at most 30 sections per page (/api/admin/pages). */
export const MAX_BUILDER_SECTIONS = 30;

export interface BuilderSectionProps {
  id: string;
  title: string;
  subtitle: string;
  visible: boolean;
  [configKey: string]: unknown;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  Boolean(v) && typeof v === "object" && !Array.isArray(v);

/** Soft-deleted sections (config.removed) stay out of the builder but are never lost. */
const isRemoved = (s: PageSectionBlock) => s.config?.removed === true;

/**
 * Home sections whose old seed/placeholder titles are swapped for the built-in
 * headline on the live site. The builder shows that real headline in the
 * Headline field (instead of the hidden seed text) — the live page renders the
 * same words either way.
 */
const HOME_TITLE_DEFAULTS: Partial<Record<PageSectionType, string>> = {
  hero: HOME_SECTION_DEFAULTS.hero.title,
  trust_strip: HOME_SECTION_DEFAULTS.trust_strip.title,
  case_studies_highlight: HOME_SECTION_DEFAULTS.projects.title,
  flagship_systems: HOME_SECTION_DEFAULTS.services.title,
  interactive_demos_preview: HOME_SECTION_DEFAULTS.featureBanner.title,
};

function withDisplayedHomeTitle(section: PageSectionBlock): PageSectionBlock {
  const fallback = HOME_TITLE_DEFAULTS[section.type];
  if (!fallback) return section;
  const shown = resolveHomeTitle(section, section.type as Parameters<typeof resolveHomeTitle>[1], fallback);
  return shown === section.title ? section : { ...section, title: shown };
}

/**
 * Sections the builder opens with. Home without saved sections starts from the
 * standard 9-section layout; the legacy 6-section seed is upgraded exactly like
 * the public home route does — but hidden sections are kept (not filtered) so
 * the owner can switch them back on.
 */
export function initialBuilderSections(
  kind: BuilderPageKind,
  stored: PageSectionBlock[] | undefined | null
): PageSectionBlock[] {
  const list = Array.isArray(stored) ? [...stored] : [];
  if (kind === "home") return homeBuilderSections(list).map(withDisplayedHomeTitle);
  return list.sort((a, b) => a.order - b.order);
}

function homeBuilderSections(list: PageSectionBlock[]): PageSectionBlock[] {
  if (list.length === 0) return structuredClone(CLEAN_HOME_9_SECTIONS);
  const sorted = list.sort((a, b) => a.order - b.order);
  const isLegacySix =
    sorted.length === 6 && sorted.every((s, i) => s.type === LEGACY_SIX_SECTION_TYPES[i]);
  if (!isLegacySix) return sorted;
  const byType = new Map(sorted.map((s) => [s.type, s]));
  const defaults = new Map(CLEAN_HOME_9_SECTIONS.map((s) => [s.type, s]));
  return CANONICAL_HOME_TYPES.map((type, idx) => {
    const existing = byType.get(type) ?? defaults.get(type);
    return {
      ...(structuredClone(existing) as PageSectionBlock),
      order: idx + 1,
    };
  });
}

/** Saved sections -> Puck data (removed sections are skipped). */
export function sectionsToPuckData(sections: PageSectionBlock[]): Data {
  const content = [...sections]
    .filter((s) => !isRemoved(s))
    .sort((a, b) => a.order - b.order)
    .map((s) => {
      const config = isRecord(s.config) ? { ...s.config } : {};
      // The classic editor saved the left bento image as `bentoArchitectImageUrl`,
      // but the site reads `bentoLeftImageUrl` — carry the owner's image over.
      if (
        s.type === "trust_strip" &&
        typeof config.bentoArchitectImageUrl === "string" &&
        config.bentoArchitectImageUrl &&
        !config.bentoLeftImageUrl
      ) {
        config.bentoLeftImageUrl = config.bentoArchitectImageUrl;
      }
      const props: BuilderSectionProps = {
        ...structuredClone(config),
        id: s.id,
        title: s.title ?? "",
        subtitle: s.subtitle ?? "",
        visible: s.isVisible !== false,
      };
      // Phase 41: content blocks open as their design's component.
      return { type: puckTypeForSection(s), props };
    });
  return { root: { props: {} }, content, zones: {} };
}

/** Fallback heading when the owner clears the title (the API needs one). */
export function defaultSectionTitle(type: PageSectionType, labels?: Record<string, string>): string {
  return (
    CLEAN_HOME_9_SECTIONS.find((s) => s.type === type)?.title ||
    labels?.[type] ||
    type.replace(/_/g, " ")
  );
}

/** Config keys kept from builder props (editor-only helpers are dropped). */
export function builderPropsToConfig(props: Record<string, unknown>): Record<string, unknown> {
  const config: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    if ((RESERVED_PROPS as readonly string[]).includes(key)) continue;
    // Puck internals / editor-only helpers never reach the database.
    if (key.startsWith("_") || key === "puck" || key === "editMode") continue;
    if (value === undefined) continue;
    config[key] = value;
  }
  return config;
}

/** One builder component's props as a section (used by the live canvas). */
export function builderPropsToSection(
  type: PageSectionType,
  props: Record<string, unknown>,
  order = 1
): PageSectionBlock {
  const subtitle = typeof props.subtitle === "string" ? props.subtitle : "";
  return {
    id: typeof props.id === "string" ? props.id : `sec_${type}`,
    type,
    title: typeof props.title === "string" ? props.title : "",
    ...(subtitle.trim() ? { subtitle } : {}),
    isVisible: props.visible !== false,
    order,
    config: builderPropsToConfig(props),
  };
}

/**
 * Puck data -> sections in page order. `previous` supplies the soft-deleted
 * sections, which are appended unchanged so a builder save never drops them.
 */
export function puckDataToSections(
  data: Pick<Data, "content">,
  previous: PageSectionBlock[] = [],
  labels?: Record<string, string>
): PageSectionBlock[] {
  const content = Array.isArray(data.content) ? data.content : [];
  const used = new Set<string>();
  const sections: PageSectionBlock[] = content.map((item, idx) => {
    const props = (isRecord(item.props) ? item.props : {}) as Record<string, unknown>;
    // Phase 41: "block_feature_grid" etc. are stored as content_block + config.block.
    const blockKind = kindFromPuckType(String(item.type));
    const type = (blockKind ? CONTENT_BLOCK_TYPE : item.type) as PageSectionType;
    let id = typeof props.id === "string" && props.id.trim() ? props.id.trim().slice(0, 80) : "";
    if (!id || used.has(id)) id = `sec_${type}_${idx + 1}_${Date.now().toString(36)}`.slice(0, 80);
    used.add(id);
    const config = { ...builderPropsToConfig(props), ...(blockKind ? { block: blockKind } : {}) };
    const title = typeof props.title === "string" ? props.title.trim() : "";
    const subtitle = typeof props.subtitle === "string" ? props.subtitle : "";
    return {
      id,
      type,
      title: title || (blockKind ? contentBlockMeta(blockKind).label : defaultSectionTitle(type, labels)),
      ...(subtitle.trim() ? { subtitle } : {}),
      isVisible: props.visible !== false,
      order: idx + 1,
      config,
    };
  });
  const removed = previous
    .filter(isRemoved)
    .filter((s) => !used.has(s.id))
    .map((s, i) => ({ ...s, order: sections.length + i + 1 }));
  return [...sections, ...removed];
}

/** Why these sections can't be saved, or null. */
export function validateBuilderSections(sections: PageSectionBlock[]): string | null {
  const live = sections.filter((s) => !isRemoved(s));
  if (live.length === 0) return "Add at least one section before saving.";
  if (sections.length > MAX_BUILDER_SECTIONS) {
    return `A page can have at most ${MAX_BUILDER_SECTIONS} sections — remove ${sections.length - MAX_BUILDER_SECTIONS} first.`;
  }
  return null;
}

/** Stable fingerprint used for "unsaved changes". */
export function sectionsFingerprint(sections: PageSectionBlock[]): string {
  return JSON.stringify(
    sections.map((s) => ({
      id: s.id,
      type: s.type,
      title: s.title,
      subtitle: s.subtitle ?? "",
      isVisible: s.isVisible,
      order: s.order,
      config: Object.fromEntries(
        Object.entries(s.config ?? {})
          .filter(([, v]) => v !== undefined)
          .sort(([a], [b]) => a.localeCompare(b))
      ),
    }))
  );
}
