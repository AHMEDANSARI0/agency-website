import type {
  ComponentTokenOverrides,
  ContrastWarning,
  ResolvedThemeMode,
  ThemeConfiguration,
  ThemeDesignTokens,
  ThemeTokenSet,
} from "@/types/theme";
import {
  BUILT_IN_THEME_PRESETS,
  DEFAULT_DESIGN_SYSTEM_TOKENS,
  MONTOLAB_CLASSIC_LIGHT_DARK,
  MONTOLAB_CLASSIC_LIGHT_LIGHT,
} from "./presets";

export function sanitizeDesignSystemTokens(
  input?: Partial<ThemeDesignTokens> | null
): ThemeDesignTokens {
  const base: ThemeDesignTokens = {
    typography:
      input?.typography === "editorial" || input?.typography === "technical"
        ? input.typography
        : DEFAULT_DESIGN_SYSTEM_TOKENS.typography,
    buttonStyle:
      input?.buttonStyle === "rounded" || input?.buttonStyle === "sharp"
        ? input.buttonStyle
        : DEFAULT_DESIGN_SYSTEM_TOKENS.buttonStyle,
    borderRadius:
      input?.borderRadius === "compact" || input?.borderRadius === "generous"
        ? input.borderRadius
        : DEFAULT_DESIGN_SYSTEM_TOKENS.borderRadius,
    spacing:
      input?.spacing === "compact" || input?.spacing === "spacious"
        ? input.spacing
        : DEFAULT_DESIGN_SYSTEM_TOKENS.spacing,
    animationIntensity:
      input?.animationIntensity === "subtle" ||
      input?.animationIntensity === "minimal"
        ? input.animationIntensity
        : DEFAULT_DESIGN_SYSTEM_TOKENS.animationIntensity,
  };

  for (const key of ["bodySizeMobile", "bodySizeTablet", "bodySizeDesktop"] as const) {
    const value = input?.[key];
    if (value === "sm" || value === "md" || value === "lg" || value === "xl") base[key] = value;
  }
  for (const key of ["pageTitleSizeMobile", "pageTitleSizeTablet", "pageTitleSizeDesktop", "heroTitleSizeMobile", "heroTitleSizeTablet", "heroTitleSizeDesktop"] as const) {
    const value = input?.[key];
    if (value === "compact" || value === "referenceMobile" || value === "medium" || value === "referenceTablet" || value === "referenceDesktop") base[key] = value;
  }

  if (input?.headingAnimation === "wave" || input?.headingAnimation === "rise" || input?.headingAnimation === "fade" || input?.headingAnimation === "none") {
    base.headingAnimation = input.headingAnimation;
  }
  if (input?.headingAnimationSpeed === "slow" || input?.headingAnimationSpeed === "normal" || input?.headingAnimationSpeed === "fast") {
    base.headingAnimationSpeed = input.headingAnimationSpeed;
  }

  if (input?.bodyFont === "sans" || input?.bodyFont === "system" || input?.bodyFont === "manrope") {
    base.bodyFont = input.bodyFont;
  }

  if (
    input?.headingFont === "preset" ||
    input?.headingFont === "display" ||
    input?.headingFont === "sans" ||
    input?.headingFont === "system" ||
    input?.headingFont === "sora"
  ) {
    base.headingFont = input.headingFont;
  }

  if (
    input?.headingWeight === "400" ||
    input?.headingWeight === "500" ||
    input?.headingWeight === "600"
  ) {
    base.headingWeight = input.headingWeight;
  }

  if (
    input?.bodyLineHeight === "compact" ||
    input?.bodyLineHeight === "relaxed" ||
    input?.bodyLineHeight === "editorial"
  ) {
    base.bodyLineHeight = input.bodyLineHeight;
  }

  if (
    input?.letterSpacing === "tight" ||
    input?.letterSpacing === "normal" ||
    input?.letterSpacing === "editorial"
  ) {
    base.letterSpacing = input.letterSpacing;
  }

  return base;
}

