import type { PageSectionBlock } from "@/types/content";
import { sectionsInternalLinks, textInternalLinks } from "@/features/seo/internal-links";

/**
 * Phase 44 (C6) — index-quality warnings for the page and article editors
 * (avoid "Crawled – currently not indexed"). They WARN only: publishing is
 * never blocked. Pure, so the same rules run in the editor and in tests.
 */

export const MIN_REAL_WORDS = 300;
export const MIN_READINESS_SCORE = 80;

export interface IndexQualityWarning {
  id: "no_h1" | "missing_title" | "duplicate_title" | "missing_description" | "duplicate_description" | "thin_content" | "no_internal_links" | "missing_alt" | "low_readiness";
  message: string;
  hint: string;
}

export interface IndexQualityInput {
  path: string;
  /** Effective SEO title (own SEO title, else the page / article title). */
  title: string;
  /** Effective meta description. */
  description: string;
  hasH1: boolean;
  bodyText: string;
  internalLinkCount: number;
  imagesMissingAlt: number;
  /** The editor's SEO readiness score (0–100), when it has one. */
  readinessScore?: number | null;
  /** Other public pages: used to find duplicated titles / descriptions. */
  others?: readonly { path: string; title: string; description: string }[];
  noIndex: boolean;
  canonicalUrl?: string | null;
  siteOrigin?: string;
  /** Live after this publish: status published, or a schedule that has passed. */
  liveAfterPublish: boolean;
  /** List pages (/blog, /services…) are left out of the sitemap while empty. */
  emptyListPage?: boolean;
  /**
   * Built-in pages: most of the text and links come from the page template
   * (not from editable blocks), so word count / internal links are not judged.
   */
  templateBody?: boolean;
}

export interface IndexQualityReport {
  warnings: IndexQualityWarning[];
  wordCount: number;
  indexable: { value: boolean; reason: string };
  willBeInSitemap: { value: boolean; reason: string };
}

/** Words of real text (Markdown syntax, URLs and code are not words). */
export function countRealWords(text: string): number {
  const clean = String(text || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[#>*_`~|-]+/g, " ");
  return clean.split(/\s+/).filter((w) => /\p{L}/u.test(w)).length;
}

const norm = (v: string) => v.replace(/\s+/g, " ").trim().toLowerCase();

function canonicalIsSelf(canonical: string | null | undefined, path: string, siteOrigin?: string): boolean {
  const raw = (canonical || "").trim();
  if (!raw) return true;
  try {
    const base = siteOrigin || "https://example.invalid";
    const c = new URL(raw, `${base}/`);
    const strip = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);
    const sameHost = !siteOrigin || c.host.replace(/^www\./, "") === new URL(base).host.replace(/^www\./, "");
    return sameHost && strip(c.pathname) === strip(path);
  } catch {
    return false;
  }
}

export function evaluateIndexQuality(input: IndexQualityInput): IndexQualityReport {
  const warnings: IndexQualityWarning[] = [];
  const title = input.title.trim();
  const description = input.description.trim();
  const others = (input.others ?? []).filter((o) => o.path !== input.path);

  if (!input.hasH1) {
    warnings.push({ id: "no_h1", message: "No H1 heading.", hint: "Give the page header (first section) a clear title — it becomes the H1." });
  }
  if (!title) {
    warnings.push({ id: "missing_title", message: "SEO title is missing.", hint: "Add a unique title of about 50–60 characters." });
  } else {
    const dup = others.filter((o) => o.title && norm(o.title) === norm(title)).map((o) => o.path);
    if (dup.length) warnings.push({ id: "duplicate_title", message: `Same title as ${dup.slice(0, 3).join(", ")}.`, hint: "Every page needs its own title." });
  }
  if (!description) {
    warnings.push({ id: "missing_description", message: "Meta description is missing.", hint: "Write about 150 characters that say what the visitor gets." });
  } else {
    const dup = others.filter((o) => o.description && norm(o.description) === norm(description)).map((o) => o.path);
    if (dup.length) warnings.push({ id: "duplicate_description", message: `Same description as ${dup.slice(0, 3).join(", ")}.`, hint: "Write a different description for this page." });
  }
  const wordCount = countRealWords(input.bodyText);
  if (!input.templateBody && wordCount < MIN_REAL_WORDS) {
    warnings.push({ id: "thin_content", message: `Only ${wordCount} words of real text (aim for ${MIN_REAL_WORDS}+).`, hint: "Thin pages are often crawled but not indexed. Add useful detail, examples or FAQs." });
  }
  if (!input.templateBody && input.internalLinkCount < 1) {
    warnings.push({ id: "no_internal_links", message: "No links to other pages of the site.", hint: "Link to a related service, article or the contact page." });
  }
  if (input.imagesMissingAlt > 0) {
    warnings.push({ id: "missing_alt", message: `${input.imagesMissingAlt} image(s) without alt text.`, hint: "Describe each image in a few words (alt text)." });
  }
  if (typeof input.readinessScore === "number" && input.readinessScore < MIN_READINESS_SCORE) {
    warnings.push({ id: "low_readiness", message: `SEO readiness is ${input.readinessScore}% (aim for ${MIN_READINESS_SCORE}%+).`, hint: "Fix the open items in the readiness checklist." });
  }

  const selfCanonical = canonicalIsSelf(input.canonicalUrl, input.path, input.siteOrigin);
  const indexable = input.noIndex
    ? { value: false, reason: "Hidden from search (noindex is on)." }
    : !selfCanonical
      ? { value: false, reason: "The canonical URL points to another page." }
      : { value: true, reason: "Google may index it once it is live." };
  const willBeInSitemap = !input.liveAfterPublish
    ? { value: false, reason: "Not live (draft, review or a future schedule)." }
    : !indexable.value
      ? { value: false, reason: indexable.reason }
      : input.emptyListPage
        ? { value: false, reason: "List page without published items (thin page)." }
        : { value: true, reason: "Listed in /sitemap.xml after publishing." };

  return { warnings, wordCount, indexable, willBeInSitemap };
}

/** Markdown article: text, H1 inside the body, internal links and images without alt. */
export function markdownContentStats(markdown: string, siteOrigin: string): { text: string; internalLinks: number; imagesMissingAlt: number } {
  const md = String(markdown || "");
  const imagesMissingAlt = [...md.matchAll(/!\[([^\]]*)\]\([^)]*\)/g)].filter((m) => !m[1].trim()).length +
    [...md.matchAll(/<img\b[^>]*>/gi)].filter((m) => !/\balt\s*=\s*["'][^"']+["']/i.test(m[0])).length;
  return { text: md, internalLinks: textInternalLinks(md, siteOrigin).length, imagesMissingAlt };
}

