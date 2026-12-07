import type { PinnedHeroProps } from "@/components/sections/PinnedHero";
import {
  HOME_SECTION_DEFAULTS,
  resolveHomeTitle,
  resolvePartnerItems,
} from "@/features/home/home-defaults";
import type { PageSectionBlock, SiteSettings } from "@/types/content";
import { visibleProjectCards } from "@/features/home/project-cards";

/**
 * Pure CMS-config -> component-props resolvers for the home page sections.
 *
 * Each function maps one PageSectionBlock (as saved by the Page Builder) to the
 * props of the component that renders it, including the legacy-seed fallbacks
 * that upgrade old default copy to the current editorial defaults. Keeping them
 * here makes `src/app/(website)/page.tsx` a thin, readable section orchestrator
 * and lets these rules be unit-tested without rendering.
 */

type SectionConfig = Record<string, unknown>;

const configOf = (section: PageSectionBlock): SectionConfig => section.config ?? {};

/** `value` when it is a string (blank allowed), otherwise undefined. */
export function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/** `value` when it is a string, otherwise `fallback`. */
export function stringOr<T>(value: unknown, fallback: T): string | T {
  return typeof value === "string" ? value : fallback;
}

/** `value` (untrimmed) when it is a non-blank string, otherwise `fallback`. */
export function nonBlankStringOr<T>(value: unknown, fallback: T): string | T {
  return typeof value === "string" && value.trim() ? value : fallback;
}

/** Admin title unless it is blank or still the raw section type placeholder. */
export function customTitleOr(section: PageSectionBlock, fallback: string): string {
  return section.title?.trim() && section.title !== section.type ? section.title : fallback;
}

/** Trimmed admin subtitle, or `fallback` when blank. */
export function customSubtitleOr(section: PageSectionBlock, fallback: string): string {
  return section.subtitle?.trim() || fallback;
}

/** Subtitle unless blank or equal to a retired seed default, otherwise `fallback`. */
function subtitleUnlessLegacy<T>(section: PageSectionBlock, legacy: string, fallback: T): string | T {
  return !section.subtitle?.trim() || section.subtitle.trim() === legacy
    ? fallback
    : section.subtitle;
}

export const LEGACY_HERO_SUBTITLE =
  "AI workflows that answer every lead, update your CRM and alert your team, with a person approving the important steps.";

/**
 * The same hero text/CTA resolution the server render uses, for the live
 * theme-editor preview — otherwise legacy seed values (e.g. the old seed
 * headline) show in the editor while visitors see the defaults.
 */
export function resolveHeroPreviewText(section: {
  title?: string;
  subtitle?: string;
  config?: Record<string, unknown>;
}) {
  const defaults = HOME_SECTION_DEFAULTS.hero;
  const block = section as PageSectionBlock;
  const rawCtaLabel =
    typeof section.config?.ctaLabel === "string" ? section.config.ctaLabel.trim() : "";
  const rawCtaHref =
    typeof section.config?.ctaHref === "string" ? section.config.ctaHref.trim() : "";
  return {
    headline: resolveHomeTitle(block, "hero", defaults.title),
    subtitle: subtitleUnlessLegacy(block, LEGACY_HERO_SUBTITLE, defaults.subtitle),
    ctaLabel:
      !rawCtaLabel || rawCtaLabel === "Book a free workflow review" ? defaults.ctaLabel : rawCtaLabel,
    ctaHref: !rawCtaHref || rawCtaHref === "/contact?intent=call" ? defaults.ctaHref : rawCtaHref,
  };
}

export function resolveHeroProps(
  section: PageSectionBlock,
  settings: SiteSettings,
  orderedSections: readonly PageSectionBlock[]
): PinnedHeroProps {
  const defaults = HOME_SECTION_DEFAULTS.hero;
  const rawCtaLabel =
    typeof section.config?.ctaLabel === "string" ? section.config.ctaLabel.trim() : "";
  const rawCtaHref =
    typeof section.config?.ctaHref === "string" ? section.config.ctaHref.trim() : "";
  const secondaryLabel =
    typeof section.config?.secondaryCtaLabel === "string" &&
    section.config.secondaryCtaLabel.trim()
      ? section.config.secondaryCtaLabel.trim()
      : settings.secondaryCtaLabel === "See live demo"
        ? defaults.videoPillLabel
        : settings.secondaryCtaLabel;
  const trustSection = orderedSections.find((s) => s.type === "trust_strip");

  return {
    companyName: settings.companyName,
    tagline: settings.tagline,
    primaryCtaLabel:
      !rawCtaLabel || rawCtaLabel === "Book a free workflow review"
        ? defaults.ctaLabel
        : rawCtaLabel,
    primaryCtaHref:
      !rawCtaHref || rawCtaHref === "/contact?intent=call" ? defaults.ctaHref : rawCtaHref,
    secondaryCtaLabel: secondaryLabel,
    secondaryCtaHref: settings.secondaryCtaHref,
    headlineOverride: resolveHomeTitle(section, "hero", defaults.title),
    subtitleOverride: subtitleUnlessLegacy(section, LEGACY_HERO_SUBTITLE, defaults.subtitle),
    partnerItems: trustSection ? resolvePartnerItems(trustSection.config ?? {}) : undefined,
    heroCanvas: section.config?.heroCanvas as Record<string, unknown> | undefined,
  };
}

