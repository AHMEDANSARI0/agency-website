import type { PageSectionType } from "@/types/content";
import type { CmsTab } from "@/features/admin/cms/cms-helpers";
import { adminContentHref, adminContentHrefForLegacyTab } from "@/lib/admin/content-routes";

/**
 * Left icon rail of the theme editor. Phase 35: the editor is for the THEME
 * only — page sections, colours, fonts, buttons, header, footer, animations.
 * Pages (title/SEO/publish), content libraries, site settings and brand are
 * Admin sidebar pages; the editor links to them.
 */
export type EditorRailTab = "sections" | "theme";

/** Kept for old deep links / selections; these panels now live in Admin → Site settings. */
export type SettingsPanel = "business" | "pricing" | "notfound";

/** Wide managers shown in the center instead of the canvas (own save buttons). */
export type EditorWorkspace = { kind: "theme" } | { kind: "motion" };

export const THEME_WORKSPACES: { kind: EditorWorkspace["kind"]; label: string; hint: string }[] = [
  { kind: "theme", label: "Colors, typography & style", hint: "Colors, fonts, buttons, light/dark mode" },
  { kind: "motion", label: "Card animations", hint: "How cards animate in on scroll" },
];

/** Site-wide areas managed from the Admin sidebar (opened in a new tab from the editor). */
export const ADMIN_AREA_LINKS: { href: string; label: string; hint: string }[] = [
  { href: "/admin/pages", label: "Pages, titles & SEO", hint: "New page, meta tags, publish" },
  { href: "/admin/brand", label: "Logo & brand", hint: "Logos, favicon, brand assets" },
  { href: "/admin/settings", label: "Site settings", hint: "Business details, pricing, 404 page" },
];

export const CONTENT_TABS: { tab: CmsTab; label: string }[] = [
  { tab: "service", label: "Services" },
  { tab: "case_study", label: "Case studies & projects" },
  { tab: "blog", label: "Blog posts" },
  { tab: "faq", label: "FAQs" },
  { tab: "testimonial", label: "Testimonials" },
  { tab: "team", label: "Team members" },
];

const SECTION_CONTENT: Partial<Record<PageSectionType, CmsTab>> = {
  flagship_systems: "service",
  services_overview: "service",
  case_studies_highlight: "case_study",
  insights_preview: "blog",
  faq_section: "faq",
  testimonials: "testimonial",
  team_preview: "team",
  founder_intro: "team",
};

/** Content library behind a section (e.g. the blog grid → blog posts). */
export function contentTabForSection(type: PageSectionType): CmsTab | null {
  return SECTION_CONTENT[type] ?? null;
}

export type PageContentTarget =
  | { kind: "content"; tab: CmsTab; label: string }
  | { kind: "settings"; panel: SettingsPanel; label: string };

const PAGE_CONTENT: Record<string, PageContentTarget> = {
  services: { kind: "content", tab: "service", label: "Services" },
  solutions: { kind: "content", tab: "service", label: "Services" },
  "case-studies": { kind: "content", tab: "case_study", label: "Case studies" },
  blog: { kind: "content", tab: "blog", label: "Blog posts" },
  faq: { kind: "content", tab: "faq", label: "FAQs" },
  team: { kind: "content", tab: "team", label: "Team members" },
  about: { kind: "content", tab: "team", label: "Team members" },
  pricing: { kind: "settings", panel: "pricing", label: "Pricing" },
};

/**
 * What the body of an inner page is made of, so one click on it in the
 * canvas opens the right editor (services list → Services content, …).
 */
export function pageContentTarget(slug: string): PageContentTarget | null {
  return PAGE_CONTENT[slug] ?? null;
}

export interface EditorArea {
  rail: EditorRailTab;
  workspace: EditorWorkspace | null;
}

/**
 * Deep links into the editor (`/admin/editor?area=theme`). Areas that moved to
 * the Admin sidebar are answered by `movedEditorAreaHref` (a redirect) instead.
 */
export function resolveEditorArea(
  area: string | undefined,
  _tab: string | undefined,
  can: { theme: boolean; brand?: boolean; settings?: boolean }
): EditorArea | null {
  if (area === "theme" && can.theme) return { rail: "theme", workspace: { kind: "theme" } };
  if (area === "motion" && can.theme) return { rail: "theme", workspace: { kind: "motion" } };
  return null;
}

/** Old editor deep links whose area is now an Admin sidebar page. */
export function movedEditorAreaHref(area: string | undefined, tab: string | undefined): string | null {
  if (area === "brand") return "/admin/brand";
  if (area === "settings") return "/admin/settings";
  if (area === "pages") return "/admin/pages";
  if (area === "content") return adminContentHrefForLegacyTab(tab);
  return null;
}

/** Where the content behind a section / page lives in the Admin. */
export function adminHrefForContentTab(tab: CmsTab): string {
  return adminContentHref(tab);
}

export function adminHrefForPageTarget(target: PageContentTarget): string {
  return target.kind === "content"
    ? adminContentHref(target.tab)
    : `/admin/settings?section=${target.panel}`;
}

/** Maps a canvas pathname ("/blog") back to the editor page slug ("blog"). */
export function slugFromPathname(pathname: string): string {
  const clean = pathname.replace(/\/+$/, "").replace(/^\/page-preview(?=\/)/, "");
  return clean === "" ? "home" : clean.replace(/^\//, "").split("/")[0];
}
