/**
 * Phase 47 — the ONE list of builder sample text (dependency-free, shared).
 *
 * Used by:
 *  - the page builder (src/features/admin/builder/sample-check.ts): the
 *    "N blocks still contain sample text" confirm before Save / Publish;
 *  - the public render (src/features/content-blocks/content-blocks.ts): a block
 *    item or heading that is still sample text is skipped, never shown;
 *  - `npm run launch:check` (scripts/quality/launch-rules.mjs): FAIL when a live
 *    public page shows any of these.
 *
 * Every entry is text the builder itself used to pre-fill. Only distinctive
 * strings are listed — generic headings such as "How it works", "Timeline" or
 * "Downloads" are real copy on many sites, so they are NOT here (they would
 * cause false failures).
 *
 * Matching rules (see the helpers below):
 *  - a stored field is sample text when, ignoring case and spaces, it EQUALS an
 *    entry (or, for long text / markdown, CONTAINS a sentence entry);
 *  - in public HTML, a short entry (1–3 words) only counts when it is the whole
 *    text of one element; a longer entry counts anywhere in the visible text.
 */
export const SAMPLE_PHRASES = Object.freeze([
  // Feature grid
  "First benefit",
  "Second benefit",
  "Third benefit",
  "Describe what this does for the client in one or two sentences.",
  "Keep it concrete: what changes, for whom, and how fast.",
  "Mention ownership, safety or support where it matters.",
  // Process steps
  "We look at the workflow you want to fix and agree on the outcome.",
  "We build, test and document the system with your team.",
  "It goes live; you own the accounts, the code and the guide.",
  // Stats row
  "Edit this number and label",
  // Image + text
  "Image and text",
  "Write a few sentences here.",
  // Logo strip
  "Tool name",
  // Contact card
  "Tell us what slows your team down. We reply within one business day.",
  // Timeline
  "Goals, access and success measures agreed.",
  "Working system tested on real cases.",
  "Launch, training and handover.",
  // Downloads
  "Document title",
  // Text block (built-in pages) and "+ Add" item defaults of older builds
  "New text block",
  "Write your text here.",
  "New card",
  "New step",
  "New number",
  "New logo",
  "New file",
  "New milestone",
  "New partner",
  "New capability",
]);

/** Lower-case, single-spaced, trimmed (also folds curly quotes and dashes). */
export function normalizeSampleText(value) {
  return String(value ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const NORMALIZED = SAMPLE_PHRASES.map((p) => ({ phrase: p, norm: normalizeSampleText(p) }));
const wordCount = (s) => s.split(" ").filter(Boolean).length;
/** Entries long enough to be searched inside longer text (whole sentences). */
const SENTENCES = NORMALIZED.filter((e) => wordCount(e.norm) >= 4);

/** The sample phrase a field equals (or, for long text, contains), or null. */
export function matchSampleText(value) {
  const norm = normalizeSampleText(value);
  if (!norm) return null;
  const exact = NORMALIZED.find((e) => e.norm === norm);
  if (exact) return exact.phrase;
  const inside = SENTENCES.find((e) => norm.includes(e.norm));
  return inside ? inside.phrase : null;
}

/** True when a stored text field is still builder sample text. */
export function isSampleText(value) {
  return matchSampleText(value) !== null;
}

function decodeEntities(text) {
  const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : " ";
    }
    return named[e.toLowerCase()] ?? m;
  });
}

/**
 * Sample phrases visible on a public HTML page (scripts, styles, attributes
 * and the RSC payload never count). Returns the distinct phrases found.
 */
export function findSampleTextInHtml(html) {
  const src = String(html || "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|template|noscript|svg|textarea)\b[\s\S]*?<\/\1>/gi, " ");
  // Text of each element on its own (tags are boundaries) …
  const nodes = src
    .split(/<[^>]+>/)
    .map((t) => normalizeSampleText(decodeEntities(t)))
    .filter(Boolean);
  const nodeSet = new Set(nodes);
  // … and the whole visible text for sentence-length entries.
  const all = normalizeSampleText(decodeEntities(src.replace(/<[^>]+>/g, " ")));
  const found = [];
  for (const e of NORMALIZED) {
    const hit = wordCount(e.norm) >= 4 ? all.includes(e.norm) : nodeSet.has(e.norm);
    if (hit) found.push(e.phrase);
  }
  return found;
}
