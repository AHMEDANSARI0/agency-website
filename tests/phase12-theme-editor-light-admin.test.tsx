import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { PageSectionBlock } from "@/types/content";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";
import { CLEAN_HOME_9_SECTIONS } from "@/features/admin/page-builder/section-catalog";
import {
  applyToolbarAction,
  buildLayerTree,
  createSectionBlock,
  deriveChildBlocks,
  duplicateSection,
  moveSection,
  removeSectionAt,
} from "@/features/admin/theme-editor/layer-tree";
import {
  HISTORY_MERGE_MS,
  createHistory,
  pushHistory,
  redoHistory,
  undoHistory,
} from "@/features/admin/theme-editor/editor-history";
import { saveThemeEditorChanges } from "@/features/admin/theme-editor/theme-editor-save";
import { ThemeEditorClient } from "@/features/admin/theme-editor/ThemeEditorClient";
import { ThemeInspector, type PageMetaState } from "@/features/admin/theme-editor/ThemeInspector";
import { ThemeLayerTree } from "@/features/admin/theme-editor/ThemeLayerTree";
import { normalizeHeroCanvasConfig } from "@/types/hero-canvas";

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");
const lines = (rel: string) => read(rel).split("\n").length;
const home = (): PageSectionBlock[] => structuredClone(CLEAN_HOME_9_SECTIONS);
const noop = () => undefined;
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

describe("Phase 12 — layer tree model", () => {
  it("lists sections in page order with clean labels and nested child blocks", () => {
    const sections = home();
    sections[1] = {
      ...sections[1],
      subtitle: "Lead",
      config: { ctaLabel: "Book", partnerItems: [{ label: "Zapier" }, { name: "Slack" }, "HubSpot"] },
    };
    const tree = buildLayerTree(sections, "home");
    expect(tree.map((n) => n.id)).toEqual(sections.map((s) => s.id));
    expect(tree[0].label).not.toMatch(/^\d+\./);
    expect(tree[1].children.map((c) => c.label)).toEqual([
      "Heading",
      "Text",
      "Button · Book",
      "Zapier",
      "Slack",
      "HubSpot",
    ]);
    expect(buildLayerTree(sections, "about")[0].label).toBe("Page header");
    const many = { ...sections[0], config: { items: Array.from({ length: 20 }, (_, i) => ({ title: `T${i}` })) } };
    expect(deriveChildBlocks(many).length).toBeLessThanOrEqual(8);
  });

  it("moves, duplicates, removes and adds sections immutably with renumbered order", () => {
    const sections = home();
    const moved = moveSection(sections, 0, 2);
    expect(moved[2].id).toBe(sections[0].id);
    expect(moved.map((s) => s.order)).toEqual(sections.map((_, i) => i + 1));
    expect(moveSection(sections, 0, -1)).toBe(sections);
    expect(moveSection(sections, 3, 3)).toBe(sections);

    const dup = duplicateSection(sections, 1);
    expect(dup.sections).toHaveLength(sections.length + 1);
    expect(dup.sections[2].type).toBe(sections[1].type);
    expect(dup.newId).not.toBe(sections[1].id);
    expect(new Set(dup.sections.map((s) => s.id)).size).toBe(dup.sections.length);

    expect(removeSectionAt(sections, 0)).toHaveLength(sections.length - 1);
    expect(removeSectionAt([sections[0]], 0)).toHaveLength(1);

    const added = createSectionBlock("rich_text", "home", sections);
    expect(added.order).toBe(sections.length + 1);
    expect(String(added.config?.markdown)).toContain("##");
    expect(sections.some((s) => s.id === added.id)).toBe(false);
  });

  it("applies floating canvas toolbar actions", () => {
    const sections = home();
    const id = sections[2].id;
    expect(applyToolbarAction(sections, id, "move_up").sections[1].id).toBe(id);
    expect(applyToolbarAction(sections, id, "move_down").sections[3].id).toBe(id);
    const hidden = applyToolbarAction(sections, id, "toggle_visibility");
    expect(hidden.sections[2].isVisible).toBe(false);
    const removed = applyToolbarAction(sections, id, "remove");
    expect(removed.sections.some((s) => s.id === id)).toBe(false);
    expect(removed.selectedId).toBe(sections[3].id);
    const dup = applyToolbarAction(sections, id, "duplicate");
    expect(dup.sections).toHaveLength(sections.length + 1);
    expect(dup.selectedId).toBe(dup.sections[3].id);
    expect(applyToolbarAction(sections, "missing", "remove").sections).toBe(sections);
  });
});

