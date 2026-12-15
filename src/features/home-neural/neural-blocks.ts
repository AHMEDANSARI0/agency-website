import type { PageSectionBlock, SiteSettings } from "@/types/content";

/**
 * "Neural" home design (Phase 18): a second, fully editable home page that the
 * owner can switch to with one click. Its content is stored as a normal page
 * document under NEURAL_HOME_SLUG, made of `neural_block` sections whose
 * `config.block` picks the design of each block.
 */
export const NEURAL_HOME_SLUG = "home-neural";
export const NEURAL_BLOCK_TYPE = "neural_block" as const;

export type HomeVariant = "classic" | "neural";
export const HOME_VARIANTS: { id: HomeVariant; slug: string; label: string; description: string }[] = [
  {
    id: "classic",
    slug: "home",
    label: "Classic home",
    description: "The original Montolab home page.",
  },
  {
    id: "neural",
    slug: NEURAL_HOME_SLUG,
    label: "New home (Neural design)",
    description: "Rounded hero slider, outline counters, dark service cards and an inline contact form.",
  },
];

/** Which home design visitors see at "/". Anything unknown falls back to classic. */
export function resolveHomeVariant(settings: Pick<SiteSettings, "homeVariant"> | null | undefined): HomeVariant {
  return settings?.homeVariant === "neural" ? "neural" : "classic";
}

export const NEURAL_BLOCK_KINDS = [
  "hero",
  "banner",
  "about",
  "statement",
  "ribbons",
  "services",
  "gallery",
  "features",
  "pricing",
  "testimonials",
  "cases",
  "partners",
  "contact",
] as const;
export type NeuralBlockKind = (typeof NEURAL_BLOCK_KINDS)[number];

export interface NeuralItem {
  id: string;
  title: string;
  text: string;
  value: string;
  label: string;
  imageUrl: string;
  href: string;
  tag: string;
}

export type NeuralItemField = Exclude<keyof NeuralItem, "id">;
export type NeuralTopField =
  | "eyebrow"
  | "title"
  | "subtitle"
  | "body2"
  | "accent"
  | "cta"
  | "imageUrl"
  | "watermark";

export interface NeuralListSchema {
  label: string;
  max: number;
  fields: Partial<Record<NeuralItemField, string>>;
}

export interface NeuralKindSchema {
  label: string;
  hint: string;
  fields: Partial<Record<NeuralTopField, string>>;
  items?: NeuralListSchema;
  stats?: NeuralListSchema;
}

