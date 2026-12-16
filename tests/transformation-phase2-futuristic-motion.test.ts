import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import pkg from "../package.json";
import {
  buildThemeCssVariables,
  evaluateThemeContrast,
} from "@/features/themes/color-utils";
import {
  BUILT_IN_THEME_PRESETS,
  createDefaultThemeConfiguration,
} from "@/features/themes/presets";

describe("Transformation Phase 2 — Futuristic Design System, Interactive Visualizers & GPU Motion", () => {
  it("1. defines electric-blue, subtle-cyan, and 3D depth tokens while maintaining 0 WCAG AA contrast warnings across all built-in presets", () => {
    // Phase 25: the owner removed every old preset — only Montolab Classic Light remains.
    expect(BUILT_IN_THEME_PRESETS.some((p) => p.id === "montolab-cyber-architect")).toBe(false);
    expect(BUILT_IN_THEME_PRESETS.some((p) => p.id === "montolab-red-glass")).toBe(false);
    expect(BUILT_IN_THEME_PRESETS.some((p) => p.id === "original-agency-theme-archived")).toBe(false);
    expect(BUILT_IN_THEME_PRESETS.map((p) => p.id)).toEqual(["montolab-classic-light"]);

    for (const preset of BUILT_IN_THEME_PRESETS) {
      expect(
        evaluateThemeContrast("light", preset.light),
        `Light WCAG AA warnings in ${preset.id}`
      ).toEqual([]);
      expect(
        evaluateThemeContrast("dark", preset.dark),
        `Dark WCAG AA warnings in ${preset.id}`
      ).toEqual([]);
    }

    const cssVars = buildThemeCssVariables(createDefaultThemeConfiguration());
    expect(cssVars).toContain("--mt-color-electric:");
    expect(cssVars).toContain("--mt-color-cyan:");
    expect(cssVars).toContain("--mt-color-cyan-subtle:");

    const globalsCss = fs.readFileSync(
      path.join(process.cwd(), "src/styles/globals.css"),
      "utf8"
    );
    expect(globalsCss).toContain(".surface-3d");
    expect(globalsCss).not.toContain(".card-3d"); // Phase 45: unused Classic card style removed
    expect(globalsCss).not.toContain(".architectural-grid-perspective"); // Phase 45: unused Classic grid removed
    expect(globalsCss).toContain(".animate-signal-flow");
    expect(globalsCss).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("2. implements interactive Before/After Workflow Visualizer with keyboard navigation and conversion links", () => {
    const compareSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/sections/BeforeAfterWorkflowCompare.tsx"),
      "utf8"
    );

    expect(compareSrc).toContain("Before vs. After");
    expect(compareSrc).toContain("Manual (Before)");
    expect(compareSrc).toContain("Automated (After)");
    expect(compareSrc).toContain("ArrowRight");
    expect(compareSrc).toContain("ArrowLeft");
    expect(compareSrc).toContain("before_after_");
  });

  it("5. introduces zero bloated external animation libraries and preserves lightweight dependencies", () => {
    const depNames = Object.keys(pkg.dependencies);
    expect(depNames).not.toContain("framer-motion");
    expect(depNames).not.toContain("gsap");
    expect(depNames).not.toContain("three");
    expect(depNames).not.toContain("animejs");
  });
});
