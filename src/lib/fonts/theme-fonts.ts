import type { ThemeConfiguration, ThemeDesignTokens } from "@/types/theme";
import { BUILT_IN_THEME_PRESETS } from "@/features/themes/presets";
import { SELF_HOSTED_FONTS, type SelfHostedFontKey } from "@/lib/fonts/self-hosted-fonts";

/**
 * Phase 38 — which self-hosted font files a page really needs.
 *
 * Same choices as buildThemeCssVariables (Theme editor → Typography), so the
 * preload always matches the font the headings are drawn with. `null` = the
 * visitor's system font (nothing to download).
 */

type DesignChoice = Pick<Partial<ThemeDesignTokens>, "headingFont" | "bodyFont" | "typography">;

/** The published design system, resolved exactly like the theme CSS. */
export function publishedDesignChoice(config?: Partial<ThemeConfiguration> | null): DesignChoice {
  if (!config) return {};
  if (config.publishedRender) return config.publishedRender.designSystem ?? {};
  if (config.designSystem) return config.designSystem;
  const presets = [
    ...BUILT_IN_THEME_PRESETS,
    ...(Array.isArray(config.customPresets) ? config.customPresets : []),
  ];
  return presets.find((p) => p.id === config.activePresetId)?.designSystem ?? {};
}

export function themeHeadingFontKey(ds: DesignChoice): SelfHostedFontKey | null {
  switch (ds.headingFont) {
    case "sora":
      return "Sora";
    case "display":
      return "Plus_Jakarta_Sans";
    case "sans":
      return "Inter";
    case "system":
      return null;
    default:
      return ds.typography === "editorial" || ds.typography === "technical"
        ? "Inter"
        : "Plus_Jakarta_Sans";
  }
}

export function themeBodyFontKey(ds: DesignChoice): SelfHostedFontKey | null {
  if (ds.bodyFont === "manrope") return "Manrope";
  if (ds.bodyFont === "system") return null;
  return "Inter";
}

/** The latin file of a family: the only one English pages download. */
export function latinFontFile(key: SelfHostedFontKey | null): string | null {
  if (!key) return null;
  const font = SELF_HOSTED_FONTS[key];
  return font.preloadHref ?? font.files.find((f) => /-latin\.[0-9a-f]+\.woff2$/.test(f)) ?? null;
}

/**
 * The one font file worth preloading on a theme-styled page: the heading font
 * (page titles are the biggest text above the fold). The body font is found by
 * the browser from the CSS a moment later, so it never competes with the hero
 * image. Returns null when the headings use the system font.
 */
export function themeHeadingPreloadHref(config?: Partial<ThemeConfiguration> | null): string | null {
  return latinFontFile(themeHeadingFontKey(publishedDesignChoice(config)));
}
