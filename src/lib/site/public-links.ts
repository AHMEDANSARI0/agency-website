import type { NavItem, ServiceItem, SiteSettings } from "@/types/content";
import { resolveServiceLinks, withPublishedServiceLinks } from "@/features/services/service-links";

/** True when the link points at the /team page. */
export function isTeamHref(href: string): boolean {
  return /^\/team(?:[/?#]|$)/.test(String(href || "").trim());
}

function hideTeamLinks<T extends { href: string; isVisible: boolean; children?: T[] }>(items: readonly T[] | undefined): T[] {
  if (!Array.isArray(items)) return [];
  return items.map((item) => ({
    ...item,
    ...(isTeamHref(item.href) ? { isVisible: false } : {}),
    ...(Array.isArray(item.children) ? { children: hideTeamLinks(item.children) } : {}),
  }));
}

/** Footer "Services" column built from the published services (max 6) + "All services". */
export function autoFooterServiceLinks(services: readonly ServiceItem[], limit = 6): NavItem[] {
  const links = resolveServiceLinks(services, [], limit);
  if (!links.length) return [];
  return [
    ...links.map((link, i) => ({ id: `ft-auto-${i + 1}`, label: link.label, href: link.href, isVisible: true, order: i + 1 })),
    { id: "ft-auto-all", label: "All services", href: "/services", isVisible: true, order: links.length + 1 },
  ];
}

/**
 * Phase 40 (A8/A9) — header and footer links as the public site renders them:
 * - links to unpublished services are hidden (Phase 39);
 * - links to /team are hidden while no team member is published (the page is 404 then);
 * - a footer Services column with no visible link lists the published services
 *   automatically, so the fat footer never shows an empty heading.
 */
export function withLivePublicLinks(
  settings: SiteSettings,
  services: readonly ServiceItem[],
  opts: { hasTeam: boolean }
): SiteSettings {
  const withServices = withPublishedServiceLinks(settings, services);
  const team = <T extends { href: string; isVisible: boolean; children?: T[] }>(list: T[] | undefined) =>
    opts.hasTeam ? (list ?? []) : hideTeamLinks(list);
  const footerServices = team(withServices.footerLinks?.services as NavItem[] | undefined);
  const services$ = footerServices.some((item) => item.isVisible) ? footerServices : autoFooterServiceLinks(services);
  return {
    ...withServices,
    navigation: team(withServices.navigation as NavItem[]),
    footerLinks: {
      ...withServices.footerLinks,
      services: services$,
      company: team(withServices.footerLinks?.company as NavItem[] | undefined),
      legal: team(withServices.footerLinks?.legal as NavItem[] | undefined),
    },
    ...(withServices.footerConfig
      ? {
          footerConfig: {
            ...withServices.footerConfig,
            ...(Array.isArray(withServices.footerConfig.solutionsLinks)
              ? { solutionsLinks: team(withServices.footerConfig.solutionsLinks as NavItem[]) }
              : {}),
            ...(Array.isArray(withServices.footerConfig.resourcesLinks)
              ? { resourcesLinks: team(withServices.footerConfig.resourcesLinks as NavItem[]) }
              : {}),
          },
        }
      : {}),
  };
}
