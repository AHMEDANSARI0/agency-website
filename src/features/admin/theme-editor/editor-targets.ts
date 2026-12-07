import type { PageSectionType } from "@/types/content";
import type { CmsTab } from "@/features/admin/cms/cms-helpers";

/** Left icon rail of the theme editor (like Shopify's Sections / Theme settings). */
export type EditorRailTab = "sections" | "theme" | "settings" | "content";

/** Global site settings edited in the right inspector, saved with Save/Publish. */
export type SettingsPanel = "business" | "pricing" | "notfound";

/** Wide managers shown in the center instead of the canvas (own save buttons). */
export type EditorWorkspace =
  | { kind: "theme" }
  | { kind: "brand" }
  | { kind: "motion" }
  | { kind: "content"; tab: CmsTab };

export const THEME_WORKSPACES: { kind: "theme" | "brand" | "motion"; label: string; hint: string }[] = [
  { kind: "theme", label: "Colors, typography & style", hint: "Theme presets, light/dark mode, motion" },
  { kind: "brand", label: "Logo & brand", hint: "Logos, favicon and brand assets" },
  { kind: "motion", label: "Card animations", hint: "How cards animate in on scroll" },
];

export const SETTINGS_PANELS: { id: SettingsPanel; label: string; hint: string }[] = [
  { id: "business", label: "Business & contact details", hint: "Company name, email, phone, CTAs" },
  { id: "pricing", label: "Pricing", hint: "Pricing page tiers and prices" },
  { id: "notfound", label: "404 page", hint: "Not-found page text and buttons" },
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
 * Deep links into the editor (`/admin/editor?area=content&tab=blog`), used by
 * the old Storefront / Pages / Theme / Brand / Settings URLs that now redirect here.
 */
export function resolveEditorArea(
  area: string | undefined,
  tab: string | undefined,
  can: { theme: boolean; brand: boolean; settings: boolean }
): EditorArea | null {
  if (area === "theme" && can.theme) return { rail: "theme", workspace: { kind: "theme" } };
  if (area === "brand" && can.brand) return { rail: "theme", workspace: { kind: "brand" } };
  if (area === "settings" && can.settings) return { rail: "settings", workspace: null };
  if (area === "content") {
    const match = CONTENT_TABS.find((t) => t.tab === tab)?.tab ?? "service";
    return { rail: "content", workspace: { kind: "content", tab: match } };
  }
  return null;
}

/** Maps a canvas pathname ("/blog") back to the editor page slug ("blog"). */
export function slugFromPathname(pathname: string): string {
  const clean = pathname.replace(/\/+$/, "").replace(/^\/page-preview(?=\/)/, "");
  return clean === "" ? "home" : clean.replace(/^\//, "").split("/")[0];
}
