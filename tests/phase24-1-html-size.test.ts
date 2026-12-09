import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildThemeCssVariables } from "@/features/themes/color-utils";
import { BUILT_IN_THEME_PRESETS, createDefaultThemeConfiguration } from "@/features/themes/presets";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

describe("Phase 24.1 — smaller homepage HTML", () => {
  it("emits each theme token set once (light: root + light surfaces, dark: dark mode + dark islands)", () => {
    const css = buildThemeCssVariables(createDefaultThemeConfiguration());
    expect(css.match(/--mt-color-bg:/g)).toHaveLength(2);
    const [lightBlock, darkBlock] = css.split("\n}\n\n");
    expect(lightBlock).toContain(':where(:root:not(.dark):not([data-theme="dark"])) .mt-light-surface, :root, [data-theme="light"] {');
    expect(lightBlock).toContain("--mt-color-bg: #F7F7F8;"); // Phase 24.2 Classic Light default
    expect(darkBlock).toContain('.mt-dark-surface, [data-theme="dark"], .dark {');
    expect(darkBlock).toContain("--mt-color-bg: #18181B;");
    // Light rule first, dark rule last: an element that is both surfaces resolves dark.
    expect(css.indexOf(".mt-light-surface")).toBeLessThan(css.indexOf(".mt-dark-surface"));
  });

  it("keeps the root not-found tiny (it is serialised into every page's RSC payload)", () => {
    const root = read("src/app/not-found.tsx");
    expect(root).not.toContain("Navbar");
    expect(root).not.toContain("Footer");
    expect(root).not.toContain("getCachedSiteSettings");
    expect(root.split("\n").length).toBeLessThan(45);
  });

  it("renders public 404s inside the website layout via segment boundaries and a dynamic catch-all", () => {
    const missing = read("src/app/(website)/[...missing]/page.tsx");
    expect(missing).toContain('export const dynamic = "force-dynamic"');
    expect(missing).toContain("notFound()");
    expect(fs.existsSync(path.join(ROOT, "src/app/(website)/not-found.tsx"))).toBe(false);
    const content = read("src/components/sections/NotFoundContent.tsx");
    expect(content).toContain("settings.notFoundConfig");
    expect(content).toContain("mt-404-hero");
  });

  it("every built-in preset keeps dark-mode primary text readable (WCAG AA) while buttons keep the brand colour", () => {
    const lum = (hex: string) => {
      const h = hex.replace("#", "").slice(0, 6);
      const [r, g, b] = [0, 2, 4]
        .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
        .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: string, b: string) => {
      const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
      return (x + 0.05) / (y + 0.05);
    };
    for (const preset of BUILT_IN_THEME_PRESETS) {
      const { primary, background } = preset.dark.colors;
      if (!/^#/.test(primary) || !/^#/.test(background)) continue;
      expect(ratio(primary, background), `${preset.id} dark primary ${primary}`).toBeGreaterThanOrEqual(4.5);
    }
    // Phase 25: Emerald Ops was removed; the remaining Classic Light keeps the coral brand button.
    const classic = BUILT_IN_THEME_PRESETS.find((p) => p.id === "montolab-classic-light")!;
    expect(classic.dark.components.primaryButtonBg).toBe("#E84C54");
  });
});
