import type { NavItem, PageDocument, PageSectionBlock, PageSectionType, SiteSettings } from "@/types/content";

/**
 * Owner-created pages (e.g. /projects): created in the theme editor, stored
 * as normal page documents and rendered by `app/(website)/[pageSlug]`.
 * Pure helpers shared by the admin UI, the pages API and the public route.
 */

/** Pages that have their own hand-built route (edited, never created/deleted). */
export const BUILT_IN_PAGE_SLUGS = [
  "home",
  "home-neural",
  "services",
  "solutions",
  "case-studies",
  "work",
  "pricing",
  "how-it-works",
  "demos",
  "blog",
  "about",
  "team",
  "faq",
  "contact",
  "privacy-policy",
  "terms-of-service",
  "cookie-policy",
] as const;

/** URLs a custom page can never take (framework, admin, files, feeds). */
const RESERVED_SLUGS = new Set<string>([
  "admin",
  "api",
  "page-preview",
  "preview",
  "sitemap",
  "sitemap-xml",
  "robots",
  "feed",
  "rss",
  "opengraph-image",
  "og",
  "og-render",
  "twitter-image",
  "icon",
  "favicon",
  "manifest",
  "sw",
  "uploads",
  "images",
  "videos",
  "fonts",
  "static",
  "assets",
  "public",
  "next",
  "login",
  "logout",
  "404",
  "500",
  "not-found",
  "error",
]);

export const CUSTOM_PAGE_SLUG_MAX = 60;
export const CUSTOM_PAGE_PREVIEW_PREFIX = "/page-preview/";

/** Sections a custom page can contain (rendered by CustomPageSections). */
export const CUSTOM_PAGE_SECTION_TYPES: PageSectionType[] = [
  "hero",
  "rich_text",
  "case_studies_highlight",
  "flagship_systems",
  "insights_preview",
  "faq_section",
  "team_preview",
  "testimonials",
  "cta_banner",
];

export function slugifyPageName(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, CUSTOM_PAGE_SLUG_MAX)
    .replace(/-+$/g, "");
}

export function isBuiltInPageSlug(slug: string): boolean {
  return (BUILT_IN_PAGE_SLUGS as readonly string[]).includes(slug);
}

/** True for a well-formed slug that is free for an owner-created page. */
export function isCustomPageSlug(slug: string): boolean {
  return (
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) &&
    slug.length <= CUSTOM_PAGE_SLUG_MAX &&
    !isBuiltInPageSlug(slug) &&
    !RESERVED_SLUGS.has(slug)
  );
}

/** Why a new page URL cannot be used, or null when it is fine. */
export function validateNewPageSlug(slug: string, existingSlugs: string[]): string | null {
  if (!slug) return "Enter a page URL.";
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return "Use lowercase letters, numbers and dashes only (e.g. projects).";
  }
  if (slug.length > CUSTOM_PAGE_SLUG_MAX) return `Keep the URL under ${CUSTOM_PAGE_SLUG_MAX} characters.`;
  if (isBuiltInPageSlug(slug)) return `/${slug} is already a built-in page — pick it from the page list.`;
  if (RESERVED_SLUGS.has(slug)) return `/${slug} is reserved by the system.`;
  if (existingSlugs.includes(slug)) return `/${slug} already exists.`;
  return null;
}

export function customPagePath(slug: string): string {
  return `/${slug}`;
}

/** The editor previews custom pages through the admin-only draft route. */
export function customPagePreviewPath(slug: string): string {
  return `${CUSTOM_PAGE_PREVIEW_PREFIX}${slug}`;
}

export function listCustomPages(pages: PageDocument[]): PageDocument[] {
  return pages
    .filter((p) => isCustomPageSlug(p.slug))
    .sort((a, b) => a.title.localeCompare(b.title));
}

export type CustomPageTemplate = "projects" | "services" | "content" | "blog" | "team" | "blank";

export const CUSTOM_PAGE_TEMPLATES: { id: CustomPageTemplate; label: string; hint: string }[] = [
  { id: "projects", label: "Projects / portfolio", hint: "Banner, project showcase, closing banner" },
  { id: "services", label: "Services", hint: "Banner, services list, FAQs, closing banner" },
  { id: "content", label: "Text page", hint: "Banner, text & headings, closing banner" },
  { id: "blog", label: "Articles", hint: "Banner, latest articles, closing banner" },
  { id: "team", label: "Team", hint: "Banner, team members, testimonials" },
  { id: "blank", label: "Blank", hint: "Just a banner — add sections yourself" },
];

const TEMPLATE_BODY: Record<CustomPageTemplate, PageSectionType[]> = {
  projects: ["case_studies_highlight", "cta_banner"],
  services: ["flagship_systems", "faq_section", "cta_banner"],
  content: ["rich_text", "cta_banner"],
  blog: ["insights_preview", "cta_banner"],
  team: ["team_preview", "testimonials"],
  blank: [],
};

const BODY_DEFAULTS: Partial<Record<PageSectionType, { title: string; subtitle: string }>> = {
  case_studies_highlight: {
    title: "Selected projects",
    subtitle: "Real workflows we designed, built and handed over.",
  },
  flagship_systems: { title: "What we build", subtitle: "Systems engineered around real bottlenecks." },
  faq_section: { title: "Questions, answered", subtitle: "" },
  insights_preview: { title: "Latest articles", subtitle: "" },
  team_preview: { title: "The people behind the work", subtitle: "" },
  testimonials: { title: "What clients say", subtitle: "" },
  rich_text: { title: "Overview", subtitle: "" },
  cta_banner: {
    title: "Ready to start your project?",
    subtitle: "Book a free review and get a clear, written scope.",
  },
};

