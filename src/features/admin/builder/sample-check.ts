import type { PageSectionBlock } from "@/types/content";
import {
  contentBlockMeta,
  isContentBlockKind,
  normalizeBlockItems,
  type BlockContactInfo,
  type ContentBlockKind,
} from "@/features/content-blocks/content-blocks";
import { matchSampleText } from "../../../../scripts/quality/sample-content.mjs";

/**
 * Phase 47 — builder checks that keep unfinished content off the live site.
 *
 *  - `findSampleTextSections`: visible sections that still contain builder
 *    sample text (the shared list in scripts/quality/sample-content.mjs, the
 *    same one `npm run launch:check` fails on). The builder asks before
 *    saving / publishing them; the live site skips the sample parts anyway.
 *  - `contentBlockLiveGap`: why (part of) a content block is hidden on the
 *    live site — shown as a badge on the canvas and in the Outline.
 *
 * Pure module (no React), unit-tested in tests/phase47-builder-launch-safety.test.ts.
 */

export interface SampleTextFinding {
  id: string;
  /** "Stats row", "Text block", … */
  label: string;
  /** 1-based position on the page. */
  position: number;
  /** Distinct sample phrases found in the section. */
  phrases: string[];
}

const isRecord = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === "object" && !Array.isArray(v);

/** Every text value of a section config (nested items / cards included). */
function collectStrings(value: unknown, out: string[], depth = 0): void {
  if (depth > 4) return;
  if (typeof value === "string") {
    if (value.trim()) out.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const v of value.slice(0, 40)) collectStrings(v, out, depth + 1);
    return;
  }
  if (isRecord(value)) {
    for (const [key, v] of Object.entries(value)) {
      // Links, ids and images are never sample copy.
      if (/^(id|href|url|imageUrl|logoUrl|blockImageUrl|ctaHref|secondaryCtaHref|icon|block)$/i.test(key)) continue;
      collectStrings(v, out, depth + 1);
    }
  }
}

/** Distinct sample phrases in one section (heading, text, items, markdown …). */
export function sectionSamplePhrases(section: Pick<PageSectionBlock, "title" | "subtitle" | "config">): string[] {
  const strings: string[] = [];
  if (section.title) strings.push(section.title);
  if (section.subtitle) strings.push(section.subtitle);
  collectStrings(section.config ?? {}, strings);
  const found = new Set<string>();
  for (const s of strings) {
    const hit = matchSampleText(s);
    if (hit) found.add(hit);
  }
  return [...found];
}

function sectionLabel(section: PageSectionBlock, labels: Record<string, string>): string {
  if (section.type === "content_block" && isContentBlockKind(section.config?.block)) {
    return contentBlockMeta(section.config.block as ContentBlockKind).label;
  }
  return labels[section.type] || section.type.replace(/_/g, " ");
}

/** Visible sections that still contain builder sample text, in page order. */
export function findSampleTextSections(
  sections: PageSectionBlock[],
  labels: Record<string, string> = {}
): SampleTextFinding[] {
  const live = sections
    .filter((s) => s.config?.removed !== true)
    .sort((a, b) => a.order - b.order);
  const out: SampleTextFinding[] = [];
  live.forEach((section, index) => {
    if (!section.isVisible) return;
    const phrases = sectionSamplePhrases(section);
    if (phrases.length) out.push({ id: section.id, label: sectionLabel(section, labels), position: index + 1, phrases });
  });
  return out;
}

/** The confirm text: "2 blocks still contain sample text". */
export function sampleTextSummary(findings: SampleTextFinding[]): string {
  const n = findings.length;
  return `${n} block${n === 1 ? "" : "s"} still contain${n === 1 ? "s" : ""} sample text`;
}

/**
 * Why a content block (or part of it) is hidden on the live site, or null when
 * everything shows. Short enough for a badge: "Hidden on live site: add …".
 */
export function contentBlockLiveGap(
  config: Record<string, unknown>,
  heading: { title?: string; subtitle?: string },
  contact: Pick<BlockContactInfo, "email" | "hours">
): string | null {
  if (!isContentBlockKind(config.block)) return null;
  const kind = config.block as ContentBlockKind;
  const meta = contentBlockMeta(kind);
  const items = normalizeBlockItems(config.items);
  const real = items.filter((it) => !matchSampleText(it.title) && !matchSampleText(it.text));
  const name = meta.itemName.toLowerCase();
  switch (kind) {
    case "stats_row": {
      const usable = real.filter((it) => it.value && it.title).length;
      const partial = real.length - usable;
      if (usable === 0) return "Hidden on live site: add a number with a label";
      return partial > 0 ? `${partial} number${partial === 1 ? "" : "s"} hidden: add the number and its label` : null;
    }
    case "downloads": {
      const usable = real.filter((it) => it.title && it.href).length;
      const partial = real.length - usable;
      if (usable === 0) return "Hidden on live site: add a file with a name and a link";
      return partial > 0 ? `${partial} file${partial === 1 ? "" : "s"} hidden: add a file link` : null;
    }
    case "contact_card": {
      const phone = typeof config.contactPhone === "string" && config.contactPhone.trim();
      const email = config.showEmail !== false && contact.email;
      const hours = config.showHours !== false && contact.hours;
      return email || hours || phone
        ? null
        : "Contact details hidden on live site: add the email or hours in Site settings, or a phone number";
    }
    case "image_text": {
      const md = typeof config.markdown === "string" && !matchSampleText(config.markdown) ? config.markdown.trim() : "";
      const img = typeof config.blockImageUrl === "string" && config.blockImageUrl.trim();
      const title = heading.title && !matchSampleText(heading.title) ? heading.title.trim() : "";
      return md || img || title ? null : "Hidden on live site: add a heading, text or an image";
    }
    case "logo_strip":
      return real.some((it) => it.title || it.imageUrl) ? null : `Hidden on live site: add a ${name}`;
    default:
      return real.some((it) => it.title || it.text) ? null : `Hidden on live site: add a ${name}`;
  }
}
