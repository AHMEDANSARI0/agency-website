import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PageSectionBlock } from "@/types/content";
import { CLEAN_HOME_9_SECTIONS } from "@/features/admin/page-builder/section-catalog";
import {
  addSection,
  buildLayerTree,
  canRemoveSection,
  isRemovedSection,
  removeChildBlock,
  removeSectionAt,
} from "@/features/admin/theme-editor/layer-tree";
import { buildDraftThemePreview } from "@/features/admin/theme-editor/use-draft-theme";
import {
  ASPECT_PRESETS,
  editedFileName,
  formatBytes,
  isEditableImage,
  outputSize,
  rotatedSize,
} from "@/features/admin/image-editor/image-processing";
import { ImagePlacementPreview } from "@/features/admin/image-editor/ImagePlacementPreview";
import { resolveHeroPreviewText } from "@/features/home/home-section-props";
import { HOME_SECTION_DEFAULTS } from "@/features/home/home-defaults";

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");
const home = (): PageSectionBlock[] => structuredClone(CLEAN_HOME_9_SECTIONS);
const inner = (): PageSectionBlock[] => [
  { ...structuredClone(CLEAN_HOME_9_SECTIONS[0]), id: "about-hero", title: "About" },
  { ...structuredClone(CLEAN_HOME_9_SECTIONS[8]), id: "about-cta" },
];

describe("Phase 15 — admin sidebar stays put", () => {
  it("does not let body overflow-x break the sticky admin sidebar", () => {
    expect(read("src/styles/globals.css")).toContain("body:has(.admin-console)");
  });
});

describe("Phase 15 — removing sections and blocks", () => {
  it("home sections are really removed (last one stays)", () => {
    const sections = home();
    const next = removeSectionAt(sections, 1, "home");
    expect(next).toHaveLength(sections.length - 1);
    expect(next.find((s) => s.id === sections[1].id)).toBeUndefined();
    expect(canRemoveSection([sections[0]], 0, "home")).toBe(false);
  });

  it("inner-page hero / CTA banner are soft-removed and hidden from the layer list", () => {
    const sections = inner();
    expect(canRemoveSection([sections[0]], 0, "about")).toBe(true);
    const next = removeSectionAt(sections, 0, "about");
    expect(next).toHaveLength(2);
    expect(next[0].isVisible).toBe(false);
    expect(isRemovedSection(next[0])).toBe(true);
    expect(buildLayerTree(next, "about").map((n) => n.id)).toEqual(["about-cta"]);

    // Adding it back restores the same block instead of duplicating it.
    const restored = addSection("hero", "about", next);
    expect(restored.id).toBe("about-hero");
    expect(restored.sections).toHaveLength(2);
    expect(restored.sections[0].isVisible).toBe(true);
    expect(isRemovedSection(restored.sections[0])).toBe(false);
  });

  it("removes a single repeatable child block", () => {
    const sections: PageSectionBlock[] = [
      { ...home()[0], id: "s1", config: { items: [{ a: 1 }, { a: 2 }, { a: 3 }] } },
    ];
    const next = removeChildBlock(sections, "s1:items:1");
    expect(next[0].config?.items).toEqual([{ a: 1 }, { a: 3 }]);
    expect(removeChildBlock(sections, "nope")).toBe(sections);
  });

  it("the public site keeps removed flags through save", () => {
    expect(read("src/features/pages/inner-page-extras.ts")).toContain('"removed"');
    expect(read("src/components/visual-editor/VisualEditorCanvasBridge.tsx")).toContain("knownIdsRef");
  });
});

describe("Phase 15 — editor canvas matches the site", () => {
  it("hero preview text applies the same legacy mapping as the site", () => {
    const legacy = resolveHeroPreviewText({
      title: "Automate the work. Accelerate the business.",
      config: { ctaLabel: "Book a free workflow review", ctaHref: "/contact?intent=call" },
    });
    expect(legacy.ctaLabel).toBe(HOME_SECTION_DEFAULTS.hero.ctaLabel);
    expect(legacy.ctaHref).toBe(HOME_SECTION_DEFAULTS.hero.ctaHref);
    const custom = resolveHeroPreviewText({ title: "Hello", config: { ctaLabel: "Go" } });
    expect(custom.headline).toBe("Hello");
    expect(custom.ctaLabel).toBe("Go");
    expect(read("src/components/sections/PinnedHero.tsx")).toContain("resolveHeroPreviewText");
  });

  it("the canvas renders the draft theme (what Publish makes live)", () => {
    const preview = buildDraftThemePreview({
      activePresetId: "montolab-dark-purple-ai",
      defaultMode: "dark",
      draft: { tokens: { primary: "#123456" } },
    } as never);
    expect(preview.themePreview.activePresetId).toBe("montolab-dark-purple-ai");
    expect(preview.themeMode).toBe("dark");
    expect(read("src/features/admin/theme-editor/ThemeEditorClient.tsx")).toContain(
      "MONTOLAB_THEME_PREVIEW"
    );
  });
});

describe("Phase 15 — image editor & draft preview", () => {
  it("only edits raster images it can re-encode", () => {
    expect(isEditableImage({ type: "image/png" } as File)).toBe(true);
    expect(isEditableImage({ type: "image/webp" } as File)).toBe(true);
    expect(isEditableImage({ type: "image/gif" } as File)).toBe(false);
    expect(isEditableImage({ type: "application/pdf" } as File)).toBe(false);
  });

  it("resizes without upscaling and names the output", () => {
    expect(outputSize({ width: 4000, height: 2000 }, 1920)).toEqual({
      width: 1920,
      height: 960,
    });
    expect(outputSize({ width: 800, height: 600 }, 1920)).toEqual({
      width: 800,
      height: 600,
    });
    const r = rotatedSize(100, 50, 90);
    expect(Math.round(r.width)).toBe(50);
    expect(Math.round(r.height)).toBe(100);
    expect(editedFileName("Team Photo.JPG", "image/webp")).toBe("Team-Photo-edited.webp");
    expect(formatBytes(2048)).toMatch(/KB/);
    expect(ASPECT_PRESETS.some((p) => p.id === "16:9")).toBe(true);
  });

  it("draft preview shows the image in the site's common slots", () => {
    const html = renderToStaticMarkup(<ImagePlacementPreview src="/x.webp" />);
    expect(html).toContain('data-testid="image-placement-preview"');
    expect(html).toContain("Mobile");
    expect(html.match(/src="\/x\.webp"/g)?.length).toBeGreaterThanOrEqual(4);
  });

  it("every upload path opens the editor first", () => {
    for (const file of [
      "src/features/admin/MediaLibraryClient.tsx",
      "src/features/admin/page-builder/AdminImageField.tsx",
      "src/features/admin/OwnerValuesForm.tsx",
    ]) {
      expect(read(file)).toContain("ImageEditorModal");
    }
    const modal = read("src/features/admin/image-editor/ImageEditorModal.tsx");
    expect(modal).toContain('from "react-easy-crop"');
    expect(modal).toContain("Draft preview");
    expect(modal).toContain('aria-modal="true"');
    expect(read("src/features/admin/page-builder/AdminImageField.tsx")).toContain(
      "ImagePreviewDialog"
    );
  });
});
