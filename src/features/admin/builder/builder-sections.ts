import type { PageSectionType } from "@/types/content";
import { CUSTOM_PAGE_SECTION_TYPES } from "@/features/pages/custom-pages";
import type { BuilderPageKind } from "@/features/admin/builder/puck-data";
import type { ContentBlockItemField } from "@/features/content-blocks/content-blocks";

/**
 * Phase 36 — what the page builder offers for each section: its name in the
 * "Add section" drawer and the settings shown in the right-hand panel.
 *
 * Every `key` here is a section-config key the pages API already keeps when it
 * saves (see /api/admin/pages + section-config-extras) — the builder test
 * checks this, so nothing typed in the builder is silently dropped on save.
 */

export type BuilderFieldSpec =
  | { key: string; kind: "text" | "textarea" | "link"; label: string; placeholder?: string }
  | { key: string; kind: "number"; label: string; placeholder?: string; min: number; max: number }
  | { key: string; kind: "toggle"; label: string; defaultValue: boolean }
  | { key: string; kind: "select"; label: string; options: { value: string; label: string }[]; defaultValue: string }
  | { key: string; kind: "image"; label: string }
  | { key: string; kind: "partners" | "capabilities" | "projectCards" | "socialLinks"; label: string }
  | { key: string; kind: "cards"; label: string; tagLabel?: string; bullets?: boolean }
  | {
      /** Phase 41: the items of a content block (cards, steps, logos, files…). */
      key: string;
      kind: "items";
      label: string;
      itemName: string;
      max: number;
      itemFields: Partial<Record<ContentBlockItemField, string>>;
    }
  | {
      key: `_note_${string}`;
      kind: "note";
      label: string;
      text: string;
      href?: string;
      linkLabel?: string;
      /** Phase 37: renders as a group heading inside a long settings panel. */
      heading?: boolean;
    };

export interface BuilderSectionSpec {
  type: PageSectionType;
  label: string;
  description: string;
  titleLabel: string;
  subtitleLabel: string;
  fields: BuilderFieldSpec[];
}

const cta = (labelPh: string, hrefPh: string, what = "Button"): BuilderFieldSpec[] => [
  { key: "ctaLabel", kind: "text", label: `${what} text`, placeholder: labelPh },
  { key: "ctaHref", kind: "link", label: `${what} link`, placeholder: hrefPh },
];
const badge = (ph: string): BuilderFieldSpec => ({ key: "badgeLabel", kind: "text", label: "Small label above heading", placeholder: ph });
const note = (id: string, text: string, href?: string, linkLabel?: string): BuilderFieldSpec => ({
  key: `_note_${id}` as `_note_${string}`,
  kind: "note",
  label: "Note",
  text,
  ...(href ? { href, linkLabel } : {}),
});

