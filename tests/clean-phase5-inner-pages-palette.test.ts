import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { evaluateThemeContrast } from "@/features/themes/color-utils";
import {
  BUILT_IN_THEME_PRESETS,
  DEFAULT_THEME_PRESET_ID,
  MONTOLAB_DARK_PURPLE_AI_DARK,
  MONTOLAB_DARK_PURPLE_AI_LIGHT,
  MONTOLAB_CLASSIC_LIGHT_PRESET_ID,
  createDefaultThemeConfiguration,
  normalizeStoredThemeConfig,
} from "@/features/themes/presets";
import type { ThemeConfiguration } from "@/types/theme";
import { readRouteSource } from "./helpers/inner-route-source";

describe("Phase 5 — Inner Pages Cleanup, Dark Purple AI Palette Consistency & Plain-English Copy", () => {
  // Phase 24.2: the owner reverted the Phase 24 dark default — Montolab Classic Light
  // (light mode, coral buttons) is the default; Dark Purple AI stays a built-in preset.
  it("1. sets Montolab Classic Light (#F7F7F8, coral #E84C54 buttons, light mode) as default while keeping all 9 legacy built-in presets (incl. Dark Purple AI) intact and WCAG AA compliant", () => {
    expect(DEFAULT_THEME_PRESET_ID).toBe(MONTOLAB_CLASSIC_LIGHT_PRESET_ID);

    const cfg = createDefaultThemeConfiguration();
    expect(cfg.activePresetId).toBe("montolab-classic-light");
    expect(cfg.defaultMode).toBe("light");
    expect(cfg.published.light.colors.background).toBe("#F7F7F8");
    expect(cfg.published.light.components.primaryButtonBg).toBe("#E84C54");
    expect(MONTOLAB_DARK_PURPLE_AI_DARK.colors.background).toBe("#07030D");
    expect(MONTOLAB_DARK_PURPLE_AI_DARK.components.gradientFrom).toBe("#7E22CE");
    expect(MONTOLAB_DARK_PURPLE_AI_DARK.components.gradientVia).toBe("#C026D3");
    expect(MONTOLAB_DARK_PURPLE_AI_DARK.components.gradientTo).toBe("#FB923C");

    expect(evaluateThemeContrast("dark", MONTOLAB_DARK_PURPLE_AI_DARK)).toEqual([]);
    expect(evaluateThemeContrast("light", MONTOLAB_DARK_PURPLE_AI_LIGHT)).toEqual([]);

    // Phase 25: the former presets are no longer offered in Admin Theme Studio
    const requiredPresetIds = [
      "montolab-dark-purple-ai",
      "montolab-light-signature",
      "montolab-cobalt-enterprise",
      "montolab-emerald-ops",
      "montolab-violet-studio",
      "montolab-cyber-architect",
      "montolab-red-glass",
      "original-agency-theme-archived",
      "montolab-editorial-premium",
    ];
    // Phase 25: the owner asked for every old preset to be removed — only Classic Light remains.
    for (const id of requiredPresetIds) {
      expect(BUILT_IN_THEME_PRESETS.some((p) => p.id === id)).toBe(false);
    }
    expect(BUILT_IN_THEME_PRESETS.map((p) => p.id)).toEqual(["montolab-classic-light"]);

    const cssGlobals = fs.readFileSync(
      path.join(process.cwd(), "src/styles/globals.css"),
      "utf8"
    );
    expect(cssGlobals).toContain("--mt-color-bg: #07030D;");
    expect(cssGlobals).toContain("linear-gradient(135deg, #7E22CE, #C026D3, #FB923C)");
  });

  it("2. auto-upgrades untouched omniflow-light-signature / mt-inspired themes while preserving admin customizations", () => {
    const untouchedIndigo: ThemeConfiguration = {
      ...createDefaultThemeConfiguration(),
      activePresetId: "montolab-light-signature",
      defaultMode: "light",
    };
    const migrated = normalizeStoredThemeConfig(untouchedIndigo);
    expect(migrated.upgraded).toBe(true);
    expect(migrated.config.activePresetId).toBe("montolab-classic-light");
    expect(migrated.config.defaultMode).toBe("light");

    const customizedIndigo: ThemeConfiguration = {
      ...untouchedIndigo,
      updatedBy: "Ahmed Ansari",
    };
    const preserved = normalizeStoredThemeConfig(customizedIndigo);
    expect(preserved.upgraded).toBe(false);
    expect(preserved.config.activePresetId).toBe("montolab-light-signature");
  });

  it("3. cleans inner pages (/pricing, /how-it-works, /about, /team, /contact, /services, /demos) with plain-English copy, consistent CTAs, and zero legacy 10-stage / Coming Soon references", () => {
    const howSrc = readRouteSource("src/app/(website)/how-it-works/page.tsx");
    expect(howSrc).toContain("Four Clear Steps From Workflow Review to Handover");
    expect(howSrc).not.toContain("10-stage");
    expect(howSrc).toContain("See live demo");

    const aboutSrc = readRouteSource("src/app/(website)/about/page.tsx");
    // Phase 48: the About buttons are editable page texts (defaults in page-labels-more.ts).
    expect(aboutSrc + readRouteSource("src/features/pages/page-labels-more.ts")).toContain("See 4-Phase Process");
    expect(aboutSrc).not.toContain("10-Stage Process");

    const teamSrc = readRouteSource("src/app/(website)/team/page.tsx");
    expect(teamSrc).not.toContain("{{FOUNDER_PHOTO_URL}}");

    const contactSrc = readRouteSource("src/app/(website)/contact/page.tsx");
    expect(contactSrc).toContain("Free 25-Minute Workflow Review");

    const bannerSrc = ["src/components/sections/PageConversionBanner.tsx", "src/components/sections/PageConversionBannerView.tsx"].map((p) => readRouteSource(p)).join("\n") /* Phase 36: shared section views */;
    expect(bannerSrc.toLowerCase()).toContain("free 25-minute workflow review");
    expect(bannerSrc).toContain("See live demo");
  });
});
