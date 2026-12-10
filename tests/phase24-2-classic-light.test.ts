import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildThemeCssVariables, evaluateThemeContrast } from "@/features/themes/color-utils";
import {
  BUILT_IN_THEME_PRESETS,
  DEFAULT_THEME_PRESET_ID,
  MONTOLAB_CLASSIC_LIGHT_PRESET,
  MONTOLAB_DARK_PURPLE_AI_PRESET_ID,
  createDefaultThemeConfiguration,
  normalizeStoredThemeConfig,
} from "@/features/themes/presets";
import type { ThemeConfiguration } from "@/types/theme";

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");

describe("Phase 24.2 — light default restored via theme tokens", () => {
  it("defaults to Montolab Classic Light in light mode with coral buttons from a token", () => {
    expect(DEFAULT_THEME_PRESET_ID).toBe("montolab-classic-light");
    const cfg = createDefaultThemeConfiguration();
    expect(cfg.defaultMode).toBe("light");
    expect(cfg.published.light.colors.background).toBe("#F7F7F8");
    expect(cfg.published.light.components.primaryButtonBg).toBe("#E84C54");
    const css = buildThemeCssVariables(cfg);
    expect(css).toContain("--mt-btn-primary-bg: #D1444C;"); // Phase 28: stored #E84C54 is rendered as the AA-readable shade (contrast guard).
    expect(evaluateThemeContrast("light", MONTOLAB_CLASSIC_LIGHT_PRESET.light)).toEqual([]);
    expect(evaluateThemeContrast("dark", MONTOLAB_CLASSIC_LIGHT_PRESET.dark)).toEqual([]);
    // Phase 25: the owner removed every old preset — Dark Purple AI is no longer selectable.
    expect(BUILT_IN_THEME_PRESETS.some((p) => p.id === MONTOLAB_DARK_PURPLE_AI_PRESET_ID)).toBe(false);
  });

  it("auto-upgrades an untouched Phase 24 dark default, but keeps an admin-chosen dark theme", () => {
    const untouched: ThemeConfiguration = {
      ...createDefaultThemeConfiguration(),
      activePresetId: MONTOLAB_DARK_PURPLE_AI_PRESET_ID,
      defaultMode: "dark",
    };
    const upgraded = normalizeStoredThemeConfig(untouched);
    expect(upgraded.upgraded).toBe(true);
    expect(upgraded.config.activePresetId).toBe("montolab-classic-light");
    expect(upgraded.config.defaultMode).toBe("light");

    const chosen = normalizeStoredThemeConfig({ ...untouched, updatedBy: "owner@montolab.com" });
    expect(chosen.upgraded).toBe(false);
    expect(chosen.config.activePresetId).toBe(MONTOLAB_DARK_PURPLE_AI_PRESET_ID);
  });

  it("maps the former light-grey islands to theme tokens instead of hard-coded hex", () => {
    expect(read("src/styles/home-services.css")).toMatch(/\.mt-services-area \{\n  background: var\(--mt-color-surface-muted\);/);
    expect(read("src/styles/home-sections.css")).toMatch(/\.mt-blog-home-island \{\n  background: var\(--mt-color-surface-muted\);/);
    expect(read("src/components/layout/FooterSubscribeForm.tsx")).toContain('className="mt-footer-subscribe-card mt-light-surface"');
    expect(read("src/styles/home-work.css")).not.toMatch(/#[0-9a-fA-F]{6}/);
  });
});