/** Classic home sections (the public "/" route). */
export const HOME_BUILDER_SECTIONS: BuilderSectionSpec[] = [
  {
    type: "hero",
    label: "Hero — big headline",
    description: "Wave headline, video pills and the two main buttons.",
    titleLabel: "Headline",
    subtitleLabel: "Intro text",
    fields: [
      ...cta("Discover", "/services", "Main button"),
      { key: "secondaryCtaLabel", kind: "text", label: "Video button text", placeholder: "Explore demos" },
      { key: "secondaryCtaHref", kind: "link", label: "Video button link (when no video)", placeholder: "/demos" },
      note("hero", "Hero artwork, the pop-up video and the wave lines are edited in Theme editor → Hero studio.", "/admin/editor?page=home", "Open Hero studio"),
    ],
  },
  {
    type: "trust_strip",
    label: "Partner strip & highlights",
    description: "Partner logos, moving ribbon and the 3-card grid.",
    titleLabel: "Heading",
    subtitleLabel: "Text under heading",
    fields: [
      { key: "partnerItems", kind: "partners", label: "Partner logos (empty = default logos)" },
      { key: "watermarkLabel", kind: "text", label: "Moving ribbon text", placeholder: "Montolab" },
      { key: "marqueeImageUrl", kind: "image", label: "Ribbon image" },
      { key: "showBentoGrid", kind: "toggle", label: "Show the 3-card grid", defaultValue: true },
      { key: "bentoLeftImageUrl", kind: "image", label: "Left card image" },
      { key: "bentoCenterImageUrl", kind: "image", label: "Centre card image" },
      { key: "centerBrandLabel", kind: "text", label: "Centre card title", placeholder: "Montolab" },
      { key: "stat1Value", kind: "text", label: "Number 1", placeholder: "100%" },
      { key: "stat1Label", kind: "text", label: "Number 1 label", placeholder: "Client-owned credentials & SOPs" },
      { key: "stat2Value", kind: "text", label: "Number 2", placeholder: "4" },
      { key: "stat2Label", kind: "text", label: "Number 2 label", placeholder: "Structured delivery phases" },
      { key: "videoCtaLabel", kind: "text", label: "Card button text", placeholder: "Explore demos" },
      { key: "videoCtaHref", kind: "link", label: "Card button link", placeholder: "/demos" },
    ],
  },
  {
    type: "problems_outcomes",
    label: "About & capabilities",
    description: "Editorial about text with 4 capability columns.",
    titleLabel: "Heading",
    subtitleLabel: "First paragraph",
    fields: [
      badge("/ about /"),
      { key: "secondParagraph", kind: "textarea", label: "Second paragraph" },
      ...cta("Explore more", "/about"),
      { key: "integrationsHeading", kind: "textarea", label: "Capabilities heading" },
      { key: "capabilities", kind: "capabilities", label: "Capability columns (empty = from Services)" },
    ],
  },
  {
    type: "flagship_systems",
    label: "Services list",
    description: "Numbered service rows with hover reveal.",
    titleLabel: "Heading",
    subtitleLabel: "Text under heading",
    fields: [
      badge("/ services /"),
      ...cta("Explore more", "/services"),
      note("services", "The service rows come from Content → Services.", "/admin/content/services", "Edit services"),
    ],
  },
  {
    type: "interactive_demos_preview",
    label: "Feature banner",
    description: "Full-width image banner with a button.",
    titleLabel: "Heading",
    subtitleLabel: "Text under heading",
    fields: [
      { key: "bannerImageUrl", kind: "image", label: "Banner image" },
      ...cta("Optional button", "/demos"),
      { key: "showSandboxWidget", kind: "toggle", label: "Also show the Lead Scorer demo", defaultValue: false },
    ],
  },
  {
    type: "case_studies_highlight",
    label: "Projects showcase",
    description: "Dark island with project cards and a counter.",
    titleLabel: "Heading",
    subtitleLabel: "Text under heading",
    fields: [
      badge("/ projects /"),
      ...cta("Explore more", "/case-studies"),
      { key: "counterValue", kind: "number", label: "Counter number", placeholder: "4", min: 0, max: 9999 },
      { key: "counterLabel", kind: "text", label: "Counter label", placeholder: "Core workflow domains" },
      { key: "hoverImageUrl", kind: "image", label: "Hover background image" },
      { key: "projectCards", kind: "projectCards", label: "Project cards (empty = from Case studies)" },
    ],
  },
  {
    type: "how_it_works",
    label: "Team (or process)",
    description: "Team masonry from Content → Team, or the 4-step process.",
    titleLabel: "Heading",
    subtitleLabel: "Text under heading",
    fields: [
      {
        key: "displayMode",
        kind: "select",
        label: "Show",
        defaultValue: "team",
        options: [
          { value: "team", label: "Team members" },
          { value: "process", label: "4-step process" },
        ],
      },
      badge("/ team /"),
      ...cta("More about", "/team"),
      { key: "counterValue", kind: "number", label: "Counter number", placeholder: "1", min: 0, max: 9999 },
      { key: "counterLabel", kind: "text", label: "Counter label", placeholder: "Founder-led architecture practice" },
    ],
  },
  {
    type: "faq_section",
    label: "Blog (or FAQ)",
    description: "Latest articles island, or the FAQ accordion.",
    titleLabel: "Heading",
    subtitleLabel: "Text under heading",
    fields: [
      {
        key: "displayMode",
        kind: "select",
        label: "Show",
        defaultValue: "blog",
        options: [
          { value: "blog", label: "Latest blog articles" },
          { value: "faq", label: "FAQ accordion" },
        ],
      },
      badge("/ blog /"),
      ...cta("More articles", "/blog"),
      { key: "faqEyebrow", kind: "text", label: "FAQ mode: small label", placeholder: "/ faq /" },
      { key: "faqSecondaryLabel", kind: "text", label: "FAQ mode: second button text", placeholder: "All FAQs" },
      { key: "faqSecondaryHref", kind: "link", label: "FAQ mode: second button link", placeholder: "/faq" },
      { key: "showFaqEmailNote", kind: "toggle", label: "FAQ mode: show the email note", defaultValue: true },
    ],
  },
  {
    type: "cta_banner",
    label: "Closing banner",
    description: "Dark call-to-action card above the footer.",
    titleLabel: "Heading",
    subtitleLabel: "Text under heading",
    fields: [
      { key: "showStandaloneCta", kind: "toggle", label: "Show this banner on the home page", defaultValue: false },
      ...cta("Book a call", "/contact"),
    ],
  },
  {
    type: "roi_framing",
    label: "Pricing tiers",
    description: "Pricing cards from Site settings → Pricing.",
    titleLabel: "Heading",
    subtitleLabel: "Text under heading",
    fields: [note("pricing", "Prices and plans are edited in Site settings → Pricing.", "/admin/settings", "Open Site settings")],
  },
  { type: "services_overview", label: "Practice pillars", description: "Capability grid of the 5 practice pillars.", titleLabel: "Heading", subtitleLabel: "Text under heading", fields: [] },
  { type: "workflow_demo", label: "Integration diagram", description: "Interactive CRM / inbox / webhook diagram.", titleLabel: "Heading", subtitleLabel: "Text under heading", fields: [] },
  { type: "industry_use_cases", label: "Industry cards", description: "Who-we-help cards.", titleLabel: "Heading", subtitleLabel: "Text under heading", fields: [] },
  { type: "architecture_governance", label: "Governance", description: "Approvals, audit logs and fallbacks.", titleLabel: "Heading", subtitleLabel: "Text under heading", fields: [] },
  {
    type: "founder_intro",
    label: "Founder",
    description: "Founder profile with client quotes.",
    titleLabel: "Heading",
    subtitleLabel: "Text under heading",
    fields: [note("founder", "Profile and photo come from Content → Team (the founder).", "/admin/content/team", "Edit team")],
  },
  {
    type: "insights_preview",
    label: "Latest articles",
    description: "Recent published blog posts.",
    titleLabel: "Heading",
    subtitleLabel: "Text under heading",
    fields: [note("blog", "Articles come from Content → Blog posts.", "/admin/content/blog", "Edit blog")],
  },
  {
    type: "team_preview",
    label: "Team members",
    description: "Published team members with photos.",
    titleLabel: "Heading",
    subtitleLabel: "Text under heading",
    fields: [note("team", "Members come from Content → Team.", "/admin/content/team", "Edit team")],
  },
  {
    type: "testimonials",
    label: "Client feedback",
    description: "Approved client quotes.",
    titleLabel: "Heading",
    subtitleLabel: "Text under heading",
    fields: [note("testimonials", "Quotes come from Content → Testimonials.", "/admin/content/testimonials", "Edit testimonials")],
  },
  {
    type: "rich_text",
    label: "Text block",
    description: "Your own text: headings, paragraphs, lists.",
    titleLabel: "Heading",
    subtitleLabel: "Text under heading",
    fields: [
      { key: "markdown", kind: "textarea", label: "Text (## heading, - list item, > quote)" },
      ...cta("Optional button", "/contact"),
    ],
  },
];

