import type { Data } from "@puckeditor/core";
import type { PageDocument, PageSectionBlock } from "@/types/content";
import { builderPropsToConfig, defaultSectionTitle } from "@/features/admin/builder/puck-data";
import type { BuilderFieldSpec } from "@/features/admin/builder/builder-sections";
import {
  INNER_BANNER_FIELDS,
  innerContentKeys,
  innerHeaderFields,
} from "@/features/inner-pages/inner-page-fields";
import type { InnerBuilderSlug } from "@/features/inner-pages/inner-page-slugs";
import {
  CONTENT_BLOCK_TYPE,
  contentBlockMeta,
  isContentBlockSection,
  kindFromPuckType,
  puckTypeForSection,
} from "@/features/content-blocks/content-blocks";

/** Phase 41: the blocks an owner adds between the content and the banner. */
const isAddedBlock = (s: PageSectionBlock) => s.type === "rich_text" || isContentBlockSection(s);

/**
 * Phase 37 — built-in inner pages <-> page builder.
 *
 * Stored (unchanged format):  hero · rich_text… · cta_banner
 *   - hero = page header settings + every page-content text in its config
 * In the builder:             Page header · Page content · Text blocks… · Closing banner
 *
 * Header, content and banner are fixed in place (the page template decides
 * where they go); text blocks can be added, duplicated, removed and dragged
 * between the content and the banner — exactly where the live page shows them.
 */

export const INNER_CONTENT_TYPE = "inner_content";
export const INNER_CONTENT_ID = "inner_content";

/** Built-in values the builder compares against (computed from the page template). */
export interface InnerBuilderDefaults {
  slug: InnerBuilderSlug;
  headerTitle: string;
  /** Header text under the title when the page opened (some pages derive it from content). */
  headerDescription: string;
  headerVariant: "editorial" | "image";
  bannerTitle: string;
  bannerDescription: string;
  bannerVisible: boolean;
  /** Default of every "Page content" field (innerContentDefaults). */
  content: Record<string, unknown>;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  Boolean(v) && typeof v === "object" && !Array.isArray(v);
const isRemoved = (s: PageSectionBlock) => s.config?.removed === true;
const str = (v: unknown) => (typeof v === "string" ? v : "");

const fieldKeys = (fields: BuilderFieldSpec[]) => fields.filter((f) => f.kind !== "note").map((f) => f.key);
export const INNER_HEADER_KEYS = fieldKeys(innerHeaderFields("editorial"));
export const INNER_BANNER_KEYS = fieldKeys(INNER_BANNER_FIELDS);

function pick(config: Record<string, unknown> | undefined, keys: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!config) return out;
  for (const key of keys) if (config[key] !== undefined) out[key] = structuredClone(config[key]);
  return out;
}

/** Cards in the shape the site reads (for "is this still the default?" checks). */
function normalizeCards(value: unknown): unknown {
  if (!Array.isArray(value)) return value;
  return value.map((raw) => {
    const c = isRecord(raw) ? raw : {};
    const bullets = Array.isArray(c.bullets)
      ? c.bullets.map((b) => str(b).trim()).filter(Boolean)
      : [];
    return {
      id: str(c.id),
      tag: str(c.tag).trim(),
      title: str(c.title).trim(),
      description: str(c.description).trim(),
      ...(bullets.length ? { bullets } : {}),
    };
  });
}

/** Whether a content value equals its built-in default (then it is not stored). */
export function isDefaultContentValue(key: string, value: unknown, defaults: Record<string, unknown>): boolean {
  const def = defaults[key];
  if (key === "innerCards") return JSON.stringify(normalizeCards(value)) === JSON.stringify(normalizeCards(def));
  if (Array.isArray(value) || Array.isArray(def)) {
    return JSON.stringify(value ?? []) === JSON.stringify(def ?? []);
  }
  if (typeof value === "string" && typeof def === "string") return value.trim() === def.trim();
  return value === def;
}

/** Stored cards that the site would actually show (otherwise the defaults are shown). */
function hasUsableCards(value: unknown): boolean {
  return Array.isArray(value) && value.some((c) => isRecord(c) && str(c.title).trim().length > 0);
}

/**
 * The header text under the title: a value still equal to what the page
 * showed when it opened counts as "not edited" and follows the template
 * (e.g. legal pages derive it from the effective-date line).
 */
export function effectiveHeaderSubtitle(
  value: unknown,
  defaults: Pick<InnerBuilderDefaults, "headerDescription">,
  currentDefault: string
): string | undefined {
  const text = str(value).trim();
  if (!text || text === defaults.headerDescription.trim() || text === currentDefault.trim()) return undefined;
  return text;
}

