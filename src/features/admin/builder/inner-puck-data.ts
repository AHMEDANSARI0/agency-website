import type { Data } from "@puckeditor/core";
import type { PageDocument, PageSectionBlock } from "@/types/content";
import { builderPropsToConfig } from "@/features/admin/builder/puck-data";
import type { BuilderFieldSpec } from "@/features/admin/builder/builder-sections";
import {
  INNER_BANNER_FIELDS,
  innerContentKeys,
  innerHeaderFields,
  innerHideableKeys,
} from "@/features/inner-pages/inner-page-fields";
import { HIDDEN_TEXTS_KEY, hiddenTextKeys } from "@/features/pages/hidden-texts";
import type { InnerBuilderSlug } from "@/features/inner-pages/inner-page-slugs";
import {
  CONTENT_BLOCK_TYPE,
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
  /** Phase 48: what the header shows with no edits (small label, big word, buttons). */
  header?: {
    badge: string;
    watermark: string;
    buttons: { label: string; href: string }[];
  };
  /** Phase 48: what the closing banner shows with no edits. */
  banner?: {
    eyebrow: string;
    primaryLabel: string;
    primaryHref: string;
    secondaryLabel: string;
    secondaryHref: string;
  };
}

const HEADER_BUTTON_KEYS = ["ctaLabel", "ctaHref", "secondaryCtaLabel", "secondaryCtaHref"] as const;

/** Header button fields as the page shows them (saved custom buttons, else the standard ones). */
function headerButtonProps(config: Record<string, unknown>, defaults: InnerBuilderDefaults): Record<string, string> {
  const custom = str(config.ctaLabel).trim() || str(config.secondaryCtaLabel).trim();
  if (custom) {
    return Object.fromEntries(HEADER_BUTTON_KEYS.map((k) => [k, str(config[k])]));
  }
  const std = defaults.header?.buttons ?? [];
  return {
    ctaLabel: std[0]?.label ?? "",
    ctaHref: std[0]?.href ?? "",
    secondaryCtaLabel: std[1]?.label ?? "",
    secondaryCtaHref: std[1]?.href ?? "",
  };
}

/**
 * Header buttons to store: nothing while they equal the standard buttons
 * (the page keeps following them), otherwise all four values (an empty text
 * = that button removed). Both texts empty = no header buttons.
 */
function headerButtonConfig(props: Record<string, unknown>, defaults: InnerBuilderDefaults): Record<string, unknown> {
  const std = defaults.header?.buttons ?? [];
  const val = (k: string) => str(props[k]).trim();
  if (!defaults.header && !HEADER_BUTTON_KEYS.some((k) => val(k))) return {};
  const same =
    val("ctaLabel") === (std[0]?.label ?? "").trim() &&
    val("ctaHref") === (std[0]?.href ?? "").trim() &&
    val("secondaryCtaLabel") === (std[1]?.label ?? "").trim() &&
    val("secondaryCtaHref") === (std[1]?.href ?? "").trim();
  if (same) return {};
  if (!val("ctaLabel") && !val("secondaryCtaLabel")) return { hideHeaderButtons: true };
  return Object.fromEntries(HEADER_BUTTON_KEYS.map((k) => [k, val(k)]));
}

/** A text field: stored value, "" when hidden, else the default. */
function shownText(config: Record<string, unknown>, hidden: Set<string>, key: string, def: string): string {
  const v = str(config[key]).trim();
  if (v) return v;
  return hidden.has(key) ? "" : def;
}

/**
 * A text field to store: nothing when it equals the default, the key in
 * `hidden` when the owner emptied a non-empty default, else the value.
 */
