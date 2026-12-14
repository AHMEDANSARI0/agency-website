import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { PageDocument } from "@/types/content";
import type { ThemeDesignTokens } from "@/types/theme";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

import {
  PUBLIC_ISR_REVALIDATE_SECONDS,
  secondsUntilNextScheduledPage,
} from "@/lib/cache/public-cache";
import { SELF_HOSTED_FONTS } from "@/lib/fonts/self-hosted-fonts";
import {
  latinFontFile,
  publishedDesignChoice,
  themeBodyFontKey,
  themeHeadingFontKey,
  themeHeadingPreloadHref,
} from "@/lib/fonts/theme-fonts";
import { createDefaultThemeConfiguration } from "@/features/themes/presets";
import {
  VisualEditorBridgeLoader,
  isVisualEditorPreviewUrl,
} from "@/components/visual-editor/VisualEditorBridgeLoader";
import { RefreshLiveSiteButton } from "@/features/admin/dashboard/RefreshLiveSiteButton";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

function listFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) listFiles(rel, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(rel);
  }
  return out;
}

function scheduledPage(slug: string, scheduledFor: string | null, status: PageDocument["status"] = "scheduled"): PageDocument {
  return { id: `page_${slug}`, slug, title: slug, status, scheduledFor, sections: [] } as unknown as PageDocument;
}

describe("Phase 38 — one-day page cache", () => {
  it("public pages and their data are cached for one day", () => {
    expect(PUBLIC_ISR_REVALIDATE_SECONDS).toBe(86400);
    const routes = [...listFiles("src/app/(website)"), "src/app/sitemap.ts", "src/app/feed.xml/route.ts"];
    const withRevalidate = routes.filter((f) => /export const revalidate = /.test(read(f)));
    expect(withRevalidate.length).toBeGreaterThanOrEqual(22);
    for (const f of withRevalidate) {
      expect(read(f), f).toContain("export const revalidate = 86400;");
    }
    expect(routes.some((f) => read(f).includes("export const revalidate = 600"))).toBe(false);
  });

  it("every Admin save still clears the cache at once (tags, paths and the Netlify CDN)", () => {
    const cache = read("src/lib/cache/public-cache.ts");
    expect(cache).toContain("revalidateTag(tag)");
    expect(cache).toContain("scheduleCdnPurge()");
    const runtime = read("src/lib/database/runtime.ts");
    expect(runtime).toContain("export function invalidatePgPublicCatalog");
    expect(runtime).toContain("scheduleCdnPurge();");
  });

  it("a scheduled page shortens the cache so it still goes live on time", () => {
    const now = Date.parse("2026-12-01T10:00:00Z");
    expect(secondsUntilNextScheduledPage([], now)).toBeNull();
    // Published / past / far-future pages do not shorten anything.
    expect(
      secondsUntilNextScheduledPage(
        [
          scheduledPage("a", "2026-12-01T09:00:00Z"),
          scheduledPage("b", "2026-12-01T10:30:00Z", "published"),
          scheduledPage("c", "2026-12-03T10:00:00Z"),
          scheduledPage("d", null),
          scheduledPage("e", "not a date"),
        ],
        now
      )
    ).toBeNull();
    // 30 minutes ahead → re-render a few seconds after that moment.
    expect(secondsUntilNextScheduledPage([scheduledPage("x", "2026-12-01T10:30:00Z")], now)).toBe(1805);
    // The soonest one wins.
    expect(
      secondsUntilNextScheduledPage(
        [scheduledPage("x", "2026-12-01T12:00:00Z"), scheduledPage("y", "2026-12-01T10:10:00Z")],
        now
      )
    ).toBe(605);
    // Never shorter than 15 s.
    expect(secondsUntilNextScheduledPage([scheduledPage("z", "2026-12-01T10:00:01Z")], now)).toBe(15);
  });

  it("getCachedPages applies the scheduled-page wake-up", () => {
    const cache = read("src/lib/cache/public-cache.ts");
    expect(cache).toContain("await wakeForScheduledPages(pages);");
    expect(cache).toContain('"montolab-scheduled-wake"');
  });

  it("the dashboard has a manual “Refresh live site” button", () => {
    expect(read("src/features/admin/dashboard/LiveActivityReport.tsx")).toContain("<RefreshLiveSiteButton />");
    const html = renderToStaticMarkup(<RefreshLiveSiteButton />);
    expect(html).toContain("Refresh live site");
    expect(html).toContain('data-testid="refresh-live-site"');
  });
});