describe("Phase 12 — undo / redo history", () => {
  it("pushes, merges typing bursts, undoes and redoes", () => {
    let h = createHistory("a");
    h = pushHistory(h, "b", 1000);
    h = pushHistory(h, "bc", 1000 + HISTORY_MERGE_MS - 1); // merged burst
    expect(h.past).toEqual(["a"]);
    h = pushHistory(h, "bcd", 1000 + HISTORY_MERGE_MS * 3);
    expect(h.past).toEqual(["a", "bc"]);
    h = undoHistory(h);
    expect(h.present).toBe("bc");
    h = undoHistory(h);
    expect(h.present).toBe("a");
    expect(undoHistory(h)).toBe(h);
    h = redoHistory(h);
    expect(h.present).toBe("bc");
    h = pushHistory(h, "x", 99999);
    expect(h.future).toEqual([]);
  });
});

describe("Phase 12 — saving reuses the admin APIs", () => {
  it("saves the page and the header/footer settings in one go", async () => {
    const calls: { url: string; body: Record<string, unknown> }[] = [];
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init?.body)) });
      return new Response(JSON.stringify({ ok: true, page: { slug: "home" } }), { status: 200 });
    });
    const settings = createInitialSeedSnapshot().siteSettings;
    const result = await saveThemeEditorChanges(
      {
        publish: true,
        page: { slug: "home", sections: home(), include: true },
        settings,
      },
      fetcher
    );
    expect(result.ok).toBe(true);
    expect(result.settingsSaved).toBe(true);
    expect(calls.map((c) => c.url)).toEqual(["/api/admin/pages", "/api/admin/settings"]);
    expect(calls[0].body.publish).toBe(true);
    expect(calls[1].body.publish).toBe(true);
    // Phase 35: the editor never sends title / SEO — the server keeps Admin → Pages values.
    expect(calls[0].body).not.toHaveProperty("seo");
    expect(calls[0].body).not.toHaveProperty("title");
    expect(calls[0].body).not.toHaveProperty("scheduledFor");
  });

  it("Phase 35: settings saves merge with the latest draft instead of overwriting it", async () => {
    const seed = createInitialSeedSnapshot().siteSettings;
    const baseline = structuredClone(seed);
    // Meanwhile Admin → Site settings changed the contact email…
    const latest = { ...structuredClone(seed), contactEmail: "new@montolab.com" };
    // …while the editor changed only the tagline.
    const current = { ...structuredClone(seed), tagline: "New tagline" };
    const calls: { url: string; method: string; body: Record<string, unknown> | null }[] = [];
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : null });
      if (method === "GET") return new Response(JSON.stringify({ settings: latest }), { status: 200 });
      return new Response(JSON.stringify({ ok: true, settings: JSON.parse(String(init?.body)) }), { status: 200 });
    });
    const result = await saveThemeEditorChanges(
      {
        publish: false,
        page: { slug: "home", sections: home(), include: false },
        settings: current,
        settingsBaseline: baseline,
      },
      fetcher
    );
    expect(result.ok).toBe(true);
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      "GET /api/admin/settings?draft=1",
      "PUT /api/admin/settings",
    ]);
    expect(calls[1].body?.contactEmail).toBe("new@montolab.com");
    expect(calls[1].body?.tagline).toBe("New tagline");
    expect(result.savedSettings?.tagline).toBe("New tagline");
  });

  it("reports API errors and keeps edits", async () => {
    const fetcher = vi.fn(async () =>
      new Response(JSON.stringify({ error: "Invalid layout" }), { status: 400 })
    );
    const result = await saveThemeEditorChanges(
      { publish: false, page: { slug: "home", sections: home(), include: true }, settings: null },
      fetcher
    );
    expect(result.ok).toBe(false);
    expect(result.message).toBe("Invalid layout");
  });
});

