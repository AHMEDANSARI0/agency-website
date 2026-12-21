import { sanitizePlainText } from "@/lib/validation/common";
import { normalizeProjectCards } from "@/features/home/project-cards";
import {
  DISPLAY_MODES,
  EXTRA_ASSET_KEYS,
  EXTRA_BOOLEAN_KEYS,
  EXTRA_TEXT_LIMITS,
  normalizeSocialLinks,
} from "@/features/pages/inner-page-extras";
import { HIDDEN_TEXTS_KEY, sanitizeHiddenTexts } from "@/features/pages/hidden-texts";

/**
 * Section-config keys the page builder edits beyond the original whitelist in
 * /api/admin/pages. Before this, layout switches such as `displayMode`,
 * numeric counters and every list below were silently dropped on save.
 */
export function sanitizeExtraSectionConfig(
  rawCfg: Record<string, unknown>,
  safeAssetOrHref: (val: unknown, maxLen?: number) => string | undefined
): Record<string, unknown> {
  const out: Record<string, unknown> = {};

  for (const [key, max] of Object.entries(EXTRA_TEXT_LIMITS)) {
    if (typeof rawCfg[key] === "string") {
      out[key] = sanitizePlainText(rawCfg[key] as string, max);
    }
  }
  for (const key of EXTRA_BOOLEAN_KEYS) {
    if (typeof rawCfg[key] === "boolean") out[key] = rawCfg[key];
  }
  for (const key of EXTRA_ASSET_KEYS) {
    const safe = safeAssetOrHref(rawCfg[key], 300);
    if (safe !== undefined) out[key] = safe;
  }
  if (
    typeof rawCfg.displayMode === "string" &&
    (DISPLAY_MODES as readonly string[]).includes(rawCfg.displayMode)
  ) {
    out.displayMode = rawCfg.displayMode;
  }
  if (typeof rawCfg.counterValue === "number" && Number.isFinite(rawCfg.counterValue)) {
    out.counterValue = Math.max(0, Math.min(9999, Math.round(rawCfg.counterValue)));
  }
  if (typeof rawCfg.blogPostsPerPage === "number" && Number.isFinite(rawCfg.blogPostsPerPage)) {
    out.blogPostsPerPage = Math.max(2, Math.min(12, Math.round(rawCfg.blogPostsPerPage)));
  }
  if (Array.isArray(rawCfg.projectCards)) {
    out.projectCards = normalizeProjectCards(rawCfg.projectCards);
  }
  // Phase 48: texts the owner emptied in the page builder (hidden on the live page).
  const hidden = sanitizeHiddenTexts(rawCfg[HIDDEN_TEXTS_KEY]);
  if (hidden) out[HIDDEN_TEXTS_KEY] = hidden;
  if (Array.isArray(rawCfg.socialLinks)) {
    out.socialLinks = normalizeSocialLinks(rawCfg.socialLinks);
  }
  return out;
}
