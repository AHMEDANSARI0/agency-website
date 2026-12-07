import type { NavItem } from "@/types/content";

/**
 * Pure, immutable operations behind the "Menu & dropdowns" editor. Every
 * function returns a new navigation array with `order` renumbered, so the
 * public header renders exactly what the owner arranged.
 */

const renumber = (items: NavItem[]): NavItem[] =>
  items.map((item, idx) => ({ ...item, order: idx + 1 }));

export function newMenuId(prefix: "nav" | "sub" | "ft"): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function moveItem<T>(items: T[], index: number, dir: -1 | 1): T[] {
  const target = index + dir;
  if (target < 0 || target >= items.length) return items;
  const copy = [...items];
  const [moved] = copy.splice(index, 1);
  copy.splice(target, 0, moved);
  return copy;
}

export function moveTopLevel(nav: NavItem[], index: number, dir: -1 | 1): NavItem[] {
  return renumber(moveItem(nav, index, dir));
}

export function patchTopLevel(nav: NavItem[], index: number, patch: Partial<NavItem>): NavItem[] {
  return nav.map((item, idx) => (idx === index ? { ...item, ...patch } : item));
}

export function removeTopLevel(nav: NavItem[], index: number): NavItem[] {
  return renumber(nav.filter((_, idx) => idx !== index));
}

export function addTopLevel(nav: NavItem[]): NavItem[] {
  return renumber([
    ...nav,
    {
      id: newMenuId("nav"),
      label: "New link",
      href: "/",
      isVisible: true,
      order: nav.length + 1,
      placement: "auto",
      children: [],
    },
  ]);
}

export function setChildren(nav: NavItem[], parentIndex: number, children: NavItem[]): NavItem[] {
  return nav.map((item, idx) =>
    idx === parentIndex ? { ...item, children: renumber(children) } : item
  );
}

/** Turns a top-level link (without its own dropdown) into a dropdown entry of another link. */
export function nestUnder(nav: NavItem[], index: number, parentId: string): NavItem[] {
  const item = nav[index];
  const parentIndex = nav.findIndex((entry) => entry.id === parentId);
  if (!item || parentIndex < 0 || parentIndex === index) return nav;
  if (Array.isArray(item.children) && item.children.length > 0) return nav;
  const child: NavItem = {
    id: item.id,
    label: item.label,
    href: item.href,
    isVisible: item.isVisible,
    order: 0,
    ...(item.openInNewTab ? { openInNewTab: true } : {}),
  };
  const parent = nav[parentIndex];
  const withChild = nav.map((entry, idx) =>
    idx === parentIndex
      ? { ...parent, children: renumber([...(parent.children ?? []), child]) }
      : entry
  );
  return renumber(withChild.filter((entry) => entry.id !== item.id));
}

/** Moves a dropdown entry back to the top level, directly after its parent. */
export function promoteChild(nav: NavItem[], parentIndex: number, childIndex: number): NavItem[] {
  const parent = nav[parentIndex];
  const child = parent?.children?.[childIndex];
  if (!parent || !child) return nav;
  const nextParent = {
    ...parent,
    children: renumber((parent.children ?? []).filter((_, idx) => idx !== childIndex)),
  };
  const promoted: NavItem = { ...child, placement: "auto", children: [] };
  const copy = [...nav];
  copy.splice(parentIndex, 1, nextParent, promoted);
  return renumber(copy);
}

/** Moves a dropdown entry into another link's dropdown. */
export function moveChildTo(
  nav: NavItem[],
  parentIndex: number,
  childIndex: number,
  targetParentId: string
): NavItem[] {
  const parent = nav[parentIndex];
  const child = parent?.children?.[childIndex];
  const targetIndex = nav.findIndex((entry) => entry.id === targetParentId);
  if (!parent || !child || targetIndex < 0 || targetIndex === parentIndex) return nav;
  return nav.map((entry, idx) => {
    if (idx === parentIndex) {
      return {
        ...entry,
        children: renumber((entry.children ?? []).filter((_, cIdx) => cIdx !== childIndex)),
      };
    }
    if (idx === targetIndex) {
      return { ...entry, children: renumber([...(entry.children ?? []), child]) };
    }
    return entry;
  });
}

/** True when /services or /about will borrow a footer column as its dropdown. */
export function usesFooterFallback(item: NavItem): boolean {
  const base = item.href.trim().split(/[?#]/)[0]?.replace(/\/$/, "");
  return (
    (item.children?.length ?? 0) === 0 &&
    item.autoDropdown !== false &&
    (base === "/services" || base === "/about")
  );
}