describe("Phase 12 — theme editor UI", () => {
  it("renders the 3-column Shopify-style editor: tree, live canvas, settings, top bar", () => {
    delete process.env.DATABASE_URL;
    const seed = createInitialSeedSnapshot();
    const html = renderToStaticMarkup(
      <ThemeEditorClient
        initialPages={seed.pages}
        initialSettings={seed.siteSettings}
        settingsDraftPending={false}
        canPublish
      />
    );
    expect(html).toContain('data-testid="theme-editor"');
    expect(html).toContain("Header &amp; menu");
    expect(html).toContain("Template");
    expect(html).toContain("Footer");
    // Phase 37: home sections are edited in the page builder (the old list stays as a hidden fallback).
    expect(html).toContain("Edit sections in the page builder");
    expect(html).toContain('href="/admin/builder?page=home"');
    expect(html).not.toContain("Add section");
    expect(html).toContain('title="Live storefront preview"');
    expect(html).toContain("/?ve=1");
    expect(html).toContain('aria-label="Undo"');
    expect(html).toContain('aria-label="Redo"');
    expect(html).toContain("Publish");
    expect(html).toContain('aria-label="Preview device"');
    expect(html).not.toContain("Remove section");
  });

  it("layer tree supports drag & drop only where the layout can be reordered", () => {
    const nodes = buildLayerTree(home(), "home");
    const props = {
      pageLabel: "Home",
      nodes,
      selection: { kind: "section" as const, id: nodes[0].id },
      canEditGlobals: true,
      addableTypes: ["rich_text" as const],
      onSelect: noop,
      onMove: noop,
      onToggleVisibility: noop,
      onRemove: noop,
      onAdd: noop,
    };
    const draggable = renderToStaticMarkup(<ThemeLayerTree {...props} canReorder />);
    expect(draggable.match(/draggable="true"/g)?.length).toBe(nodes.length);
    expect(draggable).toContain('aria-current="true"');
    const fixed = renderToStaticMarkup(<ThemeLayerTree {...props} canReorder={false} />);
    expect(fixed).not.toContain('draggable="true"');
  });

  it("inspector shows header, footer and section settings", () => {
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
    const header = renderToStaticMarkup(<ThemeInspector {...base} selection={{ kind: "header" }} />);
    expect(header).toContain("Put this link inside a dropdown");
    const footer = renderToStaticMarkup(<ThemeInspector {...base} selection={{ kind: "footer" }} />);
    expect(footer).toContain("Move to column");
    const section = renderToStaticMarkup(
      <ThemeInspector {...base} selection={{ kind: "section", id: base.sections[0].id }} />
    );
    expect(section).toContain('data-testid="theme-inspector-section"');
    expect(section).toContain("Headline");
    const none = renderToStaticMarkup(<ThemeInspector {...base} selection={{ kind: "none" }} />);
    expect(none).toContain("Select a section");
  });

  it("canvas bridge: lazy floating toolbar, placeholders for new sections, removed sections hidden", () => {
    const bridge = read("src/components/visual-editor/VisualEditorCanvasBridge.tsx");
    expect(bridge).toContain('import("@/components/visual-editor/VisualEditorSectionToolbar")');
    expect(bridge).toContain("ssr: false");
    expect(bridge).toContain("data-ve-placeholder");
    expect(bridge).toContain("liveIds.has(id)");
    expect(bridge).toContain("selectedGlobal");
    const toolbar = read("src/components/visual-editor/VisualEditorSectionToolbar.tsx");
    expect(toolbar).toContain("MONTOLAB_VE_SECTION_ACTION");
    expect(toolbar).toContain("window.location.origin");
    const page = read("src/app/admin/editor/page.tsx");
    expect(page).toContain("requireAdminPageAuth");
    expect(page).toContain('"content:edit_any"');
    expect(page).toContain("getSiteSettingsDraft");
  });
});

describe("Phase 12 — light, simple admin", () => {
  it("scopes a neutral, always-light Shopify-like palette to the admin", () => {
    const layout = read("src/app/admin/layout.tsx");
    expect(layout).toContain("admin-console");
    expect(layout).toContain("<AdminLightMode />");
    expect(layout).toContain('dynamic = "force-dynamic"');
    const css = read("src/styles/globals.css");
    const block = css.slice(css.indexOf(".admin-console {"));
    expect(block).toContain("color-scheme: light");
    expect(block).toContain("--mt-color-bg: #F1F1F1");
    expect(css).not.toContain('[data-theme="dark"] .admin-console');
    expect(css).toContain(".admin-console .admin-sidebar { background: #EBEBEB; }");
    const shell = read("src/components/admin/AdminShell.tsx");
    expect(shell).not.toContain("ThemeToggle");
    expect(shell).toContain('href: "/admin/editor"');
    expect(shell).toContain("admin-nav-active");
    expect(shell).not.toContain('"bg-primary text-primary-foreground shadow-xs"');
    const lightMode = read("src/components/admin/AdminLightMode.tsx");
    expect(lightMode).toContain("MutationObserver");
  });

  it("keeps the new editor modules small", () => {
    expect(lines("src/features/admin/theme-editor/ThemeEditorClient.tsx")).toBeLessThanOrEqual(700);
    for (const rel of [
      "src/features/admin/theme-editor/ThemeLayerTree.tsx",
      "src/features/admin/theme-editor/ThemeInspector.tsx",
      "src/features/admin/theme-editor/ThemeEditorTopBar.tsx",
      "src/features/admin/theme-editor/ThemeEditorCanvas.tsx",
      "src/features/admin/theme-editor/layer-tree.ts",
      "src/features/admin/theme-editor/editor-history.ts",
      "src/features/admin/theme-editor/theme-editor-save.ts",
      "src/components/visual-editor/VisualEditorSectionToolbar.tsx",
      "src/components/visual-editor/VisualEditorCanvasBridge.tsx",
    ]) {
      expect(lines(rel), rel).toBeLessThanOrEqual(500);
    }
  });
});
