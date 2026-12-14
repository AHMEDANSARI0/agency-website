import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  FONT_PRELOAD_OPTIONS,
  SELF_HOSTED_FONTS,
} from "@/lib/fonts/self-hosted-fonts";
import {
  DEFAULT_NAVBAR_STYLE_SETTINGS,
  buildNavbarCssVariables,
  resolveNavbarBarHeightPx,
  resolveNavbarStyleSettings,
} from "@/features/admin/navbar-style-defaults";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");
const fontsCss = read("src/styles/fonts.css");
const fontDir = path.join(root, "public/fonts");

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

describe("Phase 6 — self-hosted fonts (no build-time Google Fonts fetch)", () => {
  it("no source file depends on next/font/google or Google font hosts", () => {
    const offenders = walk(path.join(root, "src"))
      .filter((file) => /\.(tsx?|css|mjs|js)$/.test(file))
      .filter((file) => {
        const code = fs.readFileSync(file, "utf8").replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, "");
        return /next\/font\/google|fonts\.googleapis\.com|fonts\.gstatic\.com/.test(code);
      })
      .map((file) => path.relative(root, file));
    expect(offenders).toEqual([]);
    expect(read("next.config.ts")).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
  });

  it("root layout loads fonts.css before globals.css and preloads only the theme heading font (Phase 38)", () => {
    const layout = read("src/app/layout.tsx");
    const fontsImport = layout.indexOf('import "@/styles/fonts.css";');
    const globalsImport = layout.indexOf('import "@/styles/globals.css";');
    expect(fontsImport).toBeGreaterThan(-1);
    expect(fontsImport).toBeLessThan(globalsImport);
    // Phase 38: one preload (the heading font the theme uses), none with the Neural home.
    expect(layout).toContain("if (headingFontHref) preload(headingFontHref, FONT_PRELOAD_OPTIONS);");
    expect(layout).toContain("themeHeadingPreloadHref(themeConfig)");
    expect(layout.match(/\bpreload\(/g)).toHaveLength(1);
    expect(FONT_PRELOAD_OPTIONS).toEqual({ as: "font", type: "font/woff2", crossOrigin: "anonymous" });

    const preloaded = Object.values(SELF_HOSTED_FONTS)
      .map((font) => font.preloadHref)
      .filter(Boolean);
    expect(preloaded).toEqual([SELF_HOSTED_FONTS.Inter.preloadHref, SELF_HOSTED_FONTS.Plus_Jakarta_Sans.preloadHref]);
    for (const href of preloaded) expect(href).toMatch(/^\/fonts\/[a-z-]+-latin\.[a-f0-9]{10}\.woff2$/);
    expect(SELF_HOSTED_FONTS.Sora.preloadHref).toBeNull();
    expect(SELF_HOSTED_FONTS.Manrope.preloadHref).toBeNull();
  });

  it("keeps the CSS variable contract used by the theme engine and font switcher", () => {
    const expected: Record<string, string> = {
      "--font-sans": "Inter",
      "--font-display": "Plus Jakarta Sans",
      "--font-mt-sora": "Sora",
      "--font-mt-manrope": "Manrope",
    };
    const rootBlock = fontsCss.match(/:root\s*\{([^}]*)\}/)?.[1] ?? "";
    for (const [cssVar, family] of Object.entries(expected)) {
      expect(rootBlock).toContain(`${cssVar}: '${family}', '${family} Fallback';`);
      const entry = Object.values(SELF_HOSTED_FONTS).find((font) => font.cssVariable === cssVar);
      expect(entry?.family).toBe(family);
    }
  });

  it("every @font-face is swap + woff2 + unicode-range, and each family has a size-adjusted fallback", () => {
    const faces = [...fontsCss.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1]);
    const real = faces.filter((face) => face.includes("url("));
    const fallbacks = faces.filter((face) => face.includes('local("Arial")'));
    expect(real.length).toBeGreaterThan(0);
    for (const face of real) {
      expect(face).toContain("font-display: swap;");
      expect(face).toMatch(/src: url\(\/fonts\/[a-z0-9.-]+\.woff2\) format\('woff2'\);/);
      expect(face).toMatch(/unicode-range: U\+/);
    }
    expect(fallbacks).toHaveLength(4);
    for (const face of fallbacks) {
      expect(face).toMatch(/size-adjust: \d+\.\d+%;/);
      expect(face).toMatch(/ascent-override: \d+\.\d+%;/);
    }
  });

  it("font files exist, are real woff2, match their content hash, and nothing is orphaned", () => {
    const referencedInCss = new Set(
      [...fontsCss.matchAll(/url\(\/fonts\/([^)]+)\)/g)].map((m) => m[1])
    );
    const inRegistry = new Set(
      Object.values(SELF_HOSTED_FONTS).flatMap((font) =>
        font.files.map((file: string) => file.replace("/fonts/", ""))
      )
    );
    const onDisk = new Set(fs.readdirSync(fontDir).filter((file) => file.endsWith(".woff2")));

    expect([...referencedInCss].sort()).toEqual([...inRegistry].sort());
    expect([...onDisk].sort()).toEqual([...inRegistry].sort());

    let totalBytes = 0;
    for (const file of onDisk) {
      const buffer = fs.readFileSync(path.join(fontDir, file));
      totalBytes += buffer.length;
      expect(buffer.subarray(0, 4).toString("latin1")).toBe("wOF2");
      const hash = file.match(/\.([a-f0-9]{10})\.woff2$/)?.[1];
      expect(crypto.createHash("sha256").update(buffer).digest("hex").slice(0, 10)).toBe(hash);
    }
    // Budget guard: the full multi-subset set is ~380 KiB; browsers only fetch the
    // subsets a page actually uses (unicode-range), usually two latin files.
    expect(totalBytes).toBeLessThan(600 * 1024);
  });

  it("ships the SIL OFL licence for all four families", () => {
    const licence = read("public/fonts/OFL.txt");
    expect(licence).toContain("SIL Open Font License");
    for (const family of ["Inter", "Plus Jakarta Sans", "Sora", "Manrope"]) {
      expect(licence).toContain(`The ${family} Project Authors`);
    }
  });

  it("serves /fonts with long-lived immutable caching in production", () => {
    const config = read("next.config.ts");
    const block = config.slice(config.indexOf('source: "/fonts/:path*"'), config.indexOf('source: "/uploads/:path*"'));
    expect(block).toContain("public, max-age=31536000, immutable");
  });

  it("keeps a reproducible refresh script instead of hand-edited font files", () => {
    const script = read("scripts/sync-self-hosted-fonts.mjs");
    expect(script).toContain("src/styles/fonts.css");
    expect(script).toContain("src/lib/fonts/self-hosted-fonts.ts");
    expect(fontsCss).toContain("GENERATED by scripts/sync-self-hosted-fonts.mjs");
  });
});