/** What the editor shows for each block design (field → label). */
export const NEURAL_KIND_SCHEMAS: Record<NeuralBlockKind, NeuralKindSchema> = {
  hero: {
    label: "Hero slider",
    hint: "Rounded hero with auto-playing slides and side arrows.",
    fields: { title: "Internal name", eyebrow: "Small label above the headline", cta: "Button" },
    items: {
      label: "Slides",
      max: 5,
      fields: { title: "Headline (Enter = new line)", text: "Paragraph", imageUrl: "Background image", label: "Button label", href: "Button link" },
    },
  },
  banner: {
    label: "Image banner",
    hint: "Wide gray banner with a 3D image and a round arrow button.",
    fields: { title: "Banner text", imageUrl: "Banner image", cta: "Arrow button link" },
  },
  about: {
    label: "About + counters",
    hint: "Heading, two paragraphs, outline button and outline counters.",
    fields: { eyebrow: "Label", title: "Heading", subtitle: "Paragraph 1", body2: "Paragraph 2", cta: "Button" },
    stats: { label: "Counters", max: 3, fields: { value: "Number (e.g. 98%)", title: "Label" } },
  },
  statement: {
    label: "Big statement",
    hint: "Logo watermark with a large heading; one phrase gets the gradient.",
    fields: { title: "Heading", accent: "Gradient phrase (must appear in the heading)" },
  },
  ribbons: {
    label: "Crossing ribbons",
    hint: "Two tilted marquee ribbons scrolling in opposite directions.",
    fields: { title: "Red ribbon text", subtitle: "Dark ribbon text", accent: "Highlighted phrase" },
  },
  services: {
    label: "Dark service cards",
    hint: "Dark rounded section with an outline watermark, 3 cards and 2 big stats.",
    fields: { eyebrow: "Label", title: "Heading (Enter = new line)", watermark: "Outline watermark word" },
    items: {
      label: "Cards",
      max: 6,
      fields: { title: "Title", text: "Lines (one per line)", imageUrl: "Image (empty = pattern card)", href: "Link" },
    },
    stats: { label: "Stats", max: 3, fields: { value: "Big number", title: "Title", text: "Description" } },
  },
  gallery: {
    label: "Image gallery",
    hint: "Two stacked images and one wide image; hover shows a label tab.",
    fields: { title: "Internal name" },
    items: { label: "Images", max: 3, fields: { imageUrl: "Image", title: "Hover label", href: "Link" } },
  },
  features: {
    label: "Feature grid",
    hint: "Heading with a 4-column grid of features and icons.",
    fields: { eyebrow: "Label", title: "Heading (Enter = new line)" },
    items: {
      label: "Features",
      max: 12,
      fields: { title: "Title", text: "Description", tag: "Icon (image, style, zoom, drop, text, layers, edit, translate, bolt, shield, chart, link)" },
    },
  },
  pricing: {
    label: "Pricing plans",
    hint: "Heading on the left, stacked plan cards on the right.",
    fields: { eyebrow: "Label", title: "Heading line 1", subtitle: "Heading line 2" },
    items: {
      label: "Plans",
      max: 4,
      fields: { title: "Plan name", label: "Plan subtitle", text: "Features (one per line)", value: "Price", tag: "Price suffix (e.g. /mo)", href: "Button link" },
    },
  },
  testimonials: {
    label: "Testimonials",
    hint: "Dark quote slider over an image. Shows only published, authorised and verified testimonials (Admin → Content → Testimonials); hidden completely until one exists.",
    fields: { eyebrow: "Label", title: "Heading", imageUrl: "Background image" },
    stats: { label: "Counter (only a real, verified number)", max: 1, fields: { value: "Number", title: "Label" } },
  },
  cases: {
    label: "Case studies",
    hint: "Two dark cards with tags, date badge and image. Uses published case studies; an extra card shows only if its link is a published case-study page.",
    fields: { eyebrow: "Label", title: "Heading (Enter = new line)", cta: "Button" },
    items: {
      label: "Card images / fallback cards",
      max: 4,
      fields: { imageUrl: "Image", title: "Card title", tag: "Tags (comma separated)", href: "Case-study page link (/case-studies/…)" },
    },
  },
  partners: {
    label: "Logo row",
    hint: "Heading with a row of grayscale logos (image or wordmark).",
    fields: { eyebrow: "Label", title: "Heading (Enter = new line)" },
    items: { label: "Logos", max: 8, fields: { title: "Name", label: "Small line", imageUrl: "Logo image (optional)", href: "Link" } },
  },
  contact: {
    label: "Contact + form",
    hint: "Dark section with contact details and a white form card. Sends real leads.",
    fields: { eyebrow: "Label", title: "Heading (Enter = new line)", subtitle: "Paragraph", accent: "Form title", body2: "Form text" },
    items: { label: "Contact details", max: 4, fields: { title: "Title", text: "Lines (one per line; {{email}}, {{hours}}, {{location}} come from Settings, a blank value hides the item)", href: "Link for the first line" } },
  },
};

export function isNeuralBlockKind(value: unknown): value is NeuralBlockKind {
  return typeof value === "string" && (NEURAL_BLOCK_KINDS as readonly string[]).includes(value);
}

export function neuralBlockKind(section: Pick<PageSectionBlock, "config">): NeuralBlockKind {
  const kind = section.config?.block;
  return isNeuralBlockKind(kind) ? kind : "statement";
}

export function nxText(section: Pick<PageSectionBlock, "config">, key: string, fallback = ""): string {
  const value = section.config?.[key];
  return typeof value === "string" ? value : fallback;
}

function readItem(raw: unknown, idx: number): NeuralItem {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const s = (k: string) => (typeof obj[k] === "string" ? (obj[k] as string) : "");
  return {
    id: s("id") || `nx_${idx + 1}`,
    title: s("title"),
    text: s("text"),
    value: s("value"),
    label: s("label"),
    imageUrl: s("imageUrl"),
    href: s("href"),
    tag: s("tag"),
  };
}

export function nxItems(section: Pick<PageSectionBlock, "config">, key: "items" | "stats" = "items"): NeuralItem[] {
  const raw = section.config?.[key];
  return Array.isArray(raw) ? raw.map(readItem) : [];
}

export function emptyNeuralItem(existing: NeuralItem[]): NeuralItem {
  let n = existing.length + 1;
  const ids = new Set(existing.map((i) => i.id));
  while (ids.has(`nx_${n}`)) n += 1;
  return { id: `nx_${n}`, title: "", text: "", value: "", label: "", imageUrl: "", href: "", tag: "" };
}

/** Splits editor text on line breaks (headings use Enter for a new line). */
export function nxLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

/** Layer-tree name: "New home · Hero slider". */
export function neuralBlockLabel(section: Pick<PageSectionBlock, "config">): string {
  return NEURAL_KIND_SCHEMAS[neuralBlockKind(section)].label;
}
