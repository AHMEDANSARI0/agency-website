import { HOME_SECTION_DEFAULTS, resolveHomeTitle } from "@/features/home/home-defaults";
import type { PageSectionBlock } from "@/types/content";
import { visibleProjectCards } from "@/features/home/project-cards";

/**
 * Pure CMS-config -> component-props resolvers for the sections a page built
 * in Admin → Pages can hold (Phase 45: the Classic home resolvers were removed).
 *
 * Each function maps one PageSectionBlock (as saved by the Page Builder) to the
 * props of the component that renders it, including the legacy-seed fallbacks
 * that upgrade old default copy to the current editorial defaults. Keeping them
 * here keeps the section views thin and readable
 * and lets these rules be unit-tested without rendering.
 */

type SectionConfig = Record<string, unknown>;

const configOf = (section: PageSectionBlock): SectionConfig => section.config ?? {};

/** `value` when it is a string (blank allowed), otherwise undefined. */
function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/** `value` when it is a string, otherwise `fallback`. */
function stringOr<T>(value: unknown, fallback: T): string | T {
  return typeof value === "string" ? value : fallback;
}

/** `value` (untrimmed) when it is a non-blank string, otherwise `fallback`. */
function nonBlankStringOr<T>(value: unknown, fallback: T): string | T {
  return typeof value === "string" && value.trim() ? value : fallback;
}

/** Subtitle unless blank or equal to a retired seed default, otherwise `fallback`. */
function subtitleUnlessLegacy<T>(section: PageSectionBlock, legacy: string, fallback: T): string | T {
  return !section.subtitle?.trim() || section.subtitle.trim() === legacy
    ? fallback
    : section.subtitle;
}


export function resolveWorkShowcaseProps(section: PageSectionBlock) {
  const cfg = configOf(section);
  const defaults = HOME_SECTION_DEFAULTS.projects;
  return {
    title: resolveHomeTitle(section, "case_studies_highlight", defaults.title),
    description: subtitleUnlessLegacy(
      section,
      "Explore honest concept architectures and direct founder-led delivery standards.",
      defaults.subtitle
    ),
    eyebrow: optionalString(cfg.badgeLabel),
    ctaLabel: optionalString(cfg.ctaLabel),
    ctaHref: optionalString(cfg.ctaHref),
    counterValueOverride:
      typeof cfg.counterValue === "number" ? cfg.counterValue : defaults.counterValue,
    counterLabelOverride: stringOr(cfg.counterLabel, defaults.counterLabel),
    hoverImageUrl: optionalString(cfg.hoverImageUrl),
    cards: visibleProjectCards(cfg.projectCards),
  };
}

/** Home FAQ accordion heading block (Admin → Pages → Home → FAQ, layout "FAQ Accordion"). */
export function resolveFaqHeadingProps(section: PageSectionBlock) {
  const cfg = configOf(section);
  return {
    title: section.title === section.type ? undefined : section.title,
    description: section.subtitle,
    eyebrow: optionalString(cfg.faqEyebrow),
    primaryLabel: optionalString(cfg.ctaLabel),
    primaryHref: optionalString(cfg.ctaHref),
    secondaryLabel: optionalString(cfg.faqSecondaryLabel),
    secondaryHref: optionalString(cfg.faqSecondaryHref),
    showEmailNote: cfg.showFaqEmailNote !== false,
  };
}

export function resolveServicesShowcaseProps(section: PageSectionBlock) {
  const cfg = configOf(section);
  const defaults = HOME_SECTION_DEFAULTS.services;
  return {
    title: resolveHomeTitle(section, "flagship_systems", defaults.title),
    description: subtitleUnlessLegacy(
      section,
      "Start with the workflow bottleneck costing your team the most time, or explore all 8 specialized systems.",
      ""
    ),
    eyebrow: stringOr(cfg.badgeLabel, defaults.badgeLabel),
    ctaLabel: stringOr(cfg.ctaLabel, defaults.ctaLabel),
    ctaHref: stringOr(cfg.ctaHref, defaults.ctaHref),
  };
}

const LEGACY_BLOG_TITLES = new Set([
  "faq_section",
  "Common Questions",
  "Frequently Asked Questions",
  "Insights on practical AI systems & intelligent operations",
]);

export function resolveBlogShowcaseProps(section: PageSectionBlock) {
  const cfg = configOf(section);
  const defaults = HOME_SECTION_DEFAULTS.blog;
  const rawTitle = section.title?.trim() || "";
  return {
    badgeLabel: nonBlankStringOr(cfg.badgeLabel, defaults.badgeLabel),
    title: !rawTitle || LEGACY_BLOG_TITLES.has(rawTitle) ? defaults.title : section.title,
    ctaLabel: nonBlankStringOr(cfg.ctaLabel, defaults.ctaLabel),
    ctaHref: nonBlankStringOr(cfg.ctaHref, defaults.ctaHref),
  };
}
