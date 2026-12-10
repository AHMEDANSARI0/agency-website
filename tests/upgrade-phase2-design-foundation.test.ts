import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildThemeCssVariables,
  evaluateThemeContrast,
  getContrastRatio,
  isValidCssColor,
} from "@/features/themes/color-utils";
import {
  BUILT_IN_THEME_PRESETS,
  DEFAULT_THEME_PRESET_ID,
  MONTOLAB_DARK_TOKENS,
  MONTOLAB_LIGHT_TOKENS,
  createDefaultThemeConfiguration,
  normalizeStoredThemeConfig,
} from "@/features/themes/presets";
import type { ThemeConfiguration } from "@/types/theme";

describe("Upgrade Phase 2 — Light-First Design Foundation, CSS Token Architecture & Brand System", () => {
  // Phase 24.2: the owner reverted the Phase 24 dark default to Montolab Classic Light.
  it("1. enforces Classic Light default config while preserving Indigo Signature Light & Dark tokens", () => {
    const defaultConfig = createDefaultThemeConfiguration();
    expect(defaultConfig.defaultMode).toBe("light");
    expect(defaultConfig.activePresetId).toBe(DEFAULT_THEME_PRESET_ID);
    expect(defaultConfig.published.light.colors.background).toBe("#F7F7F8");

    // Light surfaces: clean white + cool grey
    expect(MONTOLAB_LIGHT_TOKENS.colors.background).toBe("#F8FAFC");
    expect(MONTOLAB_LIGHT_TOKENS.colors.surface).toBe("#FFFFFF");
    expect(MONTOLAB_LIGHT_TOKENS.colors.surfaceMuted).toBe("#F1F5F9");

    // Light typography: deep charcoal & executive slate (>= 4.5:1 WCAG AA)
    expect(MONTOLAB_LIGHT_TOKENS.colors.heading).toBe("#0B1120");
    expect(MONTOLAB_LIGHT_TOKENS.colors.body).toBe("#334155");
    expect(
      getContrastRatio(
        MONTOLAB_LIGHT_TOKENS.colors.heading,
        MONTOLAB_LIGHT_TOKENS.colors.background
      )
    ).toBeGreaterThan(15);
    expect(
      getContrastRatio(
        MONTOLAB_LIGHT_TOKENS.colors.muted,
        MONTOLAB_LIGHT_TOKENS.colors.background
      )
    ).toBeGreaterThanOrEqual(4.5);

    // Brand accents: Indigo / Violet / Electric Blue
    expect(MONTOLAB_LIGHT_TOKENS.colors.primary).toBe("#4F46E5");
    expect(MONTOLAB_LIGHT_TOKENS.colors.accent).toBe("#6366F1");
    expect(MONTOLAB_LIGHT_TOKENS.components.gradientTo).toBe("#2563EB");

    // Dark mode: deep midnight charcoal-navy (#090D16 / #0F1624)
    expect(MONTOLAB_DARK_TOKENS.colors.background).toBe("#090D16");
    expect(MONTOLAB_DARK_TOKENS.colors.surface).toBe("#0F1624");
    expect(MONTOLAB_DARK_TOKENS.colors.heading).toBe("#F8FAFC");
  });

  it("2. verifies 0 WCAG AA contrast warnings across every built-in preset in both Light and Dark mode", () => {
    // Phase 25: only Montolab Classic Light remains as a built-in preset.
    expect(BUILT_IN_THEME_PRESETS.length).toBeGreaterThanOrEqual(1);
    for (const preset of BUILT_IN_THEME_PRESETS) {
      const lightWarnings = evaluateThemeContrast("light", preset.light);
      const darkWarnings = evaluateThemeContrast("dark", preset.dark);
      expect(lightWarnings, `Light contrast warnings in ${preset.id}`).toEqual([]);
      expect(darkWarnings, `Dark contrast warnings in ${preset.id}`).toEqual([]);
    }
  });

  it("3. generates complete centralized CSS variables for :root/[data-theme=light] and [data-theme=dark]/.dark", () => {
    const css = buildThemeCssVariables(createDefaultThemeConfiguration());
    expect(css).toContain(':root, [data-theme="light"] {');
    expect(css).toContain('[data-theme="dark"], .dark {');
    expect(css).toContain("--mt-color-primary: #C4363E;");
    expect(css).toContain("--mt-btn-primary-bg: #D1444C;"); // Phase 28: stored #E84C54 is rendered as the AA-readable shade (contrast guard).
    expect(css).toContain("--mt-color-bg: #F7F7F8;");
    expect(css).toContain("--mt-color-bg: #18181B;");
    expect(css).toContain("--mt-text-navbar: #111114;");
    expect(css).toContain("--mt-text-navbar: #FFFFFF;");
    expect(css).toContain("--mt-surface-glass:");
    expect(css).toContain("--mt-shadow-glow:");
    expect(css).toContain("--mt-radius-card: 1rem;");

    // Blocks CSS injection payloads
    expect(isValidCssColor("#4F46E5; position:fixed")).toBe(false);
    expect(isValidCssColor("rgba(255, 255, 255, 0.88)")).toBe(true);
  });

  it("4. non-destructively migrates untouched legacy seeds to Classic Light while preserving admin customizations", () => {
    const untouchedLegacySeed: ThemeConfiguration = {
      activePresetId: "montolab-editorial-ember",
      defaultMode: "dark",
      published: { light: MONTOLAB_LIGHT_TOKENS, dark: MONTOLAB_DARK_TOKENS },
      draft: { light: MONTOLAB_LIGHT_TOKENS, dark: MONTOLAB_DARK_TOKENS },
      previousPublished: null,
      customPresets: [],
      updatedAt: "2026-01-01T00:00:00.000Z",
    };

    const migrated = normalizeStoredThemeConfig(untouchedLegacySeed);
    expect(migrated.upgraded).toBe(true);
    expect(migrated.config.defaultMode).toBe("light");
    expect(migrated.config.activePresetId).toBe("montolab-classic-light");

    // Phase 25: a theme saved before generation 25 is retired once, even if customized.
    const preGenerationCustomized: ThemeConfiguration = {
      ...untouchedLegacySeed,
      defaultMode: "dark",
      updatedBy: "admin@montolab.local",
    };
    const retired = normalizeStoredThemeConfig(preGenerationCustomized);
    expect(retired.upgraded).toBe(true);
    expect(retired.config.defaultMode).toBe("light");

    // Admin-customized config saved in the current generation (updatedBy set) is strictly preserved
    const adminCustomized: ThemeConfiguration = {
      ...untouchedLegacySeed,
      themeGeneration: 25,
      defaultMode: "light",
      updatedBy: "admin@montolab.local",
    };
    const preserved = normalizeStoredThemeConfig(adminCustomized);
    expect(preserved.upgraded).toBe(false);
    expect(preserved.config.defaultMode).toBe("light");
  });

  it("5. ensures zero legacy warm-obsidian/vermilion hexes or copied external logos exist in src/", () => {
    const globalsCss = fs.readFileSync(
      path.join(process.cwd(), "src/styles/globals.css"),
      "utf8"
    );
    expect(globalsCss).not.toContain("#0B0908");
    expect(globalsCss).not.toContain("#D23A1F");
    expect(globalsCss).not.toContain("#F2EADB");

    const brandMark = fs.readFileSync(
      path.join(process.cwd(), "src/components/ui/BrandMark.tsx"),
      "utf8"
    );
    expect(brandMark).not.toContain("poai");
    expect(brandMark).toContain("lightLogoUrl");
    expect(brandMark).toContain("darkLogoUrl");
    expect(brandMark).toContain("symbolUrl");
  });
});
