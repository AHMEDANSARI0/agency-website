import type { PageSectionBlock, SiteSettings } from "@/types/content";
import { stripAdminHints } from "@/lib/site/public-text";
import { dropTokenSentences } from "@/lib/site/public-settings";
import { hasConfiguredContactEmail } from "@/lib/placeholders";
import { isSampleText } from "../../../scripts/quality/sample-content.mjs";

/**
 * Phase 41 (A11) — reusable content blocks for the drag-and-drop page builder.
 *
 * Every block is stored as ONE section type, `content_block`, whose
 * `config.block` picks the design (same idea as the Neural home's
 * `neural_block`). Existing pages, the pages API and the database format stay
 * the same; the builder shows each design as its own item in the drawer.
 *
 * Pure module: safe for the server (pages API sanitising, public render) and
 * the browser (builder).
 */

export const CONTENT_BLOCK_TYPE = "content_block" as const;

export const CONTENT_BLOCK_KINDS = [
  "feature_grid",
  "process_steps",
  "stats_row",
  "image_text",
  "logo_strip",
  "contact_card",
  "timeline",
  "downloads",
] as const;
export type ContentBlockKind = (typeof CONTENT_BLOCK_KINDS)[number];

export function isContentBlockKind(value: unknown): value is ContentBlockKind {
  return typeof value === "string" && (CONTENT_BLOCK_KINDS as readonly string[]).includes(value);
}

/** Small icon set for feature cards (kept short so the bundle stays small). */
export const BLOCK_ICONS = [
  "workflow",
  "bot",
  "zap",
  "shield",
  "chart",
  "clock",
  "users",
  "message",
  "database",
  "plug",
  "check",
  "sparkles",
] as const;
export type BlockIcon = (typeof BLOCK_ICONS)[number];

export const BLOCK_ICON_LABELS: Record<BlockIcon, string> = {
  workflow: "Workflow",
  bot: "AI assistant",
  zap: "Lightning (speed)",
  shield: "Shield (security)",
  chart: "Chart (results)",
  clock: "Clock (time)",
  users: "People",
  message: "Message",
  database: "Data",
  plug: "Integration",
  check: "Check mark",
  sparkles: "Sparkles",
};

/** One row/card/step/logo/file of a block. Unused fields stay "". */
export interface ContentBlockItem {
  id: string;
  title: string;
  text: string;
  value: string;
  tag: string;
  imageUrl: string;
  href: string;
  icon: BlockIcon | "";
}

export type ContentBlockItemField = Exclude<keyof ContentBlockItem, "id">;

export const ITEM_LIMITS: Record<Exclude<ContentBlockItemField, "imageUrl" | "href" | "icon">, number> = {
  title: 120,
  text: 600,
  value: 24,
  tag: 40,
};
export const MAX_BLOCK_ITEMS = 12;

export type BlockColumns = "2" | "3" | "4";
export type ImageSide = "left" | "right";

/** What the builder offers for each design (the drawer + the right panel). */
export interface ContentBlockMeta {
  kind: ContentBlockKind;
  label: string;
  description: string;
  /** Name of one item in the panel ("Card", "Step", …). */
  itemName: string;
  /** Item fields the design uses, with their panel labels. */
  itemFields: Partial<Record<ContentBlockItemField, string>>;
  /** A short honesty / usage hint shown at the top of the panel. */
  hint?: string;
  /**
   * Phase 47: what a NEW block stores — always empty (no sample text in the
   * database, so nothing unedited can reach the live site).
   */
  defaults: { title: string; subtitle: string; config: Record<string, unknown> };
  /**
   * Phase 47: grey example text — shown only in the builder (canvas preview of
   * an empty block, panel placeholders). Never stored, never public.
   */
  placeholder: { title: string; subtitle?: string; items?: ContentBlockItem[]; markdown?: string };
}

/** Phase 47: an empty new block (heading, text and items start blank). */
const empty = (config: Record<string, unknown> = {}) => ({ title: "", subtitle: "", config: { items: [], ...config } });

