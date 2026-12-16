/**
 * Phase 39 (A1) — admin instructions must never reach a public page.
 *
 * Old saved copy sometimes contains editor guidance such as "Each record can
 * be updated in Admin → Storefront Studio → Content Library." Any sentence
 * that names an admin path is dropped at render time (the saved text is left
 * untouched, so the owner can still see and rewrite it in Admin). The launch
 * check (`npm run launch:check`) flags the same phrases on the live site.
 */
const ADMIN_HINT = /\bAdmin\s*(?:->|→|›|>)|\bstorefront studio\b|\bcontent library\b/i;

export function hasAdminHint(text: string): boolean {
  return ADMIN_HINT.test(String(text || ""));
}

/** Removes every sentence that contains an admin path; other text is unchanged. */
export function stripAdminHints(text: string): string {
  const value = String(text ?? "");
  if (!hasAdminHint(value)) return value;
  // Split after . ! ? (keeping the punctuation) — "→" inside a sentence never splits it.
  const sentences = value.match(/[^.!?]+(?:[.!?]+|$)\s*/g) ?? [value];
  return sentences
    .filter((s) => !hasAdminHint(s))
    .join("")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Phase 44.1 — the same rule for owner Markdown blocks (page text blocks,
 * home rich-text): only the lines that contain an admin path are cleaned, so
 * headings, lists and paragraph breaks stay exactly as written.
 */
export function stripAdminHintsFromMarkdown(markdown: string): string {
  const value = String(markdown ?? "");
  if (!hasAdminHint(value)) return value;
  return value
    .split("\n")
    .map((line) => {
      if (!hasAdminHint(line)) return line;
      const prefix = line.match(/^\s*(?:#{1,6}\s+|[-*+]\s+|\d+[.)]\s+|>\s*)?/)?.[0] ?? "";
      const cleaned = stripAdminHints(line.slice(prefix.length));
      return cleaned ? `${prefix}${cleaned}` : "";
    })
    .join("\n");
}
