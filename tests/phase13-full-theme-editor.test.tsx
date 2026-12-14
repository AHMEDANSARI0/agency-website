import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PageSectionBlock } from "@/types/content";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";
import { CLEAN_HOME_9_SECTIONS } from "@/features/admin/page-builder/section-catalog";
import { BUILT_IN_THEME_PRESETS } from "@/features/themes/presets";
import {
  ADMIN_AREA_LINKS,
  CONTENT_TABS,
  adminHrefForPageTarget,
  contentTabForSection,
  pageContentTarget,
  slugFromPathname,
} from "@/features/admin/theme-editor/editor-targets";
import { ThemeEditorClient } from "@/features/admin/theme-editor/ThemeEditorClient";
import { ThemeGlobalNav } from "@/features/admin/theme-editor/ThemeGlobalNav";
import { ThemeInspector, type PageMetaState } from "@/features/admin/theme-editor/ThemeInspector";
import {
  ThemeEditorWorkspace,
  type ThemeEditorGlobalData,
} from "@/features/admin/theme-editor/ThemeEditorWorkspace";
import { normalizeHeroCanvasConfig } from "@/types/hero-canvas";

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");
const lines = (rel: string) => read(rel).split("\n").length;
const noop = () => undefined;
const home = (): PageSectionBlock[] => structuredClone(CLEAN_HOME_9_SECTIONS);
const META: PageMetaState = {
  pageTitle: "Home",
  seoTitle: "",
  seoDescription: "",
  canonicalUrl: "",
  ogTitle: "",
  ogDescription: "",
  ogImageUrl: "",
  noIndex: false,
  scheduledFor: "",
};

function globalData(): ThemeEditorGlobalData {
  const seed = createInitialSeedSnapshot();
  return {
    theme: seed.themeConfig,
    presets: BUILT_IN_THEME_PRESETS,
    cardMotion: seed.cardMotion ?? null,
  };
}

describe("Phase 13 — editor targets", () => {
  it("maps sections and inner pages to the editor that owns their content", () => {
    expect(contentTabForSection("insights_preview")).toBe("blog");
    expect(contentTabForSection("faq_section")).toBe("faq");
    expect(contentTabForSection("hero")).toBeNull();
    expect(pageContentTarget("blog")).toMatchObject({ kind: "content", tab: "blog" });
    expect(pageContentTarget("pricing")).toMatchObject({ kind: "settings", panel: "pricing" });
    expect(pageContentTarget("contact")).toBeNull();
    expect(slugFromPathname("/")).toBe("home");
    expect(slugFromPathname("/case-studies/")).toBe("case-studies");
    expect(CONTENT_TABS.map((t) => t.tab).sort()).toEqual(
      ["blog", "case_study", "faq", "service", "team", "testimonial"]
    );
    // Phase 35: that content is edited in its Admin sidebar page.
    expect(adminHrefForPageTarget(pageContentTarget("blog")!)).toBe("/admin/content/blog");
    expect(adminHrefForPageTarget(pageContentTarget("case-studies")!)).toBe("/admin/content/case-studies");
    expect(adminHrefForPageTarget(pageContentTarget("pricing")!)).toBe("/admin/settings?section=pricing");
    expect(ADMIN_AREA_LINKS.map((l) => l.href)).toEqual(["/admin/pages", "/admin/brand", "/admin/settings"]);
  });
});