const CUSTOM_OVERRIDES: Partial<Record<PageSectionType, Partial<BuilderSectionSpec>>> = {
  hero: {
    label: "Page banner",
    description: "Page title banner with breadcrumb and buttons.",
    titleLabel: "Page heading",
    subtitleLabel: "Text under heading",
    fields: [
      badge("/ our work /"),
      {
        key: "bannerVariant",
        kind: "select",
        label: "Banner style",
        defaultValue: "editorial",
        options: [
          { value: "editorial", label: "Light (text only)" },
          { value: "image", label: "Dark with image" },
        ],
      },
      { key: "bannerImageUrl", kind: "image", label: "Banner image (dark style)" },
      { key: "watermarkLabel", kind: "text", label: "Big background word", placeholder: "Projects" },
      ...cta("Book a call", "/contact", "Main button"),
      { key: "secondaryCtaLabel", kind: "text", label: "Second button text", placeholder: "See live demo" },
      { key: "secondaryCtaHref", kind: "link", label: "Second button link", placeholder: "/demos" },
      { key: "hideHeaderButtons", kind: "toggle", label: "Hide the buttons", defaultValue: false },
    ],
  },
  case_studies_highlight: {
    fields: [
      badge("/ projects /"),
      ...cta("Explore more", "/case-studies"),
      { key: "counterValue", kind: "number", label: "Counter number", placeholder: "4", min: 0, max: 9999 },
      { key: "counterLabel", kind: "text", label: "Counter label", placeholder: "Core workflow domains" },
      { key: "hoverImageUrl", kind: "image", label: "Hover background image" },
      { key: "projectCards", kind: "projectCards", label: "Project cards (empty = from Case studies)" },
    ],
  },
  faq_section: {
    label: "FAQs",
    description: "FAQ accordion from Content → FAQs.",
    fields: [
      { key: "faqEyebrow", kind: "text", label: "Small label", placeholder: "/ faq /" },
      { key: "faqSecondaryLabel", kind: "text", label: "Second button text", placeholder: "All FAQs" },
      { key: "faqSecondaryHref", kind: "link", label: "Second button link", placeholder: "/faq" },
      { key: "showFaqEmailNote", kind: "toggle", label: "Show the email note", defaultValue: true },
    ],
  },
  cta_banner: {
    fields: [
      ...cta("Book a call", "/contact", "Main button"),
      { key: "secondaryCtaLabel", kind: "text", label: "Second button text", placeholder: "See live demo" },
      { key: "secondaryCtaHref", kind: "link", label: "Second button link", placeholder: "/demos" },
    ],
  },
};