const item = (i: number, fields: Partial<ContentBlockItem>): ContentBlockItem => ({
  id: `item_${i + 1}`,
  title: "",
  text: "",
  value: "",
  tag: "",
  imageUrl: "",
  href: "",
  icon: "",
  ...fields,
});

export const CONTENT_BLOCKS: ContentBlockMeta[] = [
  {
    kind: "feature_grid",
    label: "Feature grid",
    description: "2–4 columns of cards with an icon, a title and a short text.",
    itemName: "Card",
    itemFields: { icon: "Icon", title: "Title", text: "Text", href: "Link (optional)", tag: "Link text (optional)" },
    defaults: empty({ columns: "3" }),
    placeholder: {
      title: "What you get",
      items: [
        item(0, { icon: "workflow", title: "First benefit", text: "Describe what this does for the client in one or two sentences." }),
        item(1, { icon: "clock", title: "Second benefit", text: "Keep it concrete: what changes, for whom, and how fast." }),
        item(2, { icon: "shield", title: "Third benefit", text: "Mention ownership, safety or support where it matters." }),
      ],
    },
  },
  {
    kind: "process_steps",
    label: "Process steps",
    description: "Numbered steps in a row — how a project runs.",
    itemName: "Step",
    itemFields: { title: "Step title", text: "What happens", tag: "Duration (optional)" },
    defaults: empty(),
    placeholder: {
      title: "How it works",
      items: [
        item(0, { title: "Free review", text: "We look at the workflow you want to fix and agree on the outcome." }),
        item(1, { title: "Build", text: "We build, test and document the system with your team." }),
        item(2, { title: "Launch & handover", text: "It goes live; you own the accounts, the code and the guide." }),
      ],
    },
  },
  {
    kind: "stats_row",
    label: "Stats row",
    description: "2–4 big numbers with a label.",
    itemName: "Number",
    // Phase 47: number + optional suffix (stored in `tag`, so the saved format is unchanged) + label.
    itemFields: { value: "Number (e.g. 48)", tag: "Suffix (optional, e.g. +, %, h, x)", title: "Label", text: "Small note (optional)" },
    hint: "Only show numbers you can prove. A number needs a label — numbers without one are skipped, and the block stays hidden on the live site until it has at least one.",
    defaults: empty(),
    placeholder: {
      title: "By the numbers",
      items: [
        item(0, { value: "1", title: "Edit this number and label" }),
        item(1, { value: "2", title: "Edit this number and label" }),
        item(2, { value: "3", title: "Edit this number and label" }),
      ],
    },
  },
  {
    kind: "image_text",
    label: "Image + text",
    description: "An image next to a heading, text and a button.",
    itemName: "Item",
    itemFields: {},
    defaults: { title: "", subtitle: "", config: { imageSide: "right", markdown: "" } },
    placeholder: { title: "Image and text", markdown: "Write a few sentences here.\n\n- A short point\n- Another point" },
  },
  {
    kind: "logo_strip",
    label: "Logo strip",
    description: "A row of logos (or names) — e.g. tools you work with.",
    itemName: "Logo",
    itemFields: { title: "Name (also the logo's alt text)", imageUrl: "Logo image (optional)", href: "Link (optional)" },
    hint: "Show tools you really use, or clients who agreed to be named. A name without a logo shows as text.",
    defaults: empty(),
    placeholder: {
      title: "Tools we work with",
      items: [item(0, { title: "Tool name" }), item(1, { title: "Tool name" }), item(2, { title: "Tool name" })],
    },
  },
  {
    kind: "contact_card",
    label: "Contact card",
    description: "Email and hours from Site settings, an optional phone and a button.",
    itemName: "Item",
    itemFields: {},
    hint: "Email and hours come from Site settings → Business details. Rows without a value are hidden.",
    defaults: { title: "", subtitle: "", config: { showEmail: true, showHours: true } },
    placeholder: { title: "Talk to us", subtitle: "Tell us what slows your team down. We reply within one business day." },
  },
  {
    kind: "timeline",
    label: "Timeline",
    description: "Dated milestones in a vertical line.",
    itemName: "Milestone",
    itemFields: { tag: "Date or period", title: "Title", text: "Text" },
    defaults: empty(),
    placeholder: {
      title: "Timeline",
      items: [
        item(0, { tag: "Week 1", title: "Kick-off", text: "Goals, access and success measures agreed." }),
        item(1, { tag: "Weeks 2–3", title: "Build & test", text: "Working system tested on real cases." }),
        item(2, { tag: "Week 4", title: "Go live", text: "Launch, training and handover." }),
      ],
    },
  },
  {
    kind: "downloads",
    label: "Downloads",
    description: "Files to download (PDF guides, checklists).",
    itemName: "File",
    itemFields: { title: "File name", text: "Short description (optional)", href: "File link (upload in Media, then paste the link)", tag: "Type & size (e.g. PDF · 1 MB)" },
    hint: "A file without a link is skipped.",
    defaults: empty(),
    placeholder: { title: "Downloads", items: [item(0, { title: "Document title", tag: "PDF", href: "#" })] },
  },
];

