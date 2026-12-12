import type { BrandAssetConfig, ShareCardSettings } from "@/types/brand";

/** Phase 32 — defaults for the link-preview card (see ShareCardSettings). */
export const DEFAULT_SHARE_CARD: ShareCardSettings = {
  mode: "auto",
  style: "light",
  accentColor: null,
  eyebrow: "",
  headline: "",
  subline: "",
  badge: "",
  showBadge: true,
  ctaLabel: "",
  showCta: true,
  perPageCards: true,
};

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const LIMITS = { eyebrow: 80, headline: 140, subline: 220, badge: 60, ctaLabel: 40 } as const;

function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  // Plain text only: no tags / control characters, single spaces.
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** Accepts anything (stored JSON, request body) and returns a complete, safe settings object. */
export function normalizeShareCard(raw: unknown): ShareCardSettings {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const accent = typeof r.accentColor === "string" ? r.accentColor.trim() : "";
  return {
    mode: r.mode === "custom" ? "custom" : "auto",
    style: r.style === "dark" ? "dark" : "light",
    accentColor: HEX.test(accent) ? accent.toUpperCase() : null,
    eyebrow: cleanText(r.eyebrow, LIMITS.eyebrow),
    headline: cleanText(r.headline, LIMITS.headline),
    subline: cleanText(r.subline, LIMITS.subline),
    badge: cleanText(r.badge, LIMITS.badge),
    showBadge: r.showBadge !== false,
    ctaLabel: cleanText(r.ctaLabel, LIMITS.ctaLabel),
    showCta: r.showCta !== false,
    perPageCards: r.perPageCards !== false,
  };
}

export function getShareCardSettings(brand: Pick<BrandAssetConfig, "shareCard"> | null | undefined): ShareCardSettings {
  return normalizeShareCard(brand?.shareCard);
}

export const SHARE_CARD_TEXT_LIMITS = LIMITS;