/** Section specs offered for a page kind (custom pages: only the types they render). */
export function builderSectionsFor(kind: BuilderPageKind): BuilderSectionSpec[] {
  if (kind === "home") return HOME_BUILDER_SECTIONS;
  if (kind === "inner") {
    // Phase 37: inner pages only add text blocks (header, content and banner are fixed).
    return HOME_BUILDER_SECTIONS.filter((s) => s.type === "rich_text");
  }
  return CUSTOM_PAGE_SECTION_TYPES.map((type) => {
    const base = HOME_BUILDER_SECTIONS.find((s) => s.type === type);
    if (!base) throw new Error(`No builder spec for ${type}`);
    return { ...base, ...(CUSTOM_OVERRIDES[type] ?? {}) };
  });
}

/** Drawer groups. */
export const HOME_CORE_TYPES: PageSectionType[] = [
  "hero",
  "trust_strip",
  "problems_outcomes",
  "flagship_systems",
  "interactive_demos_preview",
  "case_studies_highlight",
  "how_it_works",
  "faq_section",
  "cta_banner",
];

/** Names of the fixed items on a built-in inner page (Phase 37). */
export const INNER_ITEM_LABELS: Record<string, string> = {
  hero: "Page header",
  inner_content: "Page content",
  rich_text: "Text block",
  cta_banner: "Closing banner",
};

export function sectionLabels(kind: BuilderPageKind): Record<string, string> {
  if (kind === "inner") return { ...INNER_ITEM_LABELS };
  return Object.fromEntries(builderSectionsFor(kind).map((s) => [s.type, s.label]));
}
