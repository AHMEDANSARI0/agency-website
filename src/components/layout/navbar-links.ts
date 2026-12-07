import type { NavItem } from "@/types/content";

/**
 * Pure helpers for the public header menu. Everything the owner sets in
 * Admin → Menus, Footer & 404 → "Menu & dropdowns" is honoured here: order,
 * visibility, which side of the logo a link sits on, dropdown sub-links and
 * "open in new tab". No hidden filters.
 */

const cleanPath = (href: string) => href.trim().split(/[?#]/)[0]?.replace(/\/$/, "") || "/";

/** Visible top-level links in admin order (a "/" link is skipped when the Home pill already shows). */
export function selectVisibleHeaderLinks(
  navigation: NavItem[] | undefined,
  options: { homePillShown: boolean }
): NavItem[] {
  return (Array.isArray(navigation) ? navigation : [])
    .filter((item) => item && item.isVisible && item.href.trim().length > 0)
    .filter((item) => !(options.homePillShown && cleanPath(item.href) === "/"))
    .sort((a, b) => a.order - b.order);
}

/**
 * Splits links into the left and right wings around the centered logo.
 * "left"/"right" links are pinned; "auto" links fill the left wing first
 * until both sides are balanced. Admin order is kept inside each wing.
 */
export function splitHeaderWings(items: NavItem[]): { left: NavItem[]; right: NavItem[] } {
  const pinnedLeft = items.filter((item) => item.placement === "left").length;
  const autoItems = items.filter(
    (item) => item.placement !== "left" && item.placement !== "right"
  );
  const leftTarget = Math.ceil(items.length / 2);
  const autoForLeft = new Set(
    autoItems.slice(0, Math.max(0, leftTarget - pinnedLeft)).map((item) => item.id)
  );
  const left: NavItem[] = [];
  const right: NavItem[] = [];
  for (const item of items) {
    if (item.placement === "left" || autoForLeft.has(item.id)) left.push(item);
    else right.push(item);
  }
  return { left, right };
}

/** Dropdown entries: custom sub-links first; /services and /about may borrow a footer column. */
export function resolveDropdownChildren(
  item: NavItem,
  footer: { services: NavItem[]; company: NavItem[] }
): NavItem[] {
  const usable = (entries: NavItem[]) =>
    [...entries]
      .filter((entry) => entry.isVisible && entry.href.trim() && entry.href !== item.href)
      .sort((a, b) => a.order - b.order);
  if (Array.isArray(item.children) && item.children.length > 0) {
    return usable(item.children);
  }
  if (item.autoDropdown === false) return [];
  const base = cleanPath(item.href);
  if (base === "/services") return usable(footer.services ?? []);
  if (base === "/about") return usable(footer.company ?? []);
  return [];
}

/** Anchor attributes for "open in new tab" links. */
export function linkTargetProps(item: Pick<NavItem, "openInNewTab">) {
  return item.openInNewTab
    ? ({ target: "_blank", rel: "noopener noreferrer" } as const)
    : {};
}
