/**
 * Phase 34: old Admin URLs that only redirect to the Storefront hub.
 *
 * They used to be React pages that called redirect() — but every Admin page first runs the
 * protected layout (auth + database reads), so each click on an old link paid a full
 * server render before the browser was even told to go elsewhere. The middleware now
 * answers these with an instant redirect (after the session check); the page files stay
 * as a fallback and must keep producing the same destinations.
 */
const TAB_TYPE_PATTERN = /^[a-z_]{2,20}$/;

export function legacyAdminRedirectPath(
  pathname: string,
  searchParams: URLSearchParams
): string | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  switch (path) {
    case "/admin/pages":
      return "/admin/storefront?tab=pages";
    case "/admin/settings":
      return "/admin/storefront?tab=site";
    case "/admin/cms": {
      const tab = searchParams.get("tab");
      const type = tab && TAB_TYPE_PATTERN.test(tab) ? `&type=${tab}` : "";
      return `/admin/storefront?tab=content${type}`;
    }
    default:
      return null;
  }
}