/** Saved sections -> builder items. */
export function innerSectionsToPuckData(
  sections: PageSectionBlock[],
  defaults: InnerBuilderDefaults
): Data {
  const sorted = [...sections].sort((a, b) => a.order - b.order);
  const hero = sorted.find((s) => s.type === "hero");
  const cta = sorted.find((s) => s.type === "cta_banner");
  const texts = sorted.filter((s) => isAddedBlock(s) && !isRemoved(s));
  const heroConfig = isRecord(hero?.config) ? hero.config : {};

  const content: Record<string, unknown> = { id: INNER_CONTENT_ID };
  for (const key of innerContentKeys(defaults.slug)) {
    const stored = heroConfig[key];
    if (key === "innerCards") {
      content[key] = structuredClone(hasUsableCards(stored) ? stored : defaults.content[key] ?? []);
    } else {
      content[key] = structuredClone(stored !== undefined ? stored : defaults.content[key]);
    }
    if (content[key] === undefined) delete content[key];
  }

  const items: Data["content"] = [
    {
      type: "hero",
      props: {
        ...pick(heroConfig, INNER_HEADER_KEYS),
        id: hero?.id || `sec_${defaults.slug}_hero`,
        title: hero?.title?.trim() || defaults.headerTitle,
        subtitle: hero?.subtitle?.trim() || defaults.headerDescription,
        visible: hero ? hero.isVisible !== false && !isRemoved(hero) : true,
      },
    },
    { type: INNER_CONTENT_TYPE, props: content },
    ...texts.map((s) => ({
      type: puckTypeForSection(s),
      props: {
        ...structuredClone(isRecord(s.config) ? s.config : {}),
        id: s.id,
        title: s.title ?? "",
        subtitle: s.subtitle ?? "",
        visible: s.isVisible !== false,
      },
    })),
    {
      type: "cta_banner",
      props: {
        ...pick(isRecord(cta?.config) ? cta.config : {}, INNER_BANNER_KEYS),
        id: cta?.id || `sec_${defaults.slug}_cta`,
        title: cta?.title?.trim() || defaults.bannerTitle,
        subtitle: cta?.subtitle?.trim() || defaults.bannerDescription,
        visible: cta ? cta.isVisible !== false && !isRemoved(cta) : defaults.bannerVisible,
      },
    },
  ];
  return { root: { props: {} }, content: items, zones: {} };
}

/**
 * Keeps the fixed items in their places: header first, content second,
 * closing banner last; text blocks keep their own order in between.
 * Returns null when the order is already right.
 */
export function normalizeInnerContent(content: Data["content"]): Data["content"] | null {
  const header = content.filter((c) => c.type === "hero");
  const body = content.filter((c) => c.type === INNER_CONTENT_TYPE);
  const banner = content.filter((c) => c.type === "cta_banner");
  const rest = content.filter((c) => c.type !== "hero" && c.type !== INNER_CONTENT_TYPE && c.type !== "cta_banner");
  const next = [...header, ...body, ...rest, ...banner];
  return next.every((item, i) => item === content[i]) ? null : next;
}

/** Content-field values that differ from the defaults (what gets stored). */
function changedContent(props: Record<string, unknown>, defaults: InnerBuilderDefaults): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of innerContentKeys(defaults.slug)) {
    const value = props[key];
    if (value === undefined) continue;
    if (isDefaultContentValue(key, value, defaults.content)) continue;
    out[key] = key === "innerCards" ? normalizeCards(value) : structuredClone(value);
  }
  return out;
}

/** Drops the keys the builder manages (so cleared fields really clear). */
function withoutKeys(config: unknown, keys: string[]): Record<string, unknown> {
  const out = isRecord(config) ? structuredClone(config) : {};
  for (const key of [...keys, "removed"]) delete out[key];
  return out;
}

const nonEmpty = (config: Record<string, unknown>) =>
  Object.values(config).some((v) => v !== undefined && v !== "" && v !== false && !(Array.isArray(v) && v.length === 0));

/**
 * Builder items -> sections to save. `currentHeaderDefault` is the header text
 * the template shows right now (with the edited content).
 */