const TEXT_SKIP_KEY = /(href|url|link|path|image|img|icon|logo|avatar|video|src|id|type|style|variant|color|colour|theme|layout|mode|align|size|animation|preset|class|key|slug|cta)/i;

function collectText(value: unknown, key: string, depth: number, out: string[]): void {
  if (depth > 8 || value == null) return;
  if (typeof value === "string") {
    if (!TEXT_SKIP_KEY.test(key) && /\p{L}/u.test(value) && !/^https?:\/\//.test(value)) out.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const v of value) collectText(v, key, depth + 1, out);
    return;
  }
  if (typeof value === "object") for (const [k, v] of Object.entries(value as Record<string, unknown>)) collectText(v, k, depth + 1, out);
}

function countMissingAlt(value: unknown, depth: number): number {
  if (depth > 8 || value == null || typeof value !== "object") return 0;
  if (Array.isArray(value)) return value.reduce((n: number, v) => n + countMissingAlt(v, depth + 1), 0);
  const obj = value as Record<string, unknown>;
  let n = 0;
  const altKeys = Object.keys(obj).filter((k) => /alt/i.test(k));
  const hasImage = Object.entries(obj).some(([k, v]) => /image(url)?$|^src$|photo(url)?$/i.test(k) && typeof v === "string" && v.trim());
  // Only images whose block HAS an alt field can be fixed by the owner — count those.
  if (hasImage && altKeys.length && altKeys.every((k) => !String(obj[k] ?? "").trim())) n += 1;
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === "string" && /!\[|<img/i.test(v)) n += markdownContentStats(v, "https://x.invalid").imagesMissingAlt;
    else if (typeof v === "object" && !/alt/i.test(k)) n += countMissingAlt(v, depth + 1);
  }
  return n;
}

/** Page-builder sections: text, H1 (visible header with a title), internal links, images without alt. */
export function sectionsContentStats(
  sections: readonly PageSectionBlock[] | null | undefined,
  siteOrigin: string,
  options: { builtInHeader?: boolean } = {}
): { text: string; hasH1: boolean; internalLinks: number; imagesMissingAlt: number } {
  const visible = (sections ?? []).filter((s) => s && s.isVisible !== false && (s.config as { removed?: unknown } | undefined)?.removed !== true);
  const parts: string[] = [];
  let imagesMissingAlt = 0;
  for (const s of visible) {
    if (s.title) parts.push(s.title);
    if (s.subtitle) parts.push(s.subtitle);
    collectText(s.config ?? {}, "", 0, parts);
    imagesMissingAlt += countMissingAlt(s.config ?? {}, 0);
  }
  const hero = (sections ?? []).find((s) => s?.type === "hero");
  // Built-in pages always render a header H1 (a hidden one when the header is hidden).
  const hasH1 = options.builtInHeader ? true : Boolean(hero && hero.isVisible !== false && hero.title?.trim());
  return { text: parts.join("\n"), hasH1, internalLinks: sectionsInternalLinks(visible, siteOrigin).length, imagesMissingAlt };
}
