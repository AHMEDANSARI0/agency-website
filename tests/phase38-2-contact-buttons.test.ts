import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildThemeCssVariables, buttonArrowCssLines, sanitizeTokenSet } from "@/features/themes/color-utils";
import { createDefaultThemeConfiguration } from "@/features/themes/presets";
import type { ThemeConfiguration } from "@/types/theme";

const ROOT = path.resolve(__dirname, "..");
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

/** Every .ts/.tsx file under src (plain Node walk — works the same on Windows and Linux). */
function sourceFiles(dir = "src"): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) out.push(...sourceFiles(rel));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(rel);
  }
  return out;
}

describe("Phase 38.2 — Contact page design is back", () => {
  it("the contact page view imports its stylesheet (lost in the Phase 37 move)", () => {
    expect(read("src/features/inner-pages/views/contact.tsx")).toContain('import "@/styles/mt-contact-simple.css";');
    const css = read("src/styles/mt-contact-simple.css");
    for (const cls of [".mt-contact-heading", ".mt-contact-details", ".mt-simple-contact-submit"]) {
      expect(css).toContain(cls);
    }
  });

  it("no stylesheet in src/styles is left without an import (guards against the same slip)", () => {
    const sources = sourceFiles().map((f) => read(f)).join("\n");
    const cssImports = [...read("src/styles/globals.css").matchAll(/@import\s+["']([^"']+)["']/g)].map((m) => m[1]);
    const orphans = fs
      .readdirSync(path.join(ROOT, "src/styles"))
      .filter((f) => f.endsWith(".css"))
      .filter((f) => !sources.includes(`styles/${f}`) && !cssImports.some((i) => i.endsWith(f)));
    expect(orphans).toEqual([]);
  });
});

describe("Phase 38.2 — the hero arrow hover on every button", () => {
  it("mt-buttons.css gives text buttons and arrow-CTA labels the Discover effect", () => {
    const css = read("src/styles/mt-buttons.css");
    expect(css).toContain("--mt-button-arrow-display: block;");
    expect(css).toContain("--mt-button-arrow-shift: 10px;");
    // Same motion as the hero button (.nx-btn in home-neural.css).
    expect(css).toContain("transition: transform 0.4s ease, opacity 0.3s ease, margin 0.4s ease;");
    // Width stays the same on hover: the start arrow gives up exactly what the end arrow takes.
    expect(css).toContain("margin-inline-end: calc(var(--mt-button-arrow-shift, 10px) * -1);");
    expect(css).toContain("margin-inline-start: calc(-12px + var(--mt-button-arrow-shift, 10px));");
    expect(css).toContain(".mt-arrow-btn:is(:hover, :focus-visible):not(:disabled) .mt-arrow-label::after");
    // Icon buttons, pills, own-icon buttons and the Neural buttons are left alone.
    expect(css).toContain(".mt-button:not(.mt-button-icon):not(.mt-button-pill):not(.nx-btn):not(:has(svg:not(.mt-button-own-chev)))");
    const neural = read("src/styles/home-neural.css");
    expect(neural).toContain(".nx-btn:hover .nx-btn-label,");
  });

  it("buttons that drew their own › hand it over to the shared arrows", () => {
    expect(read("src/components/sections/PinnedHero.tsx")).toContain('className="mt-hero-chevron mt-button-own-chev"');
    expect(read("src/components/sections/home/HomeShared.tsx")).toContain('className="mt-grad-pill-chevron mt-button-own-chev"');
    expect(read("src/components/layout/FooterSubscribeForm.tsx")).toContain('<span className="mt-button-own-chev" aria-hidden="true">›</span>');
    expect(read("src/components/sections/SimpleContactForm.tsx")).toContain('className="mt-button-own-chev h-3.5 w-3.5"');
    expect(read("src/features/inner-pages/views/solutions.tsx")).toContain('<span className="mt-button-own-chev" aria-hidden="true">→</span>');
    expect(read("src/components/sections/home/HomeSections.tsx")).toContain('<span className="mt-button-own-chev" aria-hidden="true">›</span>');
  });

  it("Admin → Theme → Buttons switch: on by default, off gives a colour-only hover", () => {
    expect(buttonArrowCssLines(true)).toEqual([
      ["--mt-button-arrow-display", "block"],
      ["--mt-button-arrow-shift", "10px"],
      ["--mt-button-own-chev-display", "none"],
    ]);
    expect(buttonArrowCssLines(false)).toEqual([
      ["--mt-button-arrow-display", "none"],
      ["--mt-button-arrow-shift", "0px"],
      ["--mt-button-own-chev-display", "inline-block"],
    ]);

    const def = createDefaultThemeConfiguration();
    expect(buildThemeCssVariables(def)).toContain("--mt-button-arrow-display: block;");

    const off: ThemeConfiguration = {
      ...def,
      publishedRender: undefined,
      published: {
        ...def.published,
        light: { ...def.published.light, components: { ...def.published.light.components, buttonArrowHover: false } },
        dark: { ...def.published.dark, components: { ...def.published.dark.components, buttonArrowHover: false } },
      },
    };
    const css = buildThemeCssVariables(off);
    expect(css).toContain("--mt-button-arrow-display: none;");
    expect(css).toContain("--mt-button-own-chev-display: inline-block;");
    expect(css).not.toContain("--mt-button-arrow-display: block;");

    // The saved flag survives sanitising; junk values are dropped.
    const fallback = def.published.light;
    expect(sanitizeTokenSet({ ...fallback, components: { ...fallback.components, buttonArrowHover: false } }, fallback).components.buttonArrowHover).toBe(false);
    expect(
      sanitizeTokenSet({ ...fallback, components: { ...fallback.components, buttonArrowHover: "no" as unknown as boolean } }, fallback).components.buttonArrowHover
    ).toBe(fallback.components.buttonArrowHover);
  });

  it("the Buttons panel saves the switch and previews it", () => {
    const ui = read("src/features/admin/theme/ButtonThemeSettings.tsx");
    expect(ui).toContain("Arrow hover on every button");
    expect(ui).toContain("light.components.buttonArrowHover = arrowHover;");
    expect(ui).toContain("dark.components.buttonArrowHover = arrowHover;");
    expect(ui).toContain("...Object.fromEntries(buttonArrowCssLines(arrowHover)),");
    expect(ui.split("\n").length).toBeLessThanOrEqual(500);
  });
});