export function contentBlockMeta(kind: ContentBlockKind): ContentBlockMeta {
  return CONTENT_BLOCKS.find((b) => b.kind === kind) as ContentBlockMeta;
}

/* ------------------------------------------------------------------ */
/* Builder <-> section mapping                                         */
/* ------------------------------------------------------------------ */

const PUCK_PREFIX = "block_";

/** Puck component name of a design ("block_feature_grid"). */
export function blockPuckType(kind: ContentBlockKind): string {
  return `${PUCK_PREFIX}${kind}`;
}

/** The design behind a Puck component name, or null for other components. */
export function kindFromPuckType(type: string): ContentBlockKind | null {
  if (!type.startsWith(PUCK_PREFIX)) return null;
  const kind = type.slice(PUCK_PREFIX.length);
  return isContentBlockKind(kind) ? kind : null;
}

export const BLOCK_PUCK_TYPES: string[] = CONTENT_BLOCK_KINDS.map(blockPuckType);

/** Puck component name for a stored section (content blocks get their design's name). */
export function puckTypeForSection(section: Pick<PageSectionBlock, "type" | "config">): string {
  if (section.type === CONTENT_BLOCK_TYPE && isContentBlockKind(section.config?.block)) {
    return blockPuckType(section.config.block as ContentBlockKind);
  }
  return section.type;
}

export function isContentBlockSection(section: Pick<PageSectionBlock, "type" | "config">): boolean {
  return section.type === CONTENT_BLOCK_TYPE && isContentBlockKind(section.config?.block);
}

/* ------------------------------------------------------------------ */
/* Sanitising (pages API) and reading (render)                          */
/* ------------------------------------------------------------------ */

const isRecord = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : "");

/** Strips control characters and tags, collapses spaces (server + client safe). */
function plain(value: unknown, max: number): string {
  return str(value)
    .replace(/<[^>]*>/g, "")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim()
    .slice(0, max);
}

/** Links a block may use: site paths, http(s), mailto:, tel: and #anchors. */
export function safeBlockHref(value: unknown): string {
  const t = str(value).trim().slice(0, 300);
  if (!t || /[\\\u0000-\u0020]/.test(t)) return "";
  if (t.startsWith("/") && !t.startsWith("//")) return t;
  if (t.startsWith("#")) return t;
  if (/^https?:\/\/[^/]/i.test(t)) return t;
  if (/^mailto:[^@\s]+@[^@\s]+$/i.test(t)) return t;
  if (/^tel:\+?[0-9().-]{5,}$/i.test(t)) return t;
  return "";
}