describe("Phase 13 — full theme editor UI", () => {
  it("renders a fixed, non-scrolling shell with independently scrolling side panels and a rail", () => {
    delete process.env.DATABASE_URL;
    const seed = createInitialSeedSnapshot();
    const html = renderToStaticMarkup(
      <ThemeEditorClient
        initialPages={seed.pages}
        initialSettings={seed.siteSettings}
        settingsDraftPending={false}
        canPublish
        globalData={globalData()}
      />
    );
    expect(html).toContain("overflow-hidden");
    expect(html).toContain('data-testid="theme-editor-left-panel"');
    expect(html).toContain('data-testid="theme-editor-right-panel"');
    expect(html).toContain('aria-label="Editor areas"');
    for (const label of ["Sections", "Theme settings"]) {
      expect(html).toContain(`aria-label="${label}"`);
    }
    // Phase 35: the theme editor is theme-only — no settings / content rails, no page creation.
    for (const label of ["Site settings", "Content"]) {
      expect(html).not.toContain(`aria-label="${label}"`);
    }
    expect(html).not.toContain('data-testid="add-page-button"');
    const right = html.split('data-testid="theme-editor-right-panel"')[1].split(">")[0];
    expect(right).toContain("overflow-y-auto");
    expect(right).toContain("data-lenis-prevent");
  });

  it("hides rail areas the role cannot use", () => {
    const seed = createInitialSeedSnapshot();
    const html = renderToStaticMarkup(
      <ThemeEditorClient
        initialPages={seed.pages}
        initialSettings={null}
        settingsDraftPending={false}
        canPublish={false}
      />
    );
    expect(html).toContain('aria-label="Sections"');
    expect(html).not.toContain('aria-label="Theme settings"');
    expect(html).not.toContain('aria-label="Content"');
  });

  it("global nav: theme areas + header/footer, everything else links to the Admin", () => {
    const base = {
      selection: { kind: "none" as const },
      workspace: null,
      canEditSettings: true,
      canEditTheme: true,
      onSelect: noop,
      onOpenWorkspace: noop,
    };
    const nav = renderToStaticMarkup(<ThemeGlobalNav {...base} />);
    for (const label of ["Colors, typography &amp; style", "Card animations", "Header &amp; menu", "Footer"]) {
      expect(nav).toContain(label);
    }
    const adminBlock = nav.split('data-testid="editor-admin-links"')[1];
    expect(adminBlock).toBeTruthy();
    for (const href of ["/admin/pages", "/admin/brand", "/admin/settings", "/admin/content/blog", "/admin/content/team"]) {
      expect(adminBlock).toContain(`href="${href}"`);
    }
    expect(adminBlock).toContain('target="_blank"');
    const noSettings = renderToStaticMarkup(<ThemeGlobalNav {...base} canEditSettings={false} />);
    expect(noSettings).not.toContain("Header &amp; menu");
  });

  it("inspector edits pricing / 404 and links sections to their content", () => {
    const seed = createInitialSeedSnapshot();
    const base = {
      slug: "home",
      routePath: "/",
      sections: home(),
      settings: seed.siteSettings,
      meta: META,
      heroCanvasConfig: normalizeHeroCanvasConfig(undefined),
      canvasPositionDragMode: false,
      onToggleDragMode: noop,
      onSwitchToHome: noop,
      onUpdateHeroCanvas: noop,
      onUpdateSection: noop,
      onToggleVisibility: noop,
      onRemoveSection: noop,
      onChangeSettings: noop,
    };
    const pricing = renderToStaticMarkup(
      <ThemeInspector {...base} selection={{ kind: "settings", panel: "pricing" }} />
    );
    expect(pricing).toContain("Pricing");
    expect(pricing).toContain('href="/admin/settings?section=pricing"');
    const notFound = renderToStaticMarkup(
      <ThemeInspector {...base} selection={{ kind: "settings", panel: "notfound" }} />
    );
    expect(notFound).toContain("404 page");
    const insights = base.sections.find((s) => s.type === "faq_section");
    expect(insights).toBeTruthy();
    const section = renderToStaticMarkup(
      <ThemeInspector {...base} selection={{ kind: "section", id: insights!.id }} />
    );
    expect(section).toContain('data-testid="section-content-links"');
    expect(section).toContain("faqs shown here");
    expect(section).toContain('href="/admin/content/faqs"');
    // Page title & SEO: preview + link to Admin → Pages (no SEO form in the editor).
    const page = renderToStaticMarkup(<ThemeInspector {...base} selection={{ kind: "page" }} />);
    expect(page).toContain('data-testid="theme-inspector-page-seo"');
    expect(page).toContain('href="/admin/pages?edit=home"');
    expect(page).not.toContain("<textarea");
  });

  it("workspace shows only theme managers (colors/fonts and card motion)", () => {
    const html = renderToStaticMarkup(
      <ThemeEditorWorkspace workspace={{ kind: "theme" }} data={globalData()} onClose={noop} />
    );
    expect(html).toContain('data-testid="theme-editor-workspace"');
    expect(html).toContain("Back to live preview");
  });
});

describe("Phase 13 — standalone route, one-click canvas and budgets", () => {
  it("serves the editor on its own route outside the admin sidebar shell", () => {
    expect(fs.existsSync(path.join(process.cwd(), "src/app/admin/editor/page.tsx"))).toBe(true);
    expect(fs.existsSync(path.join(process.cwd(), "src/app/admin/(protected)/editor/page.tsx"))).toBe(false);
    const page = read("src/app/admin/editor/page.tsx");
    expect(page).toContain("requireAdminPageAuth");
    expect(page).toContain("globalData");
    expect(page).not.toContain("AdminShell");
  });

  it("bridge makes every section one-click selectable and blocks navigation in the editor", () => {
    const bridge = read("src/components/visual-editor/VisualEditorCanvasBridge.tsx");
    expect(bridge).toContain("editorModeRef");
    expect(bridge).toContain("MONTOLAB_VE_CONTENT_CLICKED");
    expect(bridge).toContain('node.setAttribute("data-ve-section-id", sec.id)');
    expect(bridge).toContain("sectionType:");
    const client = read("src/features/admin/theme-editor/ThemeEditorClient.tsx");
    expect(client).toContain('root.style.overflow = "hidden"');
    expect(client).toContain("MONTOLAB_VE_CONTENT_CLICKED");
  });

  it("keeps the theme editor modules within their size budgets", () => {
    expect(lines("src/features/admin/theme-editor/ThemeEditorClient.tsx")).toBeLessThanOrEqual(700);
    for (const file of [
      "editor-targets.ts",
      "ThemeEditorRail.tsx",
      "ThemeGlobalNav.tsx",
      "ThemeEditorWorkspace.tsx",
      "ThemeInspector.tsx",
      "ThemeLayerTree.tsx",
    ]) {
      expect(lines(`src/features/admin/theme-editor/${file}`)).toBeLessThanOrEqual(500);
    }
  });
});
