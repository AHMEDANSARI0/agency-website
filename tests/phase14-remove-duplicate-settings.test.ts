import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveEditorArea } from "@/features/admin/theme-editor/editor-targets";

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");
const ALL = { theme: true, brand: true, settings: true };

describe("Phase 14 — one place to customize the site", () => {
  it("admin sidebar no longer duplicates what the theme editor edits", () => {
    const shell = read("src/components/admin/AdminShell.tsx");
    expect(shell).toContain('href: "/admin/editor"');
    for (const removed of [
      'href: "/admin/pages"',
      'href: "/admin/theme"',
      'href: "/admin/brand"',
      'href: "/admin/settings"',
      "Pages & Live Studio",
      "Menus, Footer & 404",
    ]) {
      expect(shell).not.toContain(removed);
    }
    // Content Studio only for roles that cannot open the theme editor (authors).
    expect(shell).toContain('hiddenWithPermission: "content:edit_any"');
    expect(shell).toContain('href: "/admin/seo"');
    expect(shell).toContain('href: "/admin/media"');
  });

  it("old customization URLs lead into the theme editor", () => {
    const storefront = read("src/app/admin/(protected)/storefront/page.tsx");
    expect(storefront).toContain("redirect(themeEditorHref(");
    expect(storefront).toContain("/admin/editor?area=");
    expect(read("src/app/admin/(protected)/brand/page.tsx")).toContain("tab=brand");
    expect(read("src/app/admin/(protected)/cms/page.tsx")).toContain("&type=");
    const dashboard = read("src/app/admin/(protected)/page.tsx");
    expect(dashboard).not.toContain("/admin/storefront?tab=");
  });

  it("deep links open the right editor area, respecting permissions", () => {
    expect(resolveEditorArea("theme", undefined, ALL)).toEqual({
      rail: "theme",
      workspace: { kind: "theme" },
    });
    expect(resolveEditorArea("brand", undefined, ALL)?.workspace).toEqual({ kind: "brand" });
    expect(resolveEditorArea("settings", undefined, ALL)).toEqual({ rail: "settings", workspace: null });
    expect(resolveEditorArea("content", "blog", ALL)?.workspace).toEqual({ kind: "content", tab: "blog" });
    expect(resolveEditorArea("content", "bogus", ALL)?.workspace).toEqual({ kind: "content", tab: "service" });
    expect(resolveEditorArea("theme", undefined, { ...ALL, theme: false })).toBeNull();
    expect(resolveEditorArea(undefined, undefined, ALL)).toBeNull();
  });

  it("embedded managers hide their own duplicate shortcut bars", () => {
    const cms = read("src/features/admin/CmsWorkspaceClient.tsx");
    expect(cms).toContain("{!embedded && (");
    expect(cms).not.toContain("/admin/storefront?tab=");
    const theme = read("src/features/admin/ThemeManagerClient.tsx");
    expect(theme).toContain("{!embedded && (");
    expect(theme).not.toContain("/admin/storefront?tab=");
    expect(read("src/features/admin/theme-editor/ThemeEditorWorkspace.tsx")).toContain("embedded\n");
  });
});