describe("Phase 6 — home hero CLS: nav height is server-rendered", () => {
  it("resolveNavbarBarHeightPx matches the navbar CSS variable", () => {
    const style = resolveNavbarStyleSettings(undefined);
    expect(resolveNavbarBarHeightPx({ ...style, barHeight: 60 }, true)).toBe(84);
    expect(resolveNavbarBarHeightPx({ ...style, barHeight: 96 }, true)).toBe(96);
    expect(resolveNavbarBarHeightPx({ ...style, barHeight: 60 }, false)).toBe(60);
    for (const centered of [true, false]) {
      const vars = buildNavbarCssVariables(DEFAULT_NAVBAR_STYLE_SETTINGS, centered) as Record<string, string>;
      expect(vars["--nav-bar-height"]).toBe(`${resolveNavbarBarHeightPx(DEFAULT_NAVBAR_STYLE_SETTINGS, centered)}px`);
    }
  });

  it("website shell renders --mt-home-nav-height so the hero never shifts after hydration", () => {
    const layout = read("src/app/(website)/layout.tsx");
    expect(layout).toContain('"--mt-home-nav-height"');
    expect(layout).toContain("resolveNavbarBarHeightPx(");
    expect(layout).toContain("style={shellStyle}");

    const navbar = read("src/components/layout/Navbar.tsx");
    expect(navbar).toContain('closest<HTMLElement>(".mt-site-shell")');
    expect(navbar).toContain("resolveNavbarBarHeightPx(navbarStyle, centeredMode)");
    expect(navbar).not.toContain("Math.max(navbarStyle.barHeight, 84)");
  });
});
