import type { PageSectionBlock } from "@/types/content";

/**
 * Built-in headings for the sections a page built in Admin → Pages can hold.
 * Phase 45: the Classic home defaults (hero, partner strip, about, feature
 * banner, team) were removed with the Classic home.
 */
const LEGACY_HOME_SEED_TITLES: Record<string, string> = {
  hero: "Automate the work. Accelerate the business.",
  trust_strip: "Trusted tools, connected into one workflow",
  problems_outcomes: "Replace repetitive work with measurable outcomes",
  flagship_systems: "Three Flagship Automation Services",
  interactive_demos_preview: "Interactive Lead Scorer Preview",
  case_studies_highlight: "Workflow Blueprints & Founder Accountability",
  how_it_works: "How We Scope, Build, and Hand Over",
  faq_section: "Frequently Asked Questions",
};

export const HOME_SECTION_DEFAULTS = {
  services: {
    badgeLabel: "/ core systems /",
    title: "Production workflow systems\nscoped around clear\noperational outcomes",
    ctaLabel: "View all services",
    ctaHref: "/services",
  },
  projects: {
    badgeLabel: "/ blueprints & work /",
    title: "Published architectures\nand verified workflow\nspecifications",
    subtitle:
      "Transparent reference blueprints and authorized deployments — zero fabricated client logos or unverified claims.",
    counterValue: 3,
    counterLabel: "Published architectures",
    ctaLabel: "Inspect blueprints",
    ctaHref: "/case-studies",
  },
  blog: {
    badgeLabel: "/ engineering notes /",
    title:
      "Practical playbooks on\ndeterministic workflows,\nguardrails & CRM ops",
    ctaLabel: "Read all guides",
    ctaHref: "/blog",
  },
} as const;

export function resolveHomeTitle(
  section: PageSectionBlock | undefined,
  key: keyof typeof LEGACY_HOME_SEED_TITLES,
  fallbackDefault: string
): string {
  const raw = section?.title?.trim() || "";
  if (
    !raw ||
    raw === key ||
    raw === LEGACY_HOME_SEED_TITLES[key] ||
    raw === "Insights on practical AI systems & intelligent operations"
  ) {
    return fallbackDefault;
  }
  return raw;
}
