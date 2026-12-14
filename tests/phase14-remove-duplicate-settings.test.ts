import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  movedEditorAreaHref,
  resolveEditorArea,
} from "@/features/admin/theme-editor/editor-targets";

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");
const ALL = { theme: true, brand: true, settings: true };

/**
 * Phase 14 put every customization inside the theme editor. Phase 35 (owner
 * request) reverses that for non-theme areas: the theme editor is theme-only,
 * and Pages, Site settings, Brand and every content library are Admin
 * sidebar pages again — still with exactly one place to edit each thing.
 */
describe("Phase 14 → 35 — one place to customize each thing", () => {
  it("admin sidebar: theme editor + one page per non-theme area, no duplicates", () => {
    const shell = read("src/components/admin/AdminShell.tsx");
    for (const href of [
      "/admin/editor",
      "/admin/pages",
      "/admin/settings",
      "/admin/brand",
      "/admin/content/blog",
      "/admin/content/services",
      "/admin/content/case-studies",
      "/admin/content/faqs",
      "/admin/content/testimonials",
      "/admin/content/team",
      "/admin/seo",
      "/admin/media",
    ]) {
      expect(shell, href).toContain(`href: "${href}"`);
    }
    for (const removed of ['href: "/admin/theme"', 'href: "/admin/cms"', "Pages & Live Studio", "Menus, Footer & 404"]) {
      expect(shell).not.toContain(removed);
    }
  });

  it("old customization URLs lead to their new home", () => {
    const storefront = read("src/app/admin/(protected)/storefront/page.tsx");
    expect(storefront).toContain("legacyAdminRedirectPath");
    expect(read("src/app/admin/(protected)/brand/page.tsx")).toContain("BrandManagerClient");
    expect(read("src/app/admin/(protected)/cms/page.tsx")).toContain("adminContentHrefForLegacyTab");
    expect(read("src/app/admin/(protected)/theme/page.tsx")).toContain("/admin/editor?area=theme");
    const dashboard = read("src/app/admin/(protected)/page.tsx");
    expect(dashboard).not.toContain("/admin/storefront?tab=");
    expect(dashboard).not.toContain("/admin/cms?tab=");
  });

  it("editor deep links: theme areas open in the editor, moved areas go to the Admin", () => {
    expect(resolveEditorArea("theme", undefined, ALL)).toEqual({
      rail: "theme",
      workspace: { kind: "theme" },
    });
    expect(resolveEditorArea("motion", undefined, ALL)?.workspace).toEqual({ kind: "motion" });
    expect(resolveEditorArea("brand", undefined, ALL)).toBeNull();
    expect(resolveEditorArea("settings", undefined, ALL)).toBeNull();
    expect(resolveEditorArea("content", "blog", ALL)).toBeNull();
    expect(resolveEditorArea("theme", undefined, { ...ALL, theme: false })).toBeNull();
    expect(resolveEditorArea(undefined, undefined, ALL)).toBeNull();

    expect(movedEditorAreaHref("brand", undefined)).toBe("/admin/brand");
    expect(movedEditorAreaHref("settings", undefined)).toBe("/admin/settings");
    expect(movedEditorAreaHref("pages", undefined)).toBe("/admin/pages");
    expect(movedEditorAreaHref("content", "case_study")).toBe("/admin/content/case-studies");
    expect(movedEditorAreaHref("content", "bogus")).toBe("/admin/content/blog");
    expect(movedEditorAreaHref("theme", undefined)).toBeNull();
    expect(read("src/app/admin/editor/page.tsx")).toContain("movedEditorAreaHref(");
  });

  it("embedded managers hide their own duplicate shortcut bars", () => {
    const cms = read("src/features/admin/CmsWorkspaceClient.tsx");
    expect(cms).toContain("{!embedded && (");
    expect(cms).not.toContain("/admin/storefront?tab=");
    const theme = read("src/features/admin/ThemeManagerClient.tsx");
    expect(theme).toContain("{!embedded && (");
    expect(theme).not.toContain("/admin/storefront?tab=");
    expect(theme).not.toContain("/admin/editor?area=settings");
    expect(read("src/features/admin/theme-editor/ThemeEditorWorkspace.tsx")).toContain(" embedded />");
  });
});
