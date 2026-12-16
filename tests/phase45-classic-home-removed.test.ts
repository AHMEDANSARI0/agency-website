import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { pageDesignHref, usesPageBuilder } from "@/features/admin/builder/builder-routes";
import { builderSectionsFor } from "@/features/admin/builder/builder-sections";
import { SECTION_CATALOG } from "@/features/admin/page-builder/section-catalog";
import { PREVIEWABLE_SITE_ROUTES } from "@/features/admin/page-builder/studio-routes";
import { editorAddableTypes, isHomeDesignSlug } from "@/features/admin/theme-editor/editor-page-rules";
import { NEURAL_HOME_SLUG } from "@/features/home-neural/neural-blocks";
import * as neuralBlocks from "@/features/home-neural/neural-blocks";
import { BUILT_IN_PAGE_SLUGS, CUSTOM_PAGE_SECTION_TYPES } from "@/features/pages/custom-pages";
import { MOTION_INIT_SCRIPT } from "@/lib/security/inline-bootstrap-scripts";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const exists = (rel: string) => fs.existsSync(path.join(ROOT, rel));

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) walk(rel, out);
    else out.push(rel);
  }
  return out;
}
const SRC_FILES = walk("src");
const CODE = SRC_FILES.filter((f) => /\.(ts|tsx)$/.test(f));
const CSS = SRC_FILES.filter((f) => f.endsWith(".css"));

