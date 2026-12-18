import type { BuilderFieldSpec } from "@/features/admin/builder/builder-sections";
import {
  CONTENT_BLOCKS,
  MAX_BLOCK_ITEMS,
  blockPuckType,
  contentBlockMeta,
  type ContentBlockItemField,
  type ContentBlockKind,
} from "@/features/content-blocks/content-blocks";

/**
 * Phase 41 (A11) — the right-hand panel of each content block in the page
 * builder. Every key here is kept by the pages API (generic keys such as
 * `badgeLabel` / `ctaLabel` + `sanitizeContentBlockConfig`); the Phase 41 test
 * saves every field through the API to prove nothing is dropped.
 */

const note = (id: string, text: string): BuilderFieldSpec => ({
  key: `_note_${id}` as `_note_${string}`,
  kind: "note",
  label: "Note",
  text,
});

const button = (labelPh: string, hrefPh: string): BuilderFieldSpec[] => [
  { key: "ctaLabel", kind: "text", label: "Button text (empty = no button)", placeholder: labelPh },
  { key: "ctaHref", kind: "link", label: "Button link", placeholder: hrefPh },
];
const secondButton: BuilderFieldSpec[] = [
  { key: "secondaryCtaLabel", kind: "text", label: "Second button text (optional)", placeholder: "See how it works" },
  { key: "secondaryCtaHref", kind: "link", label: "Second button link", placeholder: "/how-it-works" },
];

/** Phase 47: grey example text in the item fields of the right panel (never stored). */
const ITEM_PLACEHOLDERS: Partial<Record<ContentBlockKind, Partial<Record<ContentBlockItemField, string>>>> = {
  feature_grid: { title: "e.g. Every lead answered", text: "What this does for the client, in one or two sentences" },
  process_steps: { title: "e.g. Free review", text: "What happens in this step", tag: "e.g. 1 week" },
  stats_row: { value: "e.g. 48", tag: "e.g. h", title: "e.g. Average reply time", text: "Where the number comes from" },
  logo_strip: { title: "e.g. HubSpot" },
  timeline: { tag: "e.g. Week 1", title: "e.g. Kick-off", text: "What is done in this period" },
  downloads: { title: "e.g. Automation checklist", text: "One line about the file", href: "/uploads/…", tag: "e.g. PDF · 1 MB" },
};

export function contentBlockFields(kind: ContentBlockKind): BuilderFieldSpec[] {
  const meta = contentBlockMeta(kind);
  const fields: BuilderFieldSpec[] = [];
  if (meta.hint) fields.push(note(kind, meta.hint));
  fields.push({ key: "badgeLabel", kind: "text", label: "Small label above heading (optional)", placeholder: "/ how we work /" });
  const items: BuilderFieldSpec = {
    key: "items",
    kind: "items",
    label: `${meta.itemName}s`,
    itemName: meta.itemName,
    max: MAX_BLOCK_ITEMS,
    itemFields: meta.itemFields,
    itemPlaceholders: ITEM_PLACEHOLDERS[kind],
  };
  switch (kind) {
    case "feature_grid":
      fields.push(
        {
          key: "columns",
          kind: "select",
          label: "Columns on large screens",
          defaultValue: "3",
          options: [
            { value: "2", label: "2 columns" },
            { value: "3", label: "3 columns" },
            { value: "4", label: "4 columns" },
          ],
        },
        items,
        ...button("Explore services", "/services")
      );
      break;
    case "image_text":
      fields.push(
        { key: "blockImageUrl", kind: "image", label: "Image (empty = text only)" },
        { key: "imageAlt", kind: "text", label: "Image description for screen readers", placeholder: "Team reviewing a workflow on a laptop" },
        {
          key: "imageSide",
          kind: "select",
          label: "Image side",
          defaultValue: "right",
          options: [
            { value: "right", label: "Image on the right" },
            { value: "left", label: "Image on the left" },
          ],
        },
        { key: "markdown", kind: "textarea", label: "Text (## heading, - list item, > quote)" },
        ...button("Book a free review", "/contact"),
        ...secondButton
      );
      break;
    case "contact_card":
      fields.push(
        { key: "showEmail", kind: "toggle", label: "Show the email (Site settings)", defaultValue: true },
        { key: "showHours", kind: "toggle", label: "Show the support hours (Site settings)", defaultValue: true },
        { key: "contactPhone", kind: "text", label: "Phone (optional — empty = hidden)", placeholder: "+1 555 010 0000" },
        ...button("Book a free review", "/contact"),
        ...secondButton
      );
      break;
    default:
      fields.push(items, ...button("", "/contact"));
  }
  return fields;
}

export interface ContentBlockBuilderSpec {
  kind: ContentBlockKind;
  puckType: string;
  label: string;
  description: string;
  fields: BuilderFieldSpec[];
}

export const CONTENT_BLOCK_BUILDER_SPECS: ContentBlockBuilderSpec[] = CONTENT_BLOCKS.map((meta) => ({
  kind: meta.kind,
  puckType: blockPuckType(meta.kind),
  label: meta.label,
  description: meta.description,
  fields: contentBlockFields(meta.kind),
}));

/** Labels by Puck component name (builder drawer + save fallbacks). */
export const CONTENT_BLOCK_LABELS: Record<string, string> = Object.fromEntries(
  CONTENT_BLOCK_BUILDER_SPECS.map((s) => [s.puckType, s.label])
);

/** Why a content block shows nothing (builder canvas notice). */
export function contentBlockEmptyReason(config: Record<string, unknown>): string {
  switch (config.block) {
    case "stats_row":
      return "Add at least one number with a label in the panel on the right — until then this block is skipped on the live site.";
    case "downloads":
      return "Add a file with a name and a link in the panel on the right — until then this block is skipped on the live site.";
    case "image_text":
      return "Add a heading, some text or an image in the panel on the right.";
    default:
      return "Add at least one item in the panel on the right — empty blocks are skipped on the live site.";
  }
}