function storeText(out: Record<string, unknown>, hidden: string[], key: string, value: unknown, def: string) {
  const v = str(value).trim();
  if (v === def.trim()) return;
  if (!v) {
    if (def.trim()) hidden.push(key);
    return;
  }
  out[key] = v;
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
  const ctaConfig = isRecord(cta?.config) ? cta.config : {};
  const heroHidden = new Set(hiddenTextKeys(heroConfig));
  const ctaHidden = new Set(hiddenTextKeys(ctaConfig));
  const hideable = new Set(innerHideableKeys(defaults.slug));

  const content: Record<string, unknown> = { id: INNER_CONTENT_ID };
  for (const key of innerContentKeys(defaults.slug)) {
    const stored = heroConfig[key];
    if (key === "innerCards") {
      content[key] = structuredClone(hasUsableCards(stored) ? stored : defaults.content[key] ?? []);
    } else if (hideable.has(key)) {
      // Phase 48: hidden = empty field; an old blank value shows what the page shows (the default).
      content[key] = shownText(heroConfig, heroHidden, key, str(defaults.content[key]));
    } else {
      content[key] = structuredClone(stored !== undefined ? stored : defaults.content[key]);
    }
    if (content[key] === undefined) delete content[key];
  }
  const header = defaults.header;
  const banner = defaults.banner;

  const items: Data["content"] = [
    {
      type: "hero",
      props: {
        ...pick(heroConfig, INNER_HEADER_KEYS),
        ...(header
          ? {
              badgeLabel: shownText(heroConfig, heroHidden, "badgeLabel", header.badge),
              watermarkLabel: shownText(heroConfig, heroHidden, "watermarkLabel", header.watermark),
              ...headerButtonProps(heroConfig, defaults),
            }
          : {}),
        id: hero?.id || `sec_${defaults.slug}_hero`,
        title: hero?.title?.trim() || defaults.headerTitle,
        subtitle: hero?.subtitle?.trim() || (heroHidden.has("subtitle") ? "" : defaults.headerDescription),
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
        ...pick(ctaConfig, INNER_BANNER_KEYS),
        ...(banner
          ? {
              badgeLabel: shownText(ctaConfig, ctaHidden, "badgeLabel", banner.eyebrow),
              ctaLabel: shownText(ctaConfig, ctaHidden, "ctaLabel", banner.primaryLabel),
              ctaHref: str(ctaConfig.ctaHref).trim() || banner.primaryHref,
              secondaryCtaLabel: shownText(ctaConfig, ctaHidden, "secondaryCtaLabel", banner.secondaryLabel),
              secondaryCtaHref: str(ctaConfig.secondaryCtaHref).trim() || banner.secondaryHref,
            }
          : {}),
        id: cta?.id || `sec_${defaults.slug}_cta`,
        title: cta?.title?.trim() || defaults.bannerTitle,
        subtitle: cta?.subtitle?.trim() || (ctaHidden.has("subtitle") ? "" : defaults.bannerDescription),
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
function changedContent(
  props: Record<string, unknown>,
  defaults: InnerBuilderDefaults,
  hidden: string[]
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const hideable = new Set(innerHideableKeys(defaults.slug));
  for (const key of innerContentKeys(defaults.slug)) {
    const value = props[key];
    if (value === undefined) continue;
    if (hideable.has(key)) {
      // Phase 48: an emptied text is hidden on the live page (not the default again).
      storeText(out, hidden, key, value, str(defaults.content[key]));
      continue;
    }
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
  const heroHidden: string[] = [];
  const headerConfig = pick(builderPropsToConfig(headerProps), INNER_HEADER_KEYS);
  if (defaults.header) {
    // Phase 48: the header opens with what the page shows — store only real edits.
    for (const k of ["badgeLabel", "watermarkLabel", ...HEADER_BUTTON_KEYS]) delete headerConfig[k];
    storeText(headerConfig, heroHidden, "badgeLabel", headerProps.badgeLabel, defaults.header.badge);
    storeText(headerConfig, heroHidden, "watermarkLabel", headerProps.watermarkLabel, defaults.header.watermark);
    Object.assign(headerConfig, headerButtonConfig(headerProps, defaults), headerProps.hideHeaderButtons === true ? { hideHeaderButtons: true } : {});
  }
  const contentConfig = changedContent(propsOf(INNER_CONTENT_TYPE), defaults, heroHidden);
  const heroTitle = str(headerProps.title).trim() || defaults.headerTitle;
  const heroSubtitle = effectiveHeaderSubtitle(headerProps.subtitle, defaults, currentHeaderDefault);
  if (defaults.header && !str(headerProps.subtitle).trim() && (currentHeaderDefault.trim() || defaults.headerDescription.trim())) {
    heroHidden.push("subtitle");
  }
  const heroConfig: Record<string, unknown> = {
    ...withoutKeys(prevHero?.config, [...INNER_HEADER_KEYS, ...contentKeys, HIDDEN_TEXTS_KEY]),
    ...headerConfig,
    ...contentConfig,
    ...(heroHidden.length ? { [HIDDEN_TEXTS_KEY]: Array.from(new Set(heroHidden)) } : {}),
  };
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
        // Phase 47: text and content blocks may have no heading (never a made-up one on the live site).
        title: str(props.title).trim(),
        ...(subtitle.trim() ? { subtitle } : {}),
        isVisible: props.visible !== false,
        order: 0,
        config: { ...builderPropsToConfig(props), ...(blockKind ? { block: blockKind } : {}) },
      });
    });

  // Closing banner.
  const bannerProps = propsOf("cta_banner");
  const bannerHidden: string[] = [];
  const bannerFields = pick(builderPropsToConfig(bannerProps), INNER_BANNER_KEYS);
  if (defaults.banner) {
    // Phase 48: the banner opens with what the page shows — store only real edits.
    const b = defaults.banner;
    for (const k of INNER_BANNER_KEYS) delete bannerFields[k];
    storeText(bannerFields, bannerHidden, "badgeLabel", bannerProps.badgeLabel, b.eyebrow);
    storeText(bannerFields, bannerHidden, "ctaLabel", bannerProps.ctaLabel, b.primaryLabel);
    storeText(bannerFields, bannerHidden, "secondaryCtaLabel", bannerProps.secondaryCtaLabel, b.secondaryLabel);
    const href = (k: string, def: string) => {
      const v = str(bannerProps[k]).trim();
      if (v && v !== def.trim()) bannerFields[k] = v;
    };
    href("ctaHref", b.primaryHref);
    href("secondaryCtaHref", b.secondaryHref);
  }
  const bannerTitle = str(bannerProps.title).trim() || defaults.bannerTitle;
  const bannerSubtitleRaw = str(bannerProps.subtitle).trim();
  const bannerSubtitle =
    bannerSubtitleRaw && bannerSubtitleRaw !== defaults.bannerDescription.trim() ? bannerSubtitleRaw : undefined;
  if (defaults.banner && !bannerSubtitleRaw && defaults.bannerDescription.trim()) bannerHidden.push("subtitle");
  const bannerConfig: Record<string, unknown> = {
    ...withoutKeys(prevCta?.config, [...INNER_BANNER_KEYS, HIDDEN_TEXTS_KEY]),
    ...bannerFields,
    ...(bannerHidden.length ? { [HIDDEN_TEXTS_KEY]: bannerHidden } : {}),
  };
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