/** Starter sections for a new page. */
export function buildCustomPageSections(
  slug: string,
  title: string,
  template: CustomPageTemplate,
  description = ""
): PageSectionBlock[] {
  const hero: PageSectionBlock = {
    id: `sec_${slug}_hero`,
    type: "hero",
    title,
    subtitle: description,
    isVisible: true,
    order: 1,
    config: {},
  };
  const body = TEMPLATE_BODY[template].map((type, idx): PageSectionBlock => {
    const copy = BODY_DEFAULTS[type] ?? { title: type, subtitle: "" };
    return {
      id: `sec_${slug}_${type}`,
      type,
      title: copy.title,
      subtitle: copy.subtitle,
      isVisible: true,
      order: idx + 2,
      config:
        type === "rich_text"
          ? { markdown: `## ${title}\n\nWrite the content of this page here.` }
          : type === "faq_section"
            ? { displayMode: "faq" }
            : type === "cta_banner"
              ? { ctaLabel: "Get in touch", ctaHref: "/contact" }
              : {},
    };
  });
  return [hero, ...body];
}

/** A header/footer menu link for a page, appended after the existing ones. */
export function buildPageNavItem(slug: string, label: string, existing: NavItem[]): NavItem {
  const order = existing.reduce((max, item) => Math.max(max, item.order), 0) + 1;
  return {
    id: `nav_${slug}_${Date.now().toString(36)}`,
    label: label.slice(0, 40),
    href: customPagePath(slug),
    isVisible: true,
    order,
  };
}

function hasLinkTo(items: NavItem[], href: string): boolean {
  return items.some((item) => item.href === href || hasLinkTo(item.children ?? [], href));
}

/**
 * Phase 35: when a page is published from Admin → Pages, the header/footer links
 * that were added for it (saved in the settings DRAFT) go live with it.
 * Returns the updated live settings, or null when nothing had to change.
 */
export function promotePageLinksToLive(
  live: SiteSettings,
  draft: SiteSettings,
  href: string
): SiteSettings | null {
  const pick = (draftItems: NavItem[] = [], liveItems: NavItem[] = []) =>
    hasLinkTo(liveItems, href) ? [] : draftItems.filter((item) => item.href === href);
  const nav = pick(draft.navigation, live.navigation);
  const company = pick(draft.footerLinks?.company, live.footerLinks?.company);
  const services = pick(draft.footerLinks?.services, live.footerLinks?.services);
  if (nav.length === 0 && company.length === 0 && services.length === 0) return null;
  const footer = live.footerLinks;
  return {
    ...live,
    navigation: [...(live.navigation ?? []), ...nav],
    footerLinks: {
      ...footer,
      company: [...(footer?.company ?? []), ...company],
      services: [...(footer?.services ?? []), ...services],
    },
  };
}

/** Phase 44 (C5): where the live site already links to `href` (header menu / footer). */
export function pageLinkPlacement(settings: SiteSettings, href: string): { header: boolean; footer: boolean } {
  const footer = settings.footerLinks;
  return {
    header: hasLinkTo(settings.navigation ?? [], href),
    footer: hasLinkTo([...(footer?.company ?? []), ...(footer?.services ?? []), ...(footer?.legal ?? [])], href),
  };
}

/**
 * Phase 44 (C5): adds a header-menu and/or footer (Company column) link to a
 * page — only where it is still missing, so calling it twice changes nothing.
 */
export function addPageLinks(
  settings: SiteSettings,
  slug: string,
  label: string,
  want: { header: boolean; footer: boolean }
): SiteSettings {
  const href = customPagePath(slug);
  const has = pageLinkPlacement(settings, href);
  const navigation = settings.navigation ?? [];
  const footer = settings.footerLinks ?? { services: [], company: [], legal: [] };
  return {
    ...settings,
    navigation: want.header && !has.header ? [...navigation, buildPageNavItem(slug, label, navigation)] : navigation,
    footerLinks:
      want.footer && !has.footer
        ? { ...footer, company: [...(footer.company ?? []), buildPageNavItem(slug, label, footer.company ?? [])] }
        : footer,
  };
}

/** Removes every menu link (and dropdown child) that points at a page. */
export function removeNavLinksTo(items: NavItem[], href: string): NavItem[] {
  return items
    .filter((item) => item.href !== href)
    .map((item) =>
      item.children ? { ...item, children: removeNavLinksTo(item.children, href) } : item
    );
}

/** Removes every header-menu and footer link that points at `href`. */
export function stripLinksFromSettings(settings: SiteSettings, href: string): SiteSettings {
  const footer = settings.footerLinks;
  return {
    ...settings,
    navigation: removeNavLinksTo(settings.navigation ?? [], href),
    footerLinks: {
      ...footer,
      services: removeNavLinksTo(footer?.services ?? [], href),
      company: removeNavLinksTo(footer?.company ?? [], href),
      legal: removeNavLinksTo(footer?.legal ?? [], href),
    },
  };
}
