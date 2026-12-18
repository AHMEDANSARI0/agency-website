import type { ServiceItem } from "@/types/content";

export interface ServiceLink {
  label: string;
  href: string;
}

/**
 * Phase 39 — internal links to service pages are built ONLY from published
 * services, so a link can never point at a missing / unpublished slug.
 *
 * Preferred slugs come first (when published); the list is topped up with the
 * other published services in their admin order. Labels are the services' own
 * titles. With no published service the list is empty and callers hide it.
 */
export function resolveServiceLinks(
  services: readonly ServiceItem[],
  preferredSlugs: readonly string[] = [],
  limit = 2
): ServiceLink[] {
  const published = [...services]
    .filter((s) => s.status === "published" && s.slug.trim() && s.title.trim())
    .sort((a, b) => a.order - b.order);
  const bySlug = new Map(published.map((s) => [s.slug, s]));
  const picked: ServiceItem[] = [];
  for (const slug of preferredSlugs) {
    const hit = bySlug.get(slug);
    if (hit && !picked.includes(hit)) picked.push(hit);
  }
  for (const s of published) {
    if (picked.length >= limit) break;
    if (!picked.includes(s)) picked.push(s);
  }
  return picked.slice(0, limit).map((s) => ({ label: s.title, href: `/services/${s.slug}` }));
}

/** True when `/services/<slug>` is a published service page. */
export function isPublishedServiceHref(href: string, services: readonly ServiceItem[]): boolean {
  const m = /^\/services\/([^/?#]+)/.exec(href.trim());
  if (!m) return false;
  return services.some((s) => s.status === "published" && s.slug === decodeURIComponent(m[1]));
}

/** True when `href` is a `/services/<slug>` detail link (not the /services hub). */
export function isServiceDetailHref(href: string): boolean {
  return /^\/services\/[^/?#]+/.test(String(href || "").trim());
}

/**
 * Phase 39 — nav / footer items that point at an unpublished or missing
 * service page are hidden (isVisible:false, so admin lists keep their order
 * and an all-hidden list never falls back to defaults). Children too.
 */
export function hideUnpublishedServiceLinks<T extends { href: string; isVisible: boolean; children?: T[] }>(
  items: readonly T[] | undefined,
  services: readonly ServiceItem[]
): T[] {
  if (!Array.isArray(items)) return [];
  return items.map((item) => {
    const next = { ...item };
    if (isServiceDetailHref(item.href) && !isPublishedServiceHref(item.href, services)) next.isVisible = false;
    if (Array.isArray(item.children)) next.children = hideUnpublishedServiceLinks(item.children, services);
    return next;
  });
}

/** The site settings with every unpublished service link hidden (header, footer, solutions column). */
export function withPublishedServiceLinks<
  S extends {
    navigation: { href: string; isVisible: boolean; children?: unknown[] }[];
    footerLinks: Record<"services" | "company" | "legal", { href: string; isVisible: boolean }[]>;
    footerConfig?:
      | { solutionsLinks?: { href: string; isVisible: boolean }[]; resourcesLinks?: { href: string; isVisible: boolean }[] }
      | undefined;
  },
>(settings: S, services: readonly ServiceItem[]): S {
  const hide = <T extends { href: string; isVisible: boolean }>(list: T[] | undefined) =>
    hideUnpublishedServiceLinks(list as (T & { children?: T[] })[] | undefined, services) as T[];
  return {
    ...settings,
    navigation: hide(settings.navigation),
    footerLinks: {
      ...settings.footerLinks,
      services: hide(settings.footerLinks?.services),
      company: hide(settings.footerLinks?.company),
      legal: hide(settings.footerLinks?.legal),
    },
    ...(settings.footerConfig
      ? {
          footerConfig: {
            ...settings.footerConfig,
            ...(Array.isArray(settings.footerConfig.solutionsLinks)
              ? { solutionsLinks: hide(settings.footerConfig.solutionsLinks) }
              : {}),
            ...(Array.isArray(settings.footerConfig.resourcesLinks)
              ? { resourcesLinks: hide(settings.footerConfig.resourcesLinks) }
              : {}),
          },
        }
      : {}),
  };
}