export function resolveTrustStripProps(section: PageSectionBlock) {
  const cfg = configOf(section);
  const defaults = HOME_SECTION_DEFAULTS.trust_strip;
  return {
    partners: resolvePartnerItems(cfg),
    marqueeText: resolveHomeTitle(section, "trust_strip", defaults.title),
    marqueeImageUrl: optionalString(cfg.marqueeImageUrl),
    showBentoGrid: cfg.showBentoGrid !== false,
    bentoLeftImageUrl: optionalString(cfg.bentoLeftImageUrl),
    bentoCenterImageUrl: optionalString(cfg.bentoCenterImageUrl),
    centerBrandLabel: optionalString(cfg.centerBrandLabel),
    videoCtaLabel: nonBlankStringOr(cfg.videoCtaLabel, defaults.videoCtaLabel),
    videoCtaHref: nonBlankStringOr(cfg.videoCtaHref, defaults.videoCtaHref),
    stat1Value: nonBlankStringOr(cfg.stat1Value, defaults.stat1Value),
    stat1Label: nonBlankStringOr(cfg.stat1Label, defaults.stat1Label),
    stat2Value: nonBlankStringOr(cfg.stat2Value, defaults.stat2Value),
    stat2Label: nonBlankStringOr(cfg.stat2Label, defaults.stat2Label),
    watermarkLabel: optionalString(cfg.watermarkLabel),
  };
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

export function resolveFeatureBannerProps(section: PageSectionBlock) {
  const cfg = configOf(section);
  const defaults = HOME_SECTION_DEFAULTS.featureBanner;
  return {
    title: resolveHomeTitle(section, "interactive_demos_preview", defaults.title),
    subtitle: subtitleUnlessLegacy(
      section,
      "Test deterministic scoring and edge-case escalation right in your browser before booking a review.",
      defaults.subtitle
    ),
    bannerImageUrl: optionalString(cfg.bannerImageUrl),
    ctaLabel: stringOr(cfg.ctaLabel, defaults.ctaLabel),
    ctaHref: stringOr(cfg.ctaHref, defaults.ctaHref),
  };
}

const LEGACY_TEAM_TITLES = new Set([
  "how_it_works",
  "4-Phase Delivery Process",
  "Four-Phase Delivery Process",
  "How We Scope, Build, and Hand Over",
]);

export function resolveTeamShowcaseProps(section: PageSectionBlock) {
  const cfg = configOf(section);
  const defaults = HOME_SECTION_DEFAULTS.team;
  const rawTitle = section.title?.trim() || "";
  const subtitle = section.subtitle;
  return {
    title: !rawTitle || LEGACY_TEAM_TITLES.has(rawTitle) ? defaults.title : section.title,
    eyebrow: stringOr(cfg.badgeLabel, defaults.badgeLabel),
    ctaLabel: stringOr(cfg.ctaLabel, defaults.ctaLabel),
    ctaHref: stringOr(cfg.ctaHref, defaults.ctaHref),
    counterValueOverride:
      typeof cfg.counterValue === "number" ? cfg.counterValue : defaults.counterValue,
    counterLabelOverride: stringOr(cfg.counterLabel, defaults.counterLabel),
    description:
      !subtitle?.trim() ||
      subtitle.includes("Written scope before kickoff") ||
      subtitle.includes("Every system is scoped")
        ? undefined
        : subtitle,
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

export function resolveStandaloneCtaContent(section: PageSectionBlock, settings: SiteSettings) {
  const rawLabel = section.config?.ctaLabel;
  const rawHref = section.config?.ctaHref;
  return {
    title:
      section.title?.trim() ||
      "Start with one bottleneck. Leave with a clear, written automation plan.",
    subtitle:
      section.subtitle?.trim() ||
      "Walk us through where enquiries, support threads, or handoffs slow your team down. You will receive honest architectural guidance — whether we build together or not.",
    ctaLabel:
      typeof rawLabel === "string" && rawLabel.trim() ? rawLabel.trim() : settings.primaryCtaLabel,
    ctaHref:
      typeof rawHref === "string" && rawHref.trim() ? rawHref.trim() : settings.primaryCtaHref,
  };
}

/** "14" / "Oct 2026" for dated blog rows; numbered "Guide" fallback when undated or invalid. */
export function formatBlogRowDate(publishedAt: string | null | undefined, index: number) {
  const parsed = publishedAt ? new Date(publishedAt) : null;
  const valid = parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
  return {
    dayLabel: valid ? String(valid.getUTCDate()).padStart(2, "0") : `0${index + 1}`,
    monthYearLabel: valid
      ? valid.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" })
      : "Guide",
  };
}
