import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/database";
import { DELETE as deletePage, PUT as putPage } from "@/app/api/admin/pages/route";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import {
  BUILT_IN_PAGE_SLUGS,
  buildCustomPageSections,
  buildPageNavItem,
  customPagePreviewPath,
  isCustomPageSlug,
  removeNavLinksTo,
  slugifyPageName,
  validateNewPageSlug,
} from "@/features/pages/custom-pages";
import { buildCustomPageMetadata } from "@/features/pages/custom-page-metadata";
import { SearchResultPreview } from "@/features/admin/pages/SearchResultPreview";
import { SiteLinksDatalist, SITE_LINKS_LIST_ID } from "@/features/admin/pages/SiteLinksDatalist";
import { slugFromPathname } from "@/features/admin/theme-editor/editor-targets";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";
import type { NavItem } from "@/types/content";

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");

describe("Phase 16 — custom page helpers", () => {
  it("turns a page name into a safe URL and blocks taken/reserved ones", () => {
    expect(slugifyPageName("Projects & Case Work!")).toBe("projects-and-case-work");
    expect(slugifyPageName("  Café Menu ")).toBe("cafe-menu");
    expect(isCustomPageSlug("projects")).toBe(true);
    for (const slug of ["about", "admin", "api", "page-preview", "Projects", "a--b", "x.y"]) {
      expect(isCustomPageSlug(slug), slug).toBe(false);
    }
    expect(validateNewPageSlug("projects", [])).toBeNull();
    expect(validateNewPageSlug("projects", ["projects"])).toMatch(/already exists/);
    expect(validateNewPageSlug("pricing", [])).toMatch(/built-in/);
    expect(validateNewPageSlug("admin", [])).toMatch(/reserved/);
    expect(BUILT_IN_PAGE_SLUGS).toContain("home");
    expect(customPagePreviewPath("projects")).toBe("/page-preview/projects");
    expect(slugFromPathname("/page-preview/projects")).toBe("projects");
  });

  it("starts pages from templates", () => {
    const sections = buildCustomPageSections("projects", "Projects", "projects", "Our work");
    expect(sections.map((s) => s.type)).toEqual(["hero", "case_studies_highlight", "cta_banner"]);
    expect(sections[0]).toMatchObject({ title: "Projects", subtitle: "Our work" });
    expect(buildCustomPageSections("x", "X", "blank")).toHaveLength(1);
  });

  it("adds and removes menu links for a page", () => {
    const nav: NavItem[] = [{ id: "a", label: "Home", href: "/", isVisible: true, order: 3 }];
    const item = buildPageNavItem("projects", "Projects", nav);
    expect(item).toMatchObject({ href: "/projects", label: "Projects", order: 4, isVisible: true });
    const withChild: NavItem[] = [
      ...nav,
      item,
      { id: "c", label: "More", href: "/more", isVisible: true, order: 5, children: [{ ...item, id: "d" }] },
    ];
    const cleaned = removeNavLinksTo(withChild, "/projects");
    expect(cleaned.map((n) => n.href)).toEqual(["/", "/more"]);
    expect(cleaned[1].children).toEqual([]);
  });

  it("builds Google metadata: 'Title | Montolab', description, canonical", () => {
    const settings = createInitialSeedSnapshot().siteSettings;
    const meta = buildCustomPageMetadata(
      {
        id: "p1",
        slug: "projects",
        title: "Projects",
        status: "published",
        scheduledFor: null,
        sections: buildCustomPageSections("projects", "Projects", "projects"),
        draftSections: [],
        seo: { seoTitle: "Projects | Montolab", seoDescription: "Work we shipped.", noIndex: false },
        updatedAt: new Date().toISOString(),
      },
      settings
    );
    expect(meta.title).toBe("Projects");
    expect(meta.description).toBe("Work we shipped.");
    expect(String(meta.alternates?.canonical)).toMatch(/\/projects$/);
    expect(meta.robots).toEqual({ index: true, follow: true });
  });

  it("shows a Google-style preview and link suggestions", () => {
    const html = renderToStaticMarkup(
      <SearchResultPreview path="/projects" title="Projects" description="Work we shipped." brand="Montolab" />
    );
    expect(html).toContain("Projects | Montolab");
    expect(html).toContain("› projects");
    const list = renderToStaticMarkup(
      <SiteLinksDatalist links={[{ href: "/projects", label: "Projects" }, { href: "/projects", label: "dup" }]} />
    );
    expect(list).toContain(`id="${SITE_LINKS_LIST_ID}"`);
    expect(list.match(/<option/g)).toHaveLength(1);
  });
});

