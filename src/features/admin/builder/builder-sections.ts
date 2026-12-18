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
      /** Phase 47: grey example text per item field (never stored). */
      itemPlaceholders?: Partial<Record<ContentBlockItemField, string>>;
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

const plain = (titleLabel = "Heading", subtitleLabel = "Text under heading") => ({ titleLabel, subtitleLabel });

/**
 * Sections a page created in Admin → Pages can hold (and the text block an
 * inner page can add). Phase 45: the Classic home sections were removed — the
 * home page is edited in Theme editor → Home.
 */
export const PAGE_BUILDER_SECTIONS = {
  hero: {
    type: "hero",
    label: "Page banner",
    description: "Page title banner with breadcrumb and buttons.",
    ...plain("Page heading"),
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
  rich_text: {
    type: "rich_text",
    label: "Text block",
    description: "Your own text: headings, paragraphs, lists.",
    ...plain(),
    fields: [
      { key: "markdown", kind: "textarea", label: "Text (## heading, - list item, > quote)" },
      ...cta("Optional button", "/contact"),
    ],
  },
  case_studies_highlight: {
    type: "case_studies_highlight",
    label: "Projects showcase",
    description: "Dark island with project cards and a counter.",
    ...plain(),
    fields: [
      badge("/ projects /"),
      ...cta("Explore more", "/case-studies"),
      { key: "counterValue", kind: "number", label: "Counter number", placeholder: "4", min: 0, max: 9999 },
      { key: "counterLabel", kind: "text", label: "Counter label", placeholder: "Core workflow domains" },
      { key: "hoverImageUrl", kind: "image", label: "Hover background image" },
      { key: "projectCards", kind: "projectCards", label: "Project cards (empty = from Case studies)" },
    ],
  },
  flagship_systems: {
    type: "flagship_systems",
    label: "Services list",
    description: "Numbered service rows with hover reveal.",
    ...plain(),
    fields: [
      badge("/ services /"),
      ...cta("Explore more", "/services"),
      note("services", "The service rows come from Content → Services.", "/admin/content/services", "Edit services"),
    ],
  },
  insights_preview: {
    type: "insights_preview",
    label: "Latest articles",
    description: "Recent published blog posts.",
    ...plain(),
    fields: [note("blog", "Articles come from Content → Blog posts.", "/admin/content/blog", "Edit blog")],
  },
  faq_section: {
    type: "faq_section",
    label: "FAQs",
    description: "FAQ accordion from Content → FAQs.",
    ...plain(),
    fields: [
      { key: "faqEyebrow", kind: "text", label: "Small label", placeholder: "/ faq /" },
      { key: "faqSecondaryLabel", kind: "text", label: "Second button text", placeholder: "All FAQs" },
      { key: "faqSecondaryHref", kind: "link", label: "Second button link", placeholder: "/faq" },
      { key: "showFaqEmailNote", kind: "toggle", label: "Show the email note", defaultValue: true },
    ],
  },
  team_preview: {
    type: "team_preview",
    label: "Team members",
    description: "Published team members with photos.",
    ...plain(),
    fields: [note("team", "Members come from Content → Team.", "/admin/content/team", "Edit team")],
  },
  testimonials: {
    type: "testimonials",
    label: "Client feedback",
    description: "Approved client quotes.",
    ...plain(),
    fields: [note("testimonials", "Quotes come from Content → Testimonials.", "/admin/content/testimonials", "Edit testimonials")],
  },
  cta_banner: {
    type: "cta_banner",
    label: "Closing banner",
    description: "Dark call-to-action card above the footer.",
    ...plain(),
    fields: [
      ...cta("Book a call", "/contact", "Main button"),
      { key: "secondaryCtaLabel", kind: "text", label: "Second button text", placeholder: "See live demo" },
      { key: "secondaryCtaHref", kind: "link", label: "Second button link", placeholder: "/demos" },
    ],
  },
} satisfies Partial<Record<PageSectionType, BuilderSectionSpec>>;

/** Section specs offered for a page kind (custom pages: only the types they render). */
export function builderSectionsFor(kind: BuilderPageKind): BuilderSectionSpec[] {
  // Phase 37: inner pages only add text blocks (header, content and banner are fixed).
  if (kind === "inner") return [PAGE_BUILDER_SECTIONS.rich_text];
  const specs: Partial<Record<PageSectionType, BuilderSectionSpec>> = PAGE_BUILDER_SECTIONS;
  return CUSTOM_PAGE_SECTION_TYPES.map((type) => {
    const spec = specs[type];
    if (!spec) throw new Error(`No builder spec for ${type}`);
    return spec;
  });
}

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