const HEX_REGEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const RGB_REGEX =
  /^rgba?\(\s*(?:25[0-5]|2[0-4]\d|1?\d?\d)\s*,\s*(?:25[0-5]|2[0-4]\d|1?\d?\d)\s*,\s*(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/;
const HSL_REGEX =
  /^hsla?\(\s*(?:360|3[0-5]\d|[12]?\d?\d)(?:deg)?\s*,\s*(?:100|[1-9]?\d)%\s*,\s*(?:100|[1-9]?\d)%(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/;

export function isValidCssColor(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 64) return false;
  if (/[;{}<>\\]/.test(trimmed)) return false;
  return HEX_REGEX.test(trimmed) || RGB_REGEX.test(trimmed) || HSL_REGEX.test(trimmed);
}

function isValidCssShadow(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 220) return false;
  if (/[;{}<>\\]|url\s*\(|expression\s*\(/i.test(trimmed)) return false;
  return true;
}

export function sanitizeTokenSet(
  input: Partial<ThemeTokenSet> | undefined | null,
  fallback: ThemeTokenSet
): ThemeTokenSet {
  const safeColors = { ...fallback.colors };
  const safeComponents = { ...fallback.components };

  if (input?.colors) {
    for (const key of Object.keys(safeColors) as Array<keyof typeof safeColors>) {
      const candidate = input.colors[key];
      if (isValidCssColor(candidate)) {
        safeColors[key] = candidate.trim();
      }
    }
  }

  if (input?.components) {
    const colorComponentKeys = [
      "navbarBg",
      "navbarBorder",
      "footerBg",
      "footerText",
      "cardBg",
      "cardBorder",
      "inputBg",
      "inputBorder",
      "inputFocusRing",
      "dropdownBg",
      "modalBg",
      "modalOverlay",
      "badgeBg",
      "badgeText",
      "buttonDisabledBg",
      "buttonDisabledText",
      "gradientFrom",
      "gradientVia",
      "gradientTo",
    ] as const;

    for (const key of colorComponentKeys) {
      const candidate = input.components[key];
      if (isValidCssColor(candidate)) {
        safeComponents[key] = candidate.trim();
      }
    }

    const optionalColorKeys = [
      "primaryButtonBg",
      "primaryButtonText",
      "primaryButtonHoverBg",
      "primaryButtonHoverText",
      "secondaryButtonBg",
      "secondaryButtonText",
      "secondaryButtonBorder",
      "secondaryButtonHoverBg",
      "secondaryButtonHoverText",
      "secondaryButtonHoverBorder",
      "navbarText",
      "borderSecondary",
      "tertiaryBg",
      "glassBg",
      "glassBorder",
      "electricAccent",
      "cyanAccent",
      "cyanSubtle",
    ] as const;

    for (const optKey of optionalColorKeys) {
      const candidate = input.components[optKey];
      if (isValidCssColor(candidate)) {
        safeComponents[optKey] = candidate.trim();
      }
    }

    if (typeof input.components.buttonContrastGuard === "boolean") {
      safeComponents.buttonContrastGuard = input.components.buttonContrastGuard;
    }

    if (typeof input.components.buttonArrowHover === "boolean") {
      safeComponents.buttonArrowHover = input.components.buttonArrowHover;
    }

    if (isValidCssShadow(input.components.shadowCard)) {
      safeComponents.shadowCard = input.components.shadowCard.trim();
    }
    if (isValidCssShadow(input.components.shadowElevated)) {
      safeComponents.shadowElevated = input.components.shadowElevated.trim();
    }

    if (
      typeof input.components.glowOpacity === "number" &&
      Number.isFinite(input.components.glowOpacity)
    ) {
      safeComponents.glowOpacity = Math.min(
        0.65,
        Math.max(0, Number(input.components.glowOpacity.toFixed(2)))
      );
    }

    if (
      typeof input.components.gradientAngleDeg === "number" &&
      Number.isFinite(input.components.gradientAngleDeg)
    ) {
      safeComponents.gradientAngleDeg = Math.min(
        360,
        Math.max(0, Math.round(input.components.gradientAngleDeg))
      );
    }

    if (
      typeof input.components.gradientIntensity === "number" &&
      Number.isFinite(input.components.gradientIntensity)
    ) {
      safeComponents.gradientIntensity = Math.min(
        100,
        Math.max(0, Math.round(input.components.gradientIntensity))
      );
    }
  }

  return { colors: safeColors, components: safeComponents };
}

interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

export function parseColorToRgb(color: string): RgbTuple | null {
  const trimmed = color.trim();
  if (HEX_REGEX.test(trimmed)) {
    let hex = trimmed.slice(1);
    if (hex.length === 3) {
      hex = hex
        .split("")
        .map((ch) => ch + ch)
        .join("");
    }
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
    };
  }

  const rgbMatch = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (rgbMatch) {
    return {
      r: Number(rgbMatch[1]),
      g: Number(rgbMatch[2]),
      b: Number(rgbMatch[3]),
    };
  }

  const hslMatch = trimmed.match(/^hsla?\(\s*(\d+)(?:deg)?\s*,\s*(\d+)%\s*,\s*(\d+)%/);
  if (hslMatch) {
    const h = Number(hslMatch[1]) / 360;
    const s = Number(hslMatch[2]) / 100;
    const l = Number(hslMatch[3]) / 100;
    if (s === 0) {
      const gray = Math.round(l * 255);
      return { r: gray, g: gray, b: gray };
    }
    const hue2rgb = (p: number, q: number, t: number) => {
      let tn = t;
      if (tn < 0) tn += 1;
      if (tn > 1) tn -= 1;
      if (tn < 1 / 6) return p + (q - p) * 6 * tn;
      if (tn < 1 / 2) return q;
      if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return {
      r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
      g: Math.round(hue2rgb(p, q, h) * 255),
      b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
    };
  }

  return null;
}

function relativeLuminance({ r, g, b }: RgbTuple): number {
  const transform = (channel: number) => {
    const srgb = channel / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * transform(r) + 0.7152 * transform(g) + 0.0722 * transform(b);
}

export function getContrastRatio(foreground: string, background: string): number | null {
  const fg = parseColorToRgb(foreground);
  const bg = parseColorToRgb(background);
  if (!fg || !bg) return null;
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function evaluateThemeContrast(
  mode: ResolvedThemeMode,
  tokens: ThemeTokenSet
): ContrastWarning[] {
  const buttonSurface =
    tokens.components.primaryButtonBg &&
    isValidCssColor(tokens.components.primaryButtonBg)
      ? tokens.components.primaryButtonBg
      : tokens.colors.primary;

  const checks: Array<{
    pairLabel: string;
    fg: string;
    bg: string;
    min: number;
  }> = [
    {
      pairLabel: "Heading on Page Background",
      fg: tokens.colors.heading,
      bg: tokens.colors.background,
      min: 4.5,
    },
    {
      pairLabel: "Body Text on Page Background",
      fg: tokens.colors.body,
      bg: tokens.colors.background,
      min: 4.5,
    },
    {
      pairLabel: "Body Text on Card Surface",
      fg: tokens.colors.body,
      bg: tokens.components.cardBg,
      min: 4.5,
    },
    {
      // WCAG 2.1 SC 1.4.11 / Bold UI CTA control surface threshold
      pairLabel: "Primary Button Label on Primary Button",
      fg: resolveButtonColors(tokens).primaryText,
      bg: buttonSurface,
      min: 3.0,
    },
    {
      pairLabel: "Primary Button Hover Label on Hover Colour",
      fg: resolveButtonColors(tokens).primaryHoverText,
      bg: resolveButtonColors(tokens).primaryHoverBg,
      min: 3.0,
    },
    {
      pairLabel: "Secondary Button Hover Label on Hover Colour",
      fg: resolveButtonColors(tokens).secondaryHoverText,
      bg: resolveButtonColors(tokens).secondaryHoverBg,
      min: 3.0,
    },
    {
      // WCAG 2.1 SC 1.4.11 / Auxiliary metadata threshold
      pairLabel: "Muted Text on Page Background",
      fg: tokens.colors.muted,
      bg: tokens.colors.background,
      min: 3.0,
    },
  ];

  const warnings: ContrastWarning[] = [];
  for (const item of checks) {
    const ratio = getContrastRatio(item.fg, item.bg);
    if (ratio !== null && ratio < item.min) {
      warnings.push({
        mode,
        pairLabel: item.pairLabel,
        foreground: item.fg,
        background: item.bg,
        ratio,
        minimumRequired: item.min,
      });
    }
  }
  return warnings;
}

/** WCAG 2.1 AA minimum for normal-size text (button labels). */
export const BUTTON_MIN_CONTRAST = 4.5;

function rgbToHex({ r, g, b }: RgbTuple): string {
  const hex = (v: number) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}`.toUpperCase();
}

/** Mixes `color` toward black (target 0) or white (target 255) by `amount` (0–1). */
function mixToward({ r, g, b }: RgbTuple, target: 0 | 255, amount: number): RgbTuple {
  const mix = (v: number) => v + (target - v) * amount;
  return { r: mix(r), g: mix(g), b: mix(b) };
}

/** Translucent colours depend on what is behind them, so they are left untouched. */
function isOpaqueColor(value: string): boolean {
  const v = value.trim().toLowerCase();
  if (v === "transparent") return false;
  const alpha = v.match(/^(?:rgba|hsla)\([^)]*,\s*([\d.]+)\s*\)$/);
  return !alpha || Number(alpha[1]) >= 1;
}

export interface ReadableButtonPair {
  bg: string;
  text: string;
  /** True when the stored colours were changed to reach the minimum contrast. */
  adjusted: boolean;
  /** Contrast of the returned pair (null when it could not be measured). */
  ratio: number | null;
}

/**
 * Phase 28 — keeps a button label readable. When `text` on `bg` is below `min`
 * (WCAG AA 4.5:1), the fill is shaded (light text) or tinted (dark text) in 1% steps,
 * just enough. If that cannot reach the minimum, the
 * fill is kept and the text switches to the more readable of white / near-black.
 */
export function ensureReadableButtonPair(
  bg: string,
  text: string,
  min: number = BUTTON_MIN_CONTRAST
): ReadableButtonPair {
  const bgRgb = parseColorToRgb(bg);
  const textRgb = parseColorToRgb(text);
  if (!bgRgb || !textRgb || !isOpaqueColor(bg) || !isOpaqueColor(text)) {
    return { bg, text, adjusted: false, ratio: getContrastRatio(text, bg) };
  }
  const current = getContrastRatio(text, bg) ?? 0;
  if (current >= min) return { bg, text, adjusted: false, ratio: current };

  // Shade (mix with black) for light text, tint (mix with white) for dark text:
  // keeps the colour's character (coral stays coral) better than an HSL lightness change.
  const textIsLighter = relativeLuminance(textRgb) > relativeLuminance(bgRgb);
  for (let step = 1; step <= 100; step++) {
    const candidate = rgbToHex(mixToward(bgRgb, textIsLighter ? 0 : 255, step / 100));
    const ratio = getContrastRatio(text, candidate) ?? 0;
    if (ratio >= min) return { bg: candidate, text, adjusted: true, ratio };
  }
  const white = getContrastRatio("#FFFFFF", bg) ?? 0;
  const ink = getContrastRatio("#111114", bg) ?? 0;
  const bestText = white >= ink ? "#FFFFFF" : "#111114";
  return { bg, text: bestText, adjusted: true, ratio: Math.max(white, ink) };
}

export interface ResolvedButtonColors {
  primaryBg: string;
  primaryText: string;
  primaryHoverBg: string;
  primaryHoverText: string;
  secondaryBg: string;
  secondaryText: string;
  secondaryBorder: string;
  secondaryHoverBg: string;
  secondaryHoverText: string;
  secondaryHoverBorder: string;
}

/**
 * Phase 25 — resolves the two global button types (Primary filled, Secondary
 * outline) from a token set. Missing keys fall back to the semantic colours so
 * older stored themes still render sensible buttons.
 */
export function resolveButtonColors(
  tokens: ThemeTokenSet,
  overrides?: ComponentTokenOverrides
): ResolvedButtonColors {
  const c = tokens.colors;
  const comp = tokens.components;
  const pick = (value: string | undefined, fallback: string) =>
    value && isValidCssColor(value) ? value.trim() : fallback;
  const primaryBg = pick(
    overrides?.primaryButtonBg,
    pick(comp.primaryButtonBg, c.primary)
  );
  const primaryHoverBg = pick(comp.primaryButtonHoverBg, c.secondary);
  const secondaryHoverBg = pick(comp.secondaryButtonHoverBg, c.secondary);
  const resolved: ResolvedButtonColors = {
    primaryBg,
    primaryText: pick(comp.primaryButtonText, c.primaryForeground),
    primaryHoverBg,
    primaryHoverText: pick(comp.primaryButtonHoverText, c.secondaryForeground),
    secondaryBg: pick(comp.secondaryButtonBg, "transparent"),
    secondaryText: pick(comp.secondaryButtonText, c.heading),
    secondaryBorder: pick(comp.secondaryButtonBorder, c.borderStrong),
    secondaryHoverBg,
    secondaryHoverText: pick(comp.secondaryButtonHoverText, c.secondaryForeground),
    secondaryHoverBorder: pick(comp.secondaryButtonHoverBorder, secondaryHoverBg),
  };
  return comp.buttonContrastGuard === false ? resolved : applyButtonContrastGuard(resolved);
}

/**
 * Phase 28 — Admin → Theme → Buttons → "Keep button text readable" (on by default).
 * Filled states (primary, primary hover, secondary hover, an opaque secondary fill)
 * get the minimum fill adjustment needed for 4.5:1. A border that matched its fill
 * follows the adjusted fill so the button keeps its look.
 */
export function applyButtonContrastGuard(b: ResolvedButtonColors): ResolvedButtonColors {
  const primary = ensureReadableButtonPair(b.primaryBg, b.primaryText);
  const primaryHover = ensureReadableButtonPair(b.primaryHoverBg, b.primaryHoverText);
  const secondary = ensureReadableButtonPair(b.secondaryBg, b.secondaryText);
  const secondaryHover = ensureReadableButtonPair(b.secondaryHoverBg, b.secondaryHoverText);
  const follow = (border: string, oldFill: string, newFill: string) =>
    border.trim().toLowerCase() === oldFill.trim().toLowerCase() ? newFill : border;
  return {
    primaryBg: primary.bg,
    primaryText: primary.text,
    primaryHoverBg: primaryHover.bg,
    primaryHoverText: primaryHover.text,
    secondaryBg: secondary.bg,
    secondaryText: secondary.text,
    secondaryBorder: follow(b.secondaryBorder, b.secondaryBg, secondary.bg),
    secondaryHoverBg: secondaryHover.bg,
    secondaryHoverText: secondaryHover.text,
    secondaryHoverBorder: follow(b.secondaryHoverBorder, b.secondaryHoverBg, secondaryHover.bg),
  };
}

/** Phase 38.2 — CSS variables behind Admin → Theme → Buttons → "Arrow hover on every button". */
export function buttonArrowCssLines(enabled: boolean): Array<[string, string]> {
  return [
    ["--mt-button-arrow-display", enabled ? "block" : "none"],
    ["--mt-button-arrow-shift", enabled ? "10px" : "0px"],
    ["--mt-button-own-chev-display", enabled ? "none" : "inline-block"],
  ];
}

function buttonCssLines(prefix: string, b: ResolvedButtonColors): Array<[string, string]> {
  return [
    [`${prefix}-primary-bg`, b.primaryBg],
    [`${prefix}-primary-text`, b.primaryText],
    [`${prefix}-primary-hover-bg`, b.primaryHoverBg],
    [`${prefix}-primary-hover-text`, b.primaryHoverText],
    [`${prefix}-secondary-bg`, b.secondaryBg],
    [`${prefix}-secondary-text`, b.secondaryText],
    [`${prefix}-secondary-border`, b.secondaryBorder],
    [`${prefix}-secondary-hover-bg`, b.secondaryHoverBg],
    [`${prefix}-secondary-hover-text`, b.secondaryHoverText],
    [`${prefix}-secondary-hover-border`, b.secondaryHoverBorder],
  ];
}

function tokenSetToCssDeclarations(
  tokens: ThemeTokenSet,
  mode: ResolvedThemeMode,
  overrides?: ComponentTokenOverrides,
  designSystem?: ThemeDesignTokens,
  darkIslandTokens?: ThemeTokenSet
): string {
  const c = tokens.colors;
  const comp = tokens.components;
  const primaryColor =
    overrides?.primaryButtonBg && isValidCssColor(overrides.primaryButtonBg)
      ? overrides.primaryButtonBg
      : c.primary;
  // Phase 25: the primary button colour is ONE brand setting — dark sections of the
  // page (image headers, dark cards, footer) use the same primary fill/text as the
  // page itself. Their hover + outline colours come from the dark scheme so they
  // stay visible on a dark background.
  const pageButtons = resolveButtonColors(tokens, overrides);
  // Legacy `--mt-btn-primary-bg` and the glow follow the (contrast-guarded) button fill.
  const primaryButtonBg = pageButtons.primaryBg;
  const islandButtons: ResolvedButtonColors = {
    ...resolveButtonColors(darkIslandTokens ?? tokens),
    primaryBg: pageButtons.primaryBg,
    primaryText: pageButtons.primaryText,
  };
  const navbarBg =
    overrides?.navbarBg && isValidCssColor(overrides.navbarBg) ? overrides.navbarBg : comp.navbarBg;
  const footerBg =
    overrides?.footerBg && isValidCssColor(overrides.footerBg)
      ? overrides.footerBg
      : mode === "light"
        ? c.surfaceMuted
        : comp.footerBg || c.background;
  const footerText = mode === "light" ? c.body : comp.footerText || c.body;
  const cardBg =
    overrides?.cardBg && isValidCssColor(overrides.cardBg) ? overrides.cardBg : comp.cardBg;
  const badgeBg =
    overrides?.badgeBg && isValidCssColor(overrides.badgeBg) ? overrides.badgeBg : comp.badgeBg;

  const navbarText = comp.navbarText || c.heading;
  const alpha = (comp.gradientIntensity / 100).toFixed(2);
  const primaryRgb = parseColorToRgb(primaryColor) ?? { r: 79, g: 70, b: 229 };
  const btnRgb = parseColorToRgb(primaryButtonBg) ?? primaryRgb;
  const fgRgb = parseColorToRgb(comp.gradientFrom) ?? primaryRgb;
  const toRgb = parseColorToRgb(comp.gradientTo) ?? { r: 37, g: 99, b: 235 };

  const glassBg =
    comp.glassBg && isValidCssColor(comp.glassBg)
      ? comp.glassBg
      : mode === "light"
        ? "rgba(255, 255, 255, 0.78)"
        : "rgba(15, 22, 36, 0.76)";
  const glassBorder =
    comp.glassBorder && isValidCssColor(comp.glassBorder)
      ? comp.glassBorder
      : mode === "light"
        ? "rgba(226, 232, 240, 0.85)"
        : "rgba(148, 163, 184, 0.16)";
  const electricColor =
    comp.electricAccent && isValidCssColor(comp.electricAccent)
      ? comp.electricAccent
      : mode === "light"
        ? "#2563EB"
        : "#3B82F6";
  const cyanColor =
    comp.cyanAccent && isValidCssColor(comp.cyanAccent)
      ? comp.cyanAccent
      : mode === "light"
        ? "#0284C7"
        : "#22D3EE";
  const cyanSubtle =
    comp.cyanSubtle && isValidCssColor(comp.cyanSubtle)
      ? comp.cyanSubtle
      : mode === "light"
        ? "rgba(2, 132, 199, 0.09)"
        : "rgba(34, 211, 238, 0.13)";

  const glowAlpha =
    typeof comp.glowOpacity === "number"
      ? comp.glowOpacity
      : mode === "light"
        ? 0.34
        : 0.48;
  const shadowGlow =
    mode === "light"
      ? `0 10px 28px -8px rgba(${btnRgb.r}, ${btnRgb.g}, ${btnRgb.b}, ${glowAlpha})`
      : `0 12px 34px -8px rgba(${btnRgb.r}, ${btnRgb.g}, ${btnRgb.b}, ${glowAlpha})`;

  const dIsland = darkIslandTokens ?? tokens;
  const darkPrimaryRgb =
    parseColorToRgb(dIsland.colors.primary) ?? { r: 79, g: 70, b: 229 };

  const lines: Array<[string, string]> = [
    ["--mt-color-primary", primaryColor],
    ["--mt-btn-primary-bg", primaryButtonBg],
    ["--mt-color-primary-hover", c.primaryHover],
    ["--mt-color-primary-active", c.primaryActive],
    ["--mt-color-primary-fg", c.primaryForeground],
    ["--mt-color-secondary", c.secondary],
    ["--mt-color-secondary-fg", c.secondaryForeground],
    ["--mt-color-accent", c.accent],
    ["--mt-color-accent-subtle", c.accentSubtle],
    ["--mt-color-electric", electricColor],
    ["--mt-color-cyan", cyanColor],
    ["--mt-color-cyan-subtle", cyanSubtle],
    ["--mt-color-bg", c.background],
    ["--mt-color-bg-tertiary", comp.tertiaryBg || c.surfaceMuted],
    ["--mt-color-surface", c.surface],
    ["--mt-color-surface-elevated", c.surfaceElevated],
    ["--mt-color-surface-muted", c.surfaceMuted],
    ["--mt-color-heading", c.heading],
    ["--mt-color-body", c.body],
    ["--mt-color-muted", c.muted],
    ["--mt-color-border", c.border],
    ["--mt-color-border-subtle", comp.borderSecondary || c.border],
    ["--mt-color-border-strong", c.borderStrong],
    ["--mt-color-link", c.link],
    ["--mt-color-link-hover", c.linkHover],
    ["--mt-color-link-active", c.linkActive],
    ["--mt-color-success", c.success],
    ["--mt-color-warning", c.warning],
    ["--mt-color-error", c.error],
    ["--mt-surface-navbar", navbarBg],
    ["--mt-border-navbar", comp.navbarBorder],
    ["--mt-text-navbar", navbarText],
    ["--mt-surface-footer", footerBg],
    ["--mt-text-footer", footerText],
    ["--mt-surface-card", cardBg],
    ["--mt-border-card", comp.cardBorder],
    ["--mt-surface-input", comp.inputBg],
    ["--mt-border-input", comp.inputBorder],
    ["--mt-ring-focus", comp.inputFocusRing],
    ["--mt-surface-dropdown", comp.dropdownBg],
    ["--mt-surface-modal", comp.modalBg],
    ["--mt-overlay-modal", comp.modalOverlay],
    ["--mt-surface-badge", badgeBg],
    ["--mt-text-badge", comp.badgeText],
    ["--mt-btn-disabled-bg", comp.buttonDisabledBg],
    ["--mt-btn-disabled-text", comp.buttonDisabledText],
    ["--mt-surface-glass", glassBg],
    ["--mt-border-glass", glassBorder],
    ["--mt-gradient-from", comp.gradientFrom],
    ["--mt-gradient-via", comp.gradientVia],
    ["--mt-gradient-to", comp.gradientTo],
    [
      "--mt-gradient-brand",
      `linear-gradient(${comp.gradientAngleDeg}deg, ${comp.gradientFrom}, ${comp.gradientVia}, ${comp.gradientTo})`,
    ],
    [
      "--mt-gradient-hero",
      `radial-gradient(circle at 18% 12%, rgba(${fgRgb.r}, ${fgRgb.g}, ${fgRgb.b}, ${alpha}), transparent 50%), radial-gradient(circle at 82% 8%, rgba(${toRgb.r}, ${toRgb.g}, ${toRgb.b}, ${alpha}), transparent 46%)`,
    ],
    [
      "--mt-gradient-cta-banner",
      `radial-gradient(110% 95% at 50% 100%, rgba(${darkPrimaryRgb.r}, ${darkPrimaryRgb.g}, ${darkPrimaryRgb.b}, 0.22) 0%, ${dIsland.colors.surface} 46%, ${dIsland.colors.background} 100%)`,
    ],
    ["--mt-dark-island-bg", dIsland.colors.background],
    ["--mt-dark-island-surface", dIsland.colors.surface],
    ["--mt-dark-island-elevated", dIsland.colors.surfaceElevated],
    ["--mt-dark-island-muted", dIsland.colors.surfaceMuted],
    ["--mt-dark-island-heading", dIsland.colors.heading],
    ["--mt-dark-island-body", dIsland.colors.body],
    ["--mt-dark-island-text-muted", dIsland.colors.muted],
    ["--mt-dark-island-border", dIsland.colors.border],
    ["--mt-dark-island-primary", dIsland.colors.primary],
    ["--mt-dark-island-primary-hover", dIsland.colors.primaryHover],
    ["--mt-dark-island-primary-active", dIsland.colors.primaryActive],
    ["--mt-dark-island-primary-fg", dIsland.colors.primaryForeground],
    [
      "--mt-dark-island-btn-primary-bg",
      dIsland.components.primaryButtonBg || dIsland.colors.primary,
    ],
    ...buttonCssLines("--mt-button", pageButtons),
    // Phase 38.2: the shared arrow hover (mt-buttons.css), on unless switched off.
    ...buttonArrowCssLines(comp.buttonArrowHover !== false),
    ...buttonCssLines("--mt-dark-island-button", islandButtons),
    ["--mt-dark-island-accent", dIsland.colors.accent],
    ["--mt-dark-island-accent-subtle", dIsland.colors.accentSubtle],
    ["--mt-shadow-card", comp.shadowCard],
    ["--mt-shadow-elevated", comp.shadowElevated],
    ["--mt-shadow-glow", shadowGlow],
    ["--mt-spotlight-color", `rgba(${primaryRgb.r}, ${primaryRgb.g}, ${primaryRgb.b}, 0.08)`],
  ];

  const ds = sanitizeDesignSystemTokens(designSystem);
  const radiusScale =
    ds.borderRadius === "compact"
      ? { sm: "0.375rem", control: "0.5rem", card: "0.625rem", feature: "1rem" }
      : ds.borderRadius === "generous"
        ? { sm: "0.625rem", control: "0.875rem", card: "1.375rem", feature: "2rem" }
        : { sm: "0.5rem", control: "0.625rem", card: "1rem", feature: "1.5rem" };

  const buttonRadius =
    ds.buttonStyle === "sharp"
      ? "0.375rem"
      : ds.buttonStyle === "rounded"
        ? "0.625rem"
        : "9999px";

  const sectionPy =
    ds.spacing === "compact"
      ? "clamp(3.25rem, 5vw, 4.5rem)"
      : ds.spacing === "spacious"
        ? "clamp(5.25rem, 8.5vw, 8rem)"
        : "clamp(4.5rem, 7vw, 6.75rem)";

  const headingTracking =
    ds.letterSpacing === "tight"
      ? "-0.036em"
      : ds.letterSpacing === "editorial"
        ? "-0.018em"
        : ds.letterSpacing === "normal"
          ? "-0.026em"
          : ds.typography === "editorial"
            ? "-0.028em"
            : ds.typography === "technical"
              ? "-0.036em"
              : "-0.028em";

  const headingWeight =
    ds.headingWeight === "400"
      ? "400"
      : ds.headingWeight === "500"
        ? "500"
        : "600";

  const bodyLeading =
    ds.bodyLineHeight === "compact"
      ? "1.54"
      : ds.bodyLineHeight === "editorial"
        ? "1.74"
        : "1.65";

  const presetHeadingFont =
    ds.typography === "editorial" || ds.typography === "technical"
      ? "var(--font-sans), Inter, system-ui, -apple-system, sans-serif"
      : "var(--font-display), var(--font-sans), system-ui, sans-serif";
  const fontHeading =
    ds.headingFont === "sora"
      ? "var(--font-mt-sora), var(--font-sans), system-ui, sans-serif"
      : ds.headingFont === "display"
        ? "var(--font-display), var(--font-sans), system-ui, sans-serif"
        : ds.headingFont === "sans"
          ? "var(--font-sans), Inter, system-ui, -apple-system, sans-serif"
          : ds.headingFont === "system"
            ? "system-ui, -apple-system, sans-serif"
            : presetHeadingFont;

  const fontBody =
    ds.bodyFont === "manrope"
      ? "var(--font-mt-manrope), var(--font-sans), Inter, system-ui, sans-serif"
      : ds.bodyFont === "system"
        ? "system-ui, -apple-system, sans-serif"
        : "var(--font-sans), Inter, system-ui, -apple-system, sans-serif";

  const motionScale =
    ds.animationIntensity === "minimal"
      ? "0"
      : ds.animationIntensity === "subtle"
        ? "0.55"
        : "1";

  const bodySizes = { sm: "0.875rem", md: "1rem", lg: "1.125rem", xl: "1.25rem" } as const;
  const pageTitleSizes = { compact: "2.25rem", referenceMobile: "2.5rem", medium: "3rem", referenceTablet: "3.75rem", referenceDesktop: "5rem" } as const;

  lines.push(
    ["--mt-hero-title-size-mobile", ds.heroTitleSizeMobile ? pageTitleSizes[ds.heroTitleSizeMobile] : "initial"],
    ["--mt-hero-title-size-tablet", ds.heroTitleSizeTablet ? pageTitleSizes[ds.heroTitleSizeTablet] : "initial"],
    ["--mt-hero-title-size-desktop", ds.heroTitleSizeDesktop ? pageTitleSizes[ds.heroTitleSizeDesktop] : "initial"],
    ["--mt-page-title-size-mobile", ds.pageTitleSizeMobile ? pageTitleSizes[ds.pageTitleSizeMobile] : "initial"],
    ["--mt-page-title-size-tablet", ds.pageTitleSizeTablet ? pageTitleSizes[ds.pageTitleSizeTablet] : "initial"],
    ["--mt-page-title-size-desktop", ds.pageTitleSizeDesktop ? pageTitleSizes[ds.pageTitleSizeDesktop] : "initial"],
    ["--mt-body-size-mobile", ds.bodySizeMobile ? bodySizes[ds.bodySizeMobile] : "initial"],
    ["--mt-body-size-tablet", ds.bodySizeTablet ? bodySizes[ds.bodySizeTablet] : "initial"],
    ["--mt-body-size-desktop", ds.bodySizeDesktop ? bodySizes[ds.bodySizeDesktop] : "initial"],
    ["--mt-font-heading", fontHeading],
    ["--mt-font-body", fontBody],
    ["--mt-heading-weight", headingWeight],
    ["--mt-body-leading", bodyLeading],
    ["--mt-radius-sm", radiusScale.sm],
    ["--mt-radius-control", radiusScale.control],
    ["--mt-radius-card", radiusScale.card],
    ["--mt-radius-feature", radiusScale.feature],
    ["--mt-radius-button", buttonRadius],
    ["--mt-radius-mt-btn", "1.0625rem"],
    ["--mt-radius-mt-card", "1.5rem"],
    ["--mt-radius-mt-chip", "0.875rem"],
    ["--mt-section-py", sectionPy],
    ["--mt-heading-tracking", headingTracking],
    ["--mt-motion-scale", motionScale],
    ...headingAnimationVars(ds.headingAnimation, ds.headingAnimationSpeed)
  );

  return lines.map(([k, v]) => `  ${k}: ${v};`).join("\n");
}

/**
 * Phase 20 — heading text animation (Admin → Theme → Heading text animation).
 * wave = letters rise one by one (footer style), rise = whole lines rise,
 * fade = letters fade in one by one, none = no heading animation.
 */
export function headingAnimationVars(
  style: ThemeDesignTokens["headingAnimation"],
  speed: ThemeDesignTokens["headingAnimationSpeed"]
): Array<[string, string]> {
  const mode = style === "rise" || style === "fade" || style === "none" ? style : "wave";
  const pace = speed === "slow" || speed === "fast" ? speed : "normal";
  const step = { slow: 22, normal: 14, fast: 8 }[pace];
  const dur = { slow: 760, normal: 560, fast: 400 }[pace];
  return [
    ["--mt-wave-y", mode === "wave" || mode === "rise" ? "114%" : "0%"],
    ["--mt-wave-o", mode === "none" ? "1" : "0"],
    ["--mt-wave-step", mode === "wave" || mode === "fade" ? `${step}ms` : "0ms"],
    ["--mt-wave-dur", mode === "none" ? "0ms" : `${dur}ms`],
    ["--mt-wave-max", `${step * 60}ms`],
  ];
}

/**
 * `.mt-light-surface` = the page content surface. Since Phase 24 it re-applies the
 * light tokens only in light mode; in dark mode it simply inherits the root dark
 * tokens, so every page follows Admin → Theme. `:where()` keeps the selector at
 * class specificity so an element that is also `.mt-dark-surface` stays a dark
 * island in both modes.
 */
export function buildThemeCssVariables(config?: Partial<ThemeConfiguration> | null): string {
  const allPresets = [
    ...BUILT_IN_THEME_PRESETS,
    ...(Array.isArray(config?.customPresets) ? config.customPresets : []),
  ];
  const activePreset = config?.publishedRender
    ? config.publishedRender.activePreset
    : allPresets.find((p) => p.id === config?.activePresetId);
  // Phase 25: the safe fallback is Montolab Classic Light (the only built-in theme).
  const lightFallback = activePreset?.light ?? MONTOLAB_CLASSIC_LIGHT_LIGHT;
  const darkFallback = activePreset?.dark ?? MONTOLAB_CLASSIC_LIGHT_DARK;

  const safeLight = sanitizeTokenSet(config?.published?.light, lightFallback);
  const safeDark = sanitizeTokenSet(config?.published?.dark, darkFallback);
  const safeDesign = sanitizeDesignSystemTokens(
    config?.publishedRender
      ? config.publishedRender.designSystem
      : config?.designSystem ?? activePreset?.designSystem
  );

  const lightCss = tokenSetToCssDeclarations(
    safeLight,
    "light",
    config?.published?.overrides?.light,
    safeDesign,
    safeDark
  );
  const darkCss = tokenSetToCssDeclarations(
    safeDark,
    "dark",
    config?.published?.overrides?.dark,
    safeDesign,
    safeDark
  );

  // Each token set is emitted once: the light set serves the root and light
  // content surfaces, the dark set serves dark mode and dark islands. Same
  // specificity and order as the former four blocks (light first, dark last),
  // so an element that is both a light and a dark surface still resolves dark.
  // Phase 25: the primary button colour of the active mode, readable inside dark
  // sections of the light site (they re-apply the dark set, but the primary fill
  // is one brand setting). Only the root/mode selectors define it.
  const lightBrand = resolveButtonColors(safeLight, config?.published?.overrides?.light);
  const darkBrand = resolveButtonColors(safeDark, config?.published?.overrides?.dark);
  const brandLines = (b: ResolvedButtonColors) =>
    `  --mt-brand-button-primary-bg: ${b.primaryBg};\n  --mt-brand-button-primary-text: ${b.primaryText};`;

  return `:where(:root:not(.dark):not([data-theme="dark"])) .mt-light-surface, :root, [data-theme="light"] {\n${lightCss}\n}\n\n.mt-dark-surface, [data-theme="dark"], .dark {\n${darkCss}\n}\n\n:root, [data-theme="light"] {\n${brandLines(lightBrand)}\n}\n\n[data-theme="dark"], .dark {\n${brandLines(darkBrand)}\n}`;
}