describe("Phase 16 — pages API create / delete", () => {
  let tempDir = "";
  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "montolab-p16-"));
    process.env.MONTOLAB_LOCAL_DB_PATH = path.join(tempDir, "db.json");
    delete process.env.DATABASE_URL;
  });
  afterEach(() => {
    delete process.env.MONTOLAB_LOCAL_DB_PATH;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  async function headers(): Promise<HeadersInit> {
    const users = await db.listUsers();
    const admin = users.find((u) => u.role === "SUPER_ADMIN") ?? users[0]!;
    const token = createSessionToken({
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
      sessionVersion: admin.sessionVersion ?? 1,
    });
    return {
      "Content-Type": "application/json",
      Origin: "http://localhost:3000",
      Host: "localhost:3000",
      Cookie: `${SESSION_COOKIE_NAME}=${token}`,
    };
  }

  const body = (slug: string, publish = false) =>
    JSON.stringify({
      slug,
      title: "Projects",
      sections: buildCustomPageSections(slug, "Projects", "projects"),
      publish,
      seo: { seoTitle: "Projects", seoDescription: "Work we shipped." },
    });

  it("creates a draft page, publishes it, and deletes it", async () => {
    const h = await headers();
    const created = await putPage(
      new Request("http://localhost:3000/api/admin/pages", { method: "PUT", headers: h, body: body("projects") })
    );
    expect(created.status).toBe(200);
    const draft = await db.getPageBySlug("projects");
    expect(draft?.status).toBe("draft");
    expect(draft?.sections).toEqual([]);
    expect(draft?.draftSeo?.seoDescription).toBe("Work we shipped.");

    const published = await putPage(
      new Request("http://localhost:3000/api/admin/pages", { method: "PUT", headers: h, body: body("projects", true) })
    );
    expect(published.status).toBe(200);
    expect((await db.getPageBySlug("projects"))?.sections.length).toBe(3);

    const live = await db.getSiteSettings();
    const withLink = { ...live, navigation: [...live.navigation, buildPageNavItem("projects", "Projects", live.navigation)] };
    await db.saveSiteSettings(withLink);
    await db.saveSiteSettingsDraft(withLink);

    const removed = await deletePage(
      new Request("http://localhost:3000/api/admin/pages?slug=projects", { method: "DELETE", headers: h })
    );
    expect(removed.status).toBe(200);
    expect(await db.getPageBySlug("projects")).toBeNull();
    expect((await db.getSiteSettings()).navigation.some((n) => n.href === "/projects")).toBe(false);
    expect((await db.getSiteSettingsDraft()).navigation.some((n) => n.href === "/projects")).toBe(false);
  });

  it("refuses reserved URLs and never deletes built-in pages", async () => {
    const h = await headers();
    const reserved = await putPage(
      new Request("http://localhost:3000/api/admin/pages", { method: "PUT", headers: h, body: body("admin") })
    );
    expect(reserved.status).toBe(400);
    const builtIn = await deletePage(
      new Request("http://localhost:3000/api/admin/pages?slug=about", { method: "DELETE", headers: h })
    );
    expect(builtIn.status).toBe(400);
  });
});

describe("Phase 16 — public route, preview, sitemap, editor wiring", () => {
  it("renders custom pages publicly and drafts only for admins", () => {
    const route = read("src/app/(website)/[pageSlug]/page.tsx");
    expect(route).toContain("isCustomPageSlug");
    expect(route).toContain("notFound()");
    expect(route).toContain("buildCustomPageMetadata");
    expect(route).toContain("buildBreadcrumbJsonLd");
    const preview = read("src/app/(website)/page-preview/[pageSlug]/page.tsx");
    expect(preview).toContain("getCurrentAdminUser");
    expect(preview).toContain('"content:edit_any"');
    expect(preview).toContain("index: false");
    expect(read("src/app/robots.ts")).toContain('"/page-preview/"');
    expect(read("src/app/sitemap.ts")).toContain("isCustomPageSlug");
  });

  it("Admin → Pages adds/deletes pages; the editor suggests links in every link field", () => {
    // Phase 35: page creation lives in the Admin sidebar (Pages), not in the theme editor.
    const manager = read("src/features/admin/pages/PagesManagerClient.tsx");
    expect(manager).toContain("NewPageDialog");
    expect(manager).toContain('data-testid="new-page-button"');
    expect(manager).toContain("buildPageNavItem");
    expect(manager).toContain('"DELETE"');
    const client = read("src/features/admin/theme-editor/ThemeEditorClient.tsx");
    expect(client).not.toContain("NewPageDialog");
    expect(client).toContain("SiteLinksDatalist");
    expect(client).toContain("customPagePreviewPath");
    expect(read("src/features/admin/theme-editor/ThemeEditorTopBar.tsx")).not.toContain('data-testid="add-page-button"');
    for (const file of [
      "src/features/admin/site-settings/NavigationLinkCard.tsx",
      "src/features/admin/FooterStyleEditor.tsx",
      "src/features/admin/page-builder/SectionInlineEditor.tsx",
      "src/features/admin/page-builder/HomeSectionControls.tsx",
    ]) {
      expect(read(file), file).toContain("list={SITE_LINKS_LIST_ID}");
    }
  });
});
