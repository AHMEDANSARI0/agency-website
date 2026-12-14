/**
 * Old Admin URLs that only redirect.
 *
 * Phase 34: they used to be React pages that called redirect() — but every Admin page first
 * runs the protected layout (auth + database reads), so each click on an old link paid a full
 * server render before the browser was told to go elsewhere. The middleware answers these
 * with an instant redirect (after the session check); the page files stay as a fallback and
 * must produce the same destinations.
 *
 * Phase 35: Pages, Site settings, Brand and every content library are real Admin sidebar
 * pages again (the theme editor is theme-only), so only the old hub URLs redirect.
 */
import { adminContentHrefForLegacyTab } from "@/lib/admin/content-routes";

const STOREFRONT_TABS: Record<string, string> = {
  pages: "/admin/pages",
  site: "/admin/settings",
  brand: "/admin/brand",
  theme: "/admin/editor?area=theme",
};

export function legacyAdminRedirectPath(
  pathname: string,
  searchParams: URLSearchParams
): string | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  switch (path) {
    case "/admin/cms":
      return adminContentHrefForLegacyTab(searchParams.get("tab") ?? searchParams.get("type"));
    case "/admin/theme":
      return "/admin/editor?area=theme";
    case "/admin/storefront": {
      const tab = searchParams.get("tab") ?? "";
      if (tab === "content") return adminContentHrefForLegacyTab(searchParams.get("type"));
      return STOREFRONT_TABS[tab] ?? "/admin/editor";
    }
    default:
      return null;
  }
}