export function innerPuckDataToSections(
  data: Pick<Data, "content">,
  previous: PageSectionBlock[],
  defaults: InnerBuilderDefaults,
  currentHeaderDefault: string
): PageSectionBlock[] {
  const content = Array.isArray(data.content) ? data.content : [];
  const propsOf = (type: string) =>
    (content.find((c) => c.type === type)?.props ?? {}) as Record<string, unknown>;
  const sortedPrev = [...previous].sort((a, b) => a.order - b.order);
  const prevHero = sortedPrev.find((s) => s.type === "hero");
  const prevCta = sortedPrev.find((s) => s.type === "cta_banner");
  const contentKeys = innerContentKeys(defaults.slug);

  // Page header + page content -> the hero block.
  const headerProps = propsOf("hero");
  const headerConfig = pick(builderPropsToConfig(headerProps), INNER_HEADER_KEYS);
  const contentConfig = changedContent(propsOf(INNER_CONTENT_TYPE), defaults);
  const heroConfig = {
    ...withoutKeys(prevHero?.config, [...INNER_HEADER_KEYS, ...contentKeys]),
    ...headerConfig,
    ...contentConfig,
  };
  const heroTitle = str(headerProps.title).trim() || defaults.headerTitle;
  const heroSubtitle = effectiveHeaderSubtitle(headerProps.subtitle, defaults, currentHeaderDefault);
  const heroVisible = headerProps.visible !== false;
  const keepHero =
    Boolean(prevHero) ||
    !heroVisible ||
    heroTitle !== defaults.headerTitle ||
    heroSubtitle !== undefined ||
    nonEmpty(heroConfig);

  const out: PageSectionBlock[] = [];
  if (keepHero) {
    out.push({
      id: str(headerProps.id).trim().slice(0, 80) || prevHero?.id || `sec_${defaults.slug}_hero`,
      type: "hero",
      title: heroTitle,
      ...(heroSubtitle ? { subtitle: heroSubtitle } : {}),
      isVisible: heroVisible,
      order: 0,
      config: heroConfig,
    });
  }

  // Text blocks and (Phase 41) content blocks, in the builder's order.
  const used = new Set(out.map((s) => s.id));
  content
    .filter((c) => c.type === "rich_text" || kindFromPuckType(String(c.type)))
    .forEach((item, idx) => {
      const props = (isRecord(item.props) ? item.props : {}) as Record<string, unknown>;
      const blockKind = kindFromPuckType(String(item.type));
      const type = blockKind ? CONTENT_BLOCK_TYPE : "rich_text";
      let id = str(props.id).trim().slice(0, 80);
      if (!id || used.has(id)) id = `sec_${type}_${idx + 1}_${Date.now().toString(36)}`.slice(0, 80);
      used.add(id);
      const subtitle = str(props.subtitle);
      out.push({
        id,
        type,
        title:
          str(props.title).trim() ||
          (blockKind ? contentBlockMeta(blockKind).label : defaultSectionTitle("rich_text", { rich_text: "Text block" })),
        ...(subtitle.trim() ? { subtitle } : {}),
        isVisible: props.visible !== false,
        order: 0,
        config: { ...builderPropsToConfig(props), ...(blockKind ? { block: blockKind } : {}) },
      });
    });

  // Closing banner.
  const bannerProps = propsOf("cta_banner");
  const bannerConfig = {
    ...withoutKeys(prevCta?.config, INNER_BANNER_KEYS),
    ...pick(builderPropsToConfig(bannerProps), INNER_BANNER_KEYS),
  };
  const bannerTitle = str(bannerProps.title).trim() || defaults.bannerTitle;
  const bannerSubtitleRaw = str(bannerProps.subtitle).trim();
  const bannerSubtitle =
    bannerSubtitleRaw && bannerSubtitleRaw !== defaults.bannerDescription.trim() ? bannerSubtitleRaw : undefined;
  const bannerVisible = bannerProps.visible !== false;
  const keepBanner =
    Boolean(prevCta) ||
    bannerVisible !== defaults.bannerVisible ||
    bannerTitle !== defaults.bannerTitle ||
    bannerSubtitle !== undefined ||
    nonEmpty(bannerConfig);
  if (keepBanner) {
    const id = str(bannerProps.id).trim().slice(0, 80) || prevCta?.id || `sec_${defaults.slug}_cta`;
    used.add(id);
    out.push({
      id,
      type: "cta_banner",
      title: bannerTitle,
      ...(bannerSubtitle ? { subtitle: bannerSubtitle } : {}),
      isVisible: bannerVisible,
      order: 0,
      config: bannerConfig,
    });
  }

  // Anything else the page had (soft-deleted blocks, duplicates) is kept unchanged.
  const handled = new Set([prevHero, prevCta].filter(Boolean) as PageSectionBlock[]);
  for (const s of sortedPrev) {
    if (handled.has(s) || used.has(s.id)) continue;
    if (isAddedBlock(s) && !isRemoved(s)) continue; // now edited in the builder
    out.push(structuredClone(s));
  }
  if (out.length === 0) {
    // The pages API needs at least one section: keep the (default) header.
    out.push({
      id: str(headerProps.id).trim().slice(0, 80) || `sec_${defaults.slug}_hero`,
      type: "hero",
      title: heroTitle,
      isVisible: heroVisible,
      order: 0,
      config: heroConfig,
    });
  }
  return out.map((s, i) => ({ ...s, order: i + 1 }));
}

/** A page document for rendering the canvas (always "live"). */
export function builderPageDoc(slug: string, title: string, sections: PageSectionBlock[]): PageDocument {
  return {
    id: `builder_${slug}`,
    slug,
    title,
    status: "published",
    sections,
    draftSections: sections,
  } as unknown as PageDocument;
}