describe("Phase 38 — fonts: two per page, one preload", () => {
  it("maps the Theme editor typography to the font that is really drawn", () => {
    expect(themeHeadingFontKey({})).toBe("Plus_Jakarta_Sans");
    expect(themeHeadingFontKey({ headingFont: "preset", typography: "editorial" })).toBe("Inter");
    expect(themeHeadingFontKey({ typography: "technical" })).toBe("Inter");
    expect(themeHeadingFontKey({ headingFont: "display" })).toBe("Plus_Jakarta_Sans");
    expect(themeHeadingFontKey({ headingFont: "sans" })).toBe("Inter");
    expect(themeHeadingFontKey({ headingFont: "sora" })).toBe("Sora");
    expect(themeHeadingFontKey({ headingFont: "system" })).toBeNull();
    expect(themeBodyFontKey({})).toBe("Inter");
    expect(themeBodyFontKey({ bodyFont: "manrope" })).toBe("Manrope");
    expect(themeBodyFontKey({ bodyFont: "system" })).toBeNull();
  });

  it("preloads only the latin file of the heading font", () => {
    expect(latinFontFile("Sora")).toBe(SELF_HOSTED_FONTS.Sora.files.find((f) => f.includes("sora-latin.")));
    expect(latinFontFile("Manrope")).toMatch(/^\/fonts\/manrope-latin\.[0-9a-f]+\.woff2$/);
    expect(latinFontFile("Inter")).toBe(SELF_HOSTED_FONTS.Inter.preloadHref);
    expect(latinFontFile(null)).toBeNull();

    const def = createDefaultThemeConfiguration();
    expect(themeHeadingPreloadHref(def)).toBe(latinFontFile(themeHeadingFontKey(publishedDesignChoice(def))));
    expect(themeHeadingPreloadHref({ ...def, publishedRender: undefined, designSystem: { ...def.designSystem, headingFont: "sora" } as ThemeDesignTokens })).toBe(
      latinFontFile("Sora")
    );
    expect(themeHeadingPreloadHref(null)).toBe(SELF_HOSTED_FONTS.Plus_Jakarta_Sans.preloadHref);
  });

  it("the root layout preloads one font, and none while the Neural home is live", () => {
    const layout = read("src/app/layout.tsx");
    expect(layout.match(/\bpreload\(/g)).toHaveLength(1);
    expect(layout).toContain('resolveHomeVariant(settings) === "neural" ? null : themeHeadingPreloadHref(themeConfig)');
    expect(layout).not.toContain("SELF_HOSTED_FONTS.Inter.preloadHref");
    const neural = read("src/components/sections/neural/NeuralHome.tsx");
    expect(neural).toContain('const sora = latinFontFile("Sora");');
    expect(neural).toContain('<link rel="preload" href={sora} as="font" type="font/woff2" crossOrigin="anonymous" />');
    expect(neural).not.toMatch(/\bpreload\(/);
  });

  it("the Neural home draws its header and footer with the Neural pair too", () => {
    const css = read("src/styles/home-neural.css");
    const rule = css.slice(css.indexOf("body.of-theme-body:has(.nx-home) {"));
    expect(css).toContain("body.of-theme-body:has(.nx-home) {");
    expect(rule).toContain("--font-sans: var(--font-mt-manrope);");
    expect(rule).toContain("--font-display: var(--font-mt-sora);");
    expect(rule).toContain("font-family: var(--font-mt-manrope), system-ui, sans-serif;");
  });
});

describe("Phase 38 — lighter JavaScript", () => {
  it("the Neural home no longer downloads the classic home's client code", () => {
    const view = read("src/features/page-sections/home-sections-view.tsx");
    expect(view).toContain('from "@/components/sections/home/classic-home-islands";');
    for (const direct of [
      "@/components/sections/PinnedHero",
      "@/components/sections/LazyClientIslands",
      "@/components/sections/mt/MtEditorialProof",
      "@/components/sections/mt/MtServicesShowcase",
      "@/components/sections/mt/MtWorkShowcase",
    ]) {
      expect(view).not.toContain(`from "${direct}"`);
    }
    // Same stylesheets, still static (unchanged CSS order).
    for (const css of ["home-hero.css", "home-services.css", "home-work.css"]) {
      expect(view).toContain(`import "@/styles/${css}";`);
    }
    const islands = read("src/components/sections/home/classic-home-islands.tsx");
    expect(islands.startsWith('"use client";')).toBe(true);
    expect(islands).not.toContain("ssr: false");
    for (const name of [
      "PinnedHero",
      "MtEditorialProof",
      "MtServicesShowcase",
      "MtWorkShowcase",
      "LazyBeforeAfterWorkflowCompare",
      "LazyHomeAutomationLabPreview",
      "LazyIntegrationEcosystemVisualizer",
      "LazyMtFaqAccordion",
      "LazyMtPricingSection",
      "LazyMtProcessSection",
    ]) {
      expect(islands).toContain(`const Dyn${name} = dynamic(`);
    }
    expect(read("src/app/(website)/page.tsx")).toContain("shouldRenderNeuralHome(settings)");
  });

  it("the page builder canvas still gets the classic sections instantly (eager override)", () => {
    const islands = read("src/components/sections/home/classic-home-islands.tsx");
    const eager = read("src/components/sections/home/classic-home-islands-eager.tsx");
    const canvas = read("src/features/admin/builder/BuilderSectionCanvas.tsx");
    for (const name of ["PinnedHero", "MtEditorialProof", "MtServicesShowcase", "MtWorkShowcase", "LazyMtPricingSection", "LazyMtFaqAccordion"]) {
      expect(islands).toContain(`export const ${name} = withOverride("${name}", Dyn${name});`);
      expect(eager).toMatch(new RegExp(`^  ${name},\r?$`, "m"));
    }
    expect(canvas).toContain("<ClassicIslandsProvider value={EAGER_CLASSIC_ISLANDS}>{body}</ClassicIslandsProvider>");
    // The public website never imports the eager map.
    // Plain Node file walk (no shell tools, so it runs the same on Windows and Linux).
    const importers: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
        const rel = `${dir}/${entry.name}`;
        if (entry.isDirectory()) walk(rel);
        else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.startsWith("classic-home-islands-eager")) {
          if (fs.readFileSync(path.join(ROOT, rel), "utf8").includes("classic-home-islands-eager")) importers.push(rel);
        }
      }
    };
    walk("src");
    expect(importers).toEqual(["src/features/admin/builder/BuilderSectionCanvas.tsx"]);
  });

  it("the theme-editor bridge only downloads inside the editor preview", () => {
    const layout = read("src/app/(website)/layout.tsx");
    expect(layout).toContain("<VisualEditorBridgeLoader />");
    expect(layout).not.toContain("components/visual-editor/VisualEditorCanvasBridge");
    expect(read("src/components/visual-editor/VisualEditorBridgeLoader.tsx")).toContain("{ ssr: false }");
    expect(isVisualEditorPreviewUrl("?ve=1")).toBe(true);
    expect(isVisualEditorPreviewUrl("?page=about&ve=1")).toBe(true);
    expect(isVisualEditorPreviewUrl("")).toBe(false);
    expect(isVisualEditorPreviewUrl("?ve=0")).toBe(false);
    // Server HTML: nothing (the bridge is never part of the page markup).
    expect(renderToStaticMarkup(<VisualEditorBridgeLoader />)).toBe("");
  });
});
