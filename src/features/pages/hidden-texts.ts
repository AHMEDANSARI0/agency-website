/**
 * Phase 48 — "empty = hidden" for the built-in pages.
 *
 * Before, clearing a text in the page builder silently brought the built-in
 * text back (a blank value meant "use the default"), so the owner could not
 * remove a label, a paragraph or a button. Now the builder records the keys
 * the owner emptied in `hiddenTexts` (hero config for the header + page
 * content, cta_banner config for the closing banner) and the site renders
 * nothing for them. A plain blank value written by older editors still means
 * "default", so saved pages keep looking exactly the same.
 */

export const HIDDEN_TEXTS_KEY = "hiddenTexts";

/** Header keys stored in the hero section's hiddenTexts. */
export const HEADER_HIDDEN_KEYS = ["badgeLabel", "subtitle", "watermarkLabel"] as const;
/** Closing-banner keys stored in the cta_banner section's hiddenTexts. */
export const BANNER_HIDDEN_KEYS = ["badgeLabel", "subtitle", "ctaLabel", "secondaryCtaLabel"] as const;

const KEY_RE = /^[A-Za-z][A-Za-z0-9_]{0,59}$/;

type Cfg = Record<string, unknown> | null | undefined;

/** The keys the owner chose to hide (unknown shapes are ignored). */
export function hiddenTextKeys(cfg: Cfg): string[] {
  const raw = cfg?.[HIDDEN_TEXTS_KEY];
  return Array.isArray(raw) ? raw.filter((k): k is string => typeof k === "string" && KEY_RE.test(k)) : [];
}

export function isTextHidden(cfg: Cfg, key: string): boolean {
  return hiddenTextKeys(cfg).includes(key);
}

/** API sanitizer: a short list of plain keys (or undefined when absent / invalid). */
export function sanitizeHiddenTexts(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const keys = raw.filter((k): k is string => typeof k === "string" && KEY_RE.test(k));
  return Array.from(new Set(keys)).slice(0, 300);
}

/**
 * Texts that may never be hidden: an empty value falls back to the built-in
 * text (breadcrumb names, the contact form's button and field names).
 */
export const ALWAYS_SHOWN_KEYS: readonly string[] = [
  "contactBreadcrumbLabel",
  "blogBreadcrumbLabel",
  "svcBreadcrumbLabel",
  "pageBreadcrumbLabel",
  "teamCrumbParent",
  "formButtonLabel",
  "formNamePlaceholder",
  "formEmailPlaceholder",
  "formSubjectPlaceholder",
  "formMessagePlaceholder",
  "formPrivacyLabel",
  "formAgainLabel",
  "blogSearchPlaceholder",
  "blogReadTimeSuffix",
];