/** Images a block may show: site paths and http(s) URLs. */
export function safeBlockImage(value: unknown): string {
  const t = str(value).trim().slice(0, 300);
  if (!t || /[\\\u0000-\u0020"'()<>]/.test(t)) return "";
  if (t.startsWith("/") && !t.startsWith("//")) return t;
  if (/^https?:\/\/[^/]/i.test(t)) return t;
  return "";
}

function normalizeItem(raw: unknown, index: number): ContentBlockItem {
  const obj = isRecord(raw) ? raw : {};
  const icon = (BLOCK_ICONS as readonly string[]).includes(str(obj.icon)) ? (obj.icon as BlockIcon) : "";
  return {
    id: plain(obj.id, 48) || `item_${index + 1}`,
    title: plain(obj.title, ITEM_LIMITS.title),
    text: plain(obj.text, ITEM_LIMITS.text),
    value: plain(obj.value, ITEM_LIMITS.value),
    tag: plain(obj.tag, ITEM_LIMITS.tag),
    imageUrl: safeBlockImage(obj.imageUrl),
    href: safeBlockHref(obj.href),
    icon,
  };
}

/** Items as stored: at most 12, empty rows dropped. */
export function normalizeBlockItems(raw: unknown): ContentBlockItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, MAX_BLOCK_ITEMS)
    .map(normalizeItem)
    .filter((it) => Boolean(it.title || it.text || it.value || it.imageUrl));
}

/**
 * The config keys a content block owns, cleaned for the database. Unknown
 * designs are refused by the pages API before this runs.
 */
export function sanitizeContentBlockConfig(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (isContentBlockKind(raw.block)) out.block = raw.block;
  if (raw.items !== undefined) out.items = normalizeBlockItems(raw.items);
  if (raw.columns === "2" || raw.columns === "3" || raw.columns === "4") out.columns = raw.columns;
  if (raw.imageSide === "left" || raw.imageSide === "right") out.imageSide = raw.imageSide;
  if (raw.blockImageUrl !== undefined) out.blockImageUrl = safeBlockImage(raw.blockImageUrl);
  if (typeof raw.imageAlt === "string") out.imageAlt = plain(raw.imageAlt, 160);
  if (typeof raw.contactPhone === "string") out.contactPhone = plain(raw.contactPhone, 40);
  for (const key of ["showEmail", "showHours"] as const) {
    if (typeof raw[key] === "boolean") out[key] = raw[key];
  }
  return out;
}

/** Public copy: no admin instructions, no unfilled {{TOKENS}}. */
export function publicBlockText(text: string): string {
  return dropTokenSentences(stripAdminHints(text)).trim();
}

export interface ResolvedContentBlock {
  kind: ContentBlockKind;
  eyebrow: string;
  title: string;
  subtitle: string;
  items: ContentBlockItem[];
  columns: BlockColumns;
  imageSide: ImageSide;
  imageUrl: string;
  imageAlt: string;
  markdown: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  phone: string;
  showEmail: boolean;
  showHours: boolean;
}

/** Phase 47: builder sample text never reaches the live site (shared list, see scripts/quality/sample-content.mjs). */
const notSample = (text: string) => (isSampleText(text) ? "" : text);

/** Items a design can actually show (rows missing their key field are skipped). */
function usableItems(kind: ContentBlockKind, items: ContentBlockItem[]): ContentBlockItem[] {
  // Phase 47: an item that still carries builder sample text is skipped as a whole.
  const real = items.filter((it) => !isSampleText(it.title) && !isSampleText(it.text));
  const clean = real.map((it) => ({
    ...it,
    title: publicBlockText(it.title),
    text: publicBlockText(it.text),
    tag: publicBlockText(it.tag),
    value: publicBlockText(it.value),
  }));
  switch (kind) {
    case "stats_row":
      return clean.filter((it) => it.value && it.title);
    case "logo_strip":
      return clean.filter((it) => it.title || it.imageUrl);
    case "downloads":
      return clean.filter((it) => it.title && it.href);
    case "image_text":
    case "contact_card":
      return [];
    default:
      return clean.filter((it) => it.title || it.text);
  }
}

