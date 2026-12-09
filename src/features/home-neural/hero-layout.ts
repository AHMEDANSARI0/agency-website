/**
 * Phase 26 — Admin-controlled layout of the neural home hero copy block.
 *
 * The owner picks a vertical alignment (top / middle / bottom) and paddings for
 * desktop and mobile in the page editor. Nothing is hard-coded in the slider:
 * values become CSS custom properties on `.nx-hero`, and `home-neural.css`
 * reads them (with the defaults below as fallbacks).
 *
 * Desktop paddings are "design px at 1440px wide" and scale fluidly down to 60%
 * on smaller laptops/tablets; mobile paddings (< 768px) are used as-is. The top
 * padding is measured from under the overlay menu, so equal top and bottom
 * padding puts the copy exactly in the middle of the visible hero area.
 */
export const HERO_ALIGN_OPTIONS = ["top", "center", "bottom"] as const;
export type HeroAlign = (typeof HERO_ALIGN_OPTIONS)[number];

export const HERO_ALIGN_LABELS: Record<HeroAlign, string> = {
  top: "Top",
  center: "Middle",
  bottom: "Bottom",
};

export const HERO_PAD_KEYS = [
  "heroPadTop",
  "heroPadBottom",
  "heroPadSide",
  "heroPadTopMobile",
  "heroPadBottomMobile",
  "heroPadSideMobile",
] as const;
export type HeroPadKey = (typeof HERO_PAD_KEYS)[number];

export const HERO_PAD_MAX = 320;

/** Defaults (px). `heroPadSide: null` = left edge aligned with the page container. */
export const HERO_LAYOUT_DEFAULTS: { heroAlign: HeroAlign } & Record<HeroPadKey, number | null> = {
  heroAlign: "center",
  heroPadTop: 56,
  heroPadBottom: 56,
  heroPadSide: null,
  heroPadTopMobile: 24,
  heroPadBottomMobile: 72,
  heroPadSideMobile: 22,
};

export const HERO_PAD_FIELDS: { key: HeroPadKey; label: string; device: "desktop" | "mobile" }[] = [
  { key: "heroPadTop", label: "Top", device: "desktop" },
  { key: "heroPadBottom", label: "Bottom", device: "desktop" },
  { key: "heroPadSide", label: "Left / right", device: "desktop" },
  { key: "heroPadTopMobile", label: "Top", device: "mobile" },
  { key: "heroPadBottomMobile", label: "Bottom", device: "mobile" },
  { key: "heroPadSideMobile", label: "Left / right", device: "mobile" },
];

export function isHeroAlign(value: unknown): value is HeroAlign {
  return typeof value === "string" && (HERO_ALIGN_OPTIONS as readonly string[]).includes(value);
}

/** A padding value from config: whole px in [0, HERO_PAD_MAX], or undefined (= default). */
export function heroPadValue(value: unknown): number | undefined {
  if (value === "" || value === null || value === undefined || typeof value === "boolean") return undefined;
  const n = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isFinite(n)) return undefined;
  return Math.min(HERO_PAD_MAX, Math.max(0, Math.round(n)));
}

/** Whitelist for the page save route (unknown keys are dropped there). */
export function sanitizeHeroLayout(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (isHeroAlign(raw.heroAlign)) out.heroAlign = raw.heroAlign;
  for (const key of HERO_PAD_KEYS) {
    const v = heroPadValue(raw[key]);
    if (v !== undefined) out[key] = v;
  }
  return out;
}

/** Desktop design px → fluid length (full value at ≥1440px, never below 60%). */
export function fluidPx(px: number): string {
  if (px <= 0) return "0px";
  const min = Math.round(px * 0.6);
  const vw = Number((px / 14.4).toFixed(3));
  return `clamp(${min}px, ${vw}vw, ${px}px)`;
}

const JUSTIFY: Record<HeroAlign, string> = { top: "flex-start", center: "center", bottom: "flex-end" };

/** CSS custom properties for `.nx-hero` (only the values the owner changed). */
export function heroLayoutVars(config: Record<string, unknown> | undefined | null): Record<string, string> {
  const cfg = config ?? {};
  const vars: Record<string, string> = {};
  if (isHeroAlign(cfg.heroAlign)) vars["--nx-hero-justify"] = JUSTIFY[cfg.heroAlign];
  const desk: [HeroPadKey, string][] = [
    ["heroPadTop", "--nx-hero-pt"],
    ["heroPadBottom", "--nx-hero-pb"],
    ["heroPadSide", "--nx-hero-px"],
  ];
  for (const [key, cssVar] of desk) {
    const v = heroPadValue(cfg[key]);
    if (v !== undefined) vars[cssVar] = fluidPx(v);
  }
  const mob: [HeroPadKey, string][] = [
    ["heroPadTopMobile", "--nx-hero-pt-m"],
    ["heroPadBottomMobile", "--nx-hero-pb-m"],
    ["heroPadSideMobile", "--nx-hero-px-m"],
  ];
  for (const [key, cssVar] of mob) {
    const v = heroPadValue(cfg[key]);
    if (v !== undefined) vars[cssVar] = `${v}px`;
  }
  return vars;
}