describe("Phase 45 — the Classic home design is gone", () => {
  it("deletes the Classic home files, the design switcher and its API", () => {
    for (const rel of [
      "src/features/home-neural/home-variant-request.ts",
      "src/app/api/admin/pages/home-variant/route.ts",
      "src/features/admin/theme-editor/HomeDesignSwitcher.tsx",
      "src/features/page-sections/home-sections-view.tsx",
      "src/features/page-sections/home-section-order.ts",
      "src/components/sections/home/classic-home-islands.tsx",
      "src/components/sections/home/classic-home-islands-eager.tsx",
      "src/components/sections/PinnedHero.tsx",
      "src/components/sections/StackLogoBar.tsx",
      "src/components/sections/HomeAutomationLabPreview.tsx",
      "src/components/sections/IntegrationEcosystemVisualizer.tsx",
      "src/components/sections/AiConversationSimulator.tsx",
      "src/components/animations/InteractiveGlobeCanvas.tsx",
      "src/features/admin/PageBuilderClient.tsx",
      "src/features/admin/StorefrontStudioClient.tsx",
      "src/features/admin/page-builder/HeroGlobeStudioPanel.tsx",
      "src/features/admin/page-builder/HomeSectionControls.tsx",
      "src/features/home/home-static-content.ts",
      "src/types/hero-canvas.ts",
      "src/styles/home-hero.css",
      "src/styles/home-intro.css",
    ]) {
      expect(exists(rel), rel).toBe(false);
    }
  });

  it("no source file still refers to the Classic home or the design switch", () => {
    const banned = [
      "homeVariant",
      "resolveHomeVariant",
      "HOME_VARIANTS",
      "HomeDesignSwitcher",
      "homeFrameOverride",
      "home-variant",
      "forceClassicHome",
      "shouldRenderNeuralHome",
      "classic-home-islands",
      "HomeSectionsView",
      "PinnedHero",
      "heroCanvas",
      "HeroCanvasConfig",
      "of-home-sections-root",
      "CLEAN_HOME_9_SECTIONS",
      "HOME_BUILDER_SECTIONS",
    ];
    const hits: string[] = [];
    for (const rel of CODE) {
      const src = read(rel);
      for (const word of banned) if (src.includes(word)) hits.push(`${rel}: ${word}`);
    }
    expect(hits).toEqual([]);
    expect("resolveHomeVariant" in neuralBlocks).toBe(false);
  });

  it("the home page renders only the Neural home, with Organization/WebSite JSON-LD", () => {
    const page = read("src/app/(website)/page.tsx");
    expect(page).toContain("<NeuralHomePage settings={settings} />");
    expect(page).toContain("buildOrganizationAndWebsiteJsonLd(settings, brand)");
    expect(page).toContain("buildHomeMetadata()");
    const preview = read("src/app/(website)/page-preview/[pageSlug]/page.tsx");
    expect(preview).toContain("NeuralLivePreview");
  });

  it("the theme editor opens the home design by default; ?page=home maps to it", () => {
    const editor = read("src/app/admin/editor/page.tsx");
    expect(editor).toContain('rawPage === "home" ? NEURAL_HOME_SLUG : rawPage');
    expect(read("src/features/admin/theme-editor/ThemeEditorClient.tsx")).toContain("NEURAL_HOME_SLUG");
    expect(isHomeDesignSlug(NEURAL_HOME_SLUG)).toBe(true);
    expect(isHomeDesignSlug("home")).toBe(false);
    expect(editorAddableTypes(NEURAL_HOME_SLUG, false, [])).toEqual(["neural_block"]);
    // One home entry in the editor's page list, labelled as the real home page.
    const homeRoute = PREVIEWABLE_SITE_ROUTES.find((r) => r.slug === NEURAL_HOME_SLUG);
    expect(homeRoute?.label).toBe("Home Page (/)");
  });

  it("the page builder no longer has a home: home links go to the editor", () => {
    expect(usesPageBuilder("home")).toBe(false);
    expect(usesPageBuilder(NEURAL_HOME_SLUG)).toBe(false);
    expect(pageDesignHref("home")).toBe(`/admin/editor?page=${NEURAL_HOME_SLUG}`);
    expect(pageDesignHref(NEURAL_HOME_SLUG)).toBe(`/admin/editor?page=${NEURAL_HOME_SLUG}`);
    const builder = read("src/app/admin/builder/page.tsx");
    expect(builder).toContain('if (!requested) redirect("/admin/pages");');
    expect(builder).toContain('redirect(`/admin/editor?page=${NEURAL_HOME_SLUG}`)');
    expect(read("src/features/admin/builder/puck-data.ts")).toContain('export type BuilderPageKind = "custom" | "inner";');
    expect([...builderSectionsFor("custom").map((s) => s.type)].sort()).toEqual([...CUSTOM_PAGE_SECTION_TYPES].sort());
    expect(SECTION_CATALOG.map((c) => c.type).sort()).toEqual([...CUSTOM_PAGE_SECTION_TYPES].sort());
  });

  it("keeps the 'home' record (title / SEO of /) and the reserved slugs", () => {
    expect(BUILT_IN_PAGE_SLUGS).toContain("home");
    expect(BUILT_IN_PAGE_SLUGS).toContain(NEURAL_HOME_SLUG);
    expect(read("src/features/home/home-metadata.ts")).toContain('getCachedPageBySlug("home")');
  });

  it("drops the Classic hero intro from the pre-paint script and the Classic CSS", () => {
    expect(MOTION_INIT_SCRIPT).not.toContain("ofIntro");
    expect(MOTION_INIT_SCRIPT).not.toContain("of_hero_seen");
    expect(read("src/app/layout.tsx")).toContain(MOTION_INIT_SCRIPT);
    const css = CSS.map(read).join("\n");
    for (const selector of [".mt-partner-row", ".mt-feature-banner", ".mt-bento-grid", ".mt-about-section", ".of-hero-", ".mt-ribbon-marquee", "#of-home-sections-root"]) {
      expect(css, selector).not.toContain(selector);
    }
  });

  it("leaves the unrelated 'classic' things alone (colour preset, navbar layout)", () => {
    expect(read("src/features/admin/theme/ButtonThemeSettings.tsx")).toContain("MONTOLAB_CLASSIC_LIGHT_LIGHT");
    expect(read("src/types/content.ts")).toContain('headerLayout?: "centered_pill" | "classic";');
    expect(exists("src/styles/home-neural.css")).toBe(true);
    expect(exists("public/images/home-neural")).toBe(true);
  });
});