/** A stored section as render-ready data, or null when it is not a content block. */
export function resolveContentBlock(section: PageSectionBlock): ResolvedContentBlock | null {
  const cfg = isRecord(section.config) ? section.config : {};
  if (section.type !== CONTENT_BLOCK_TYPE || !isContentBlockKind(cfg.block)) return null;
  const kind = cfg.block;
  const columns: BlockColumns = cfg.columns === "2" || cfg.columns === "4" ? cfg.columns : "3";
  return {
    kind,
    eyebrow: publicBlockText(plain(cfg.badgeLabel, 120)),
    title: notSample(publicBlockText(str(section.title))),
    subtitle: notSample(publicBlockText(str(section.subtitle))),
    items: usableItems(kind, normalizeBlockItems(cfg.items)),
    columns,
    imageSide: cfg.imageSide === "left" ? "left" : "right",
    imageUrl: safeBlockImage(cfg.blockImageUrl),
    imageAlt: plain(cfg.imageAlt, 160),
    markdown: notSample(str(cfg.markdown)),
    ctaLabel: publicBlockText(plain(cfg.ctaLabel, 80)),
    ctaHref: safeBlockHref(cfg.ctaHref),
    secondaryCtaLabel: publicBlockText(plain(cfg.secondaryCtaLabel, 80)),
    secondaryCtaHref: safeBlockHref(cfg.secondaryCtaHref),
    phone: publicBlockText(plain(cfg.contactPhone, 40)),
    showEmail: cfg.showEmail !== false,
    showHours: cfg.showHours !== false,
  };
}

/** True when a block would render nothing on the live site (the builder explains why). */
export function isEmptyContentBlock(block: ResolvedContentBlock): boolean {
  if (block.kind === "contact_card") return false;
  if (block.kind === "image_text") return !block.imageUrl && !block.markdown.trim() && !block.title;
  return block.items.length === 0;
}

/* ------------------------------------------------------------------ */
/* Contact card data                                                    */
/* ------------------------------------------------------------------ */

export interface BlockContactInfo {
  email: string;
  hours: string;
  contactHref: string;
  primaryLabel: string;
  primaryHref: string;
}

/**
 * The contact rows a contact card may show. Works on raw admin settings too
 * (the builder canvas): placeholder emails and {{TOKENS}} never come through.
 */
export function blockContactInfo(
  settings: Pick<SiteSettings, "contactEmail" | "primaryCtaLabel" | "primaryCtaHref"> &
    Partial<Pick<SiteSettings, "supportHours">>
): BlockContactInfo {
  const email = str(settings.contactEmail).trim();
  return {
    email: hasConfiguredContactEmail(email) ? email : "",
    hours: publicBlockText(str(settings.supportHours)),
    contactHref: "/contact",
    primaryLabel: publicBlockText(str(settings.primaryCtaLabel)) || "Book a free review",
    primaryHref: safeBlockHref(settings.primaryCtaHref) || "/contact",
  };
}

/** `tel:` link for a phone number as typed by the owner. */
export function telHref(phone: string): string {
  const digits = phone.replace(/[^0-9+]/g, "");
  return digits.length >= 5 ? `tel:${digits}` : "";
}

/* ------------------------------------------------------------------ */
/* Phase 47 — text blocks (rich_text) never show builder sample text    */
/* ------------------------------------------------------------------ */

/** A text block's public heading, text and markdown (sample text removed). */
export function publicRichTextParts(section: Pick<PageSectionBlock, "title" | "subtitle" | "config">): {
  title: string;
  subtitle: string;
  markdown: string;
} {
  const cfg = isRecord(section.config) ? section.config : {};
  return {
    title: notSample(str(section.title).trim()),
    subtitle: notSample(str(section.subtitle).trim()),
    markdown: notSample(str(cfg.markdown)),
  };
}

/** True when a text block has nothing real to show (it is skipped on the live site). */
export function isEmptyRichTextSection(section: Pick<PageSectionBlock, "title" | "subtitle" | "config">): boolean {
  const parts = publicRichTextParts(section);
  return !parts.title && !parts.subtitle && !parts.markdown.trim();
}
