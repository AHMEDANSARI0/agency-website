import React from "react";
import {
  ArrowDown,
  ArrowUp,
  Plus,
  Trash2,
} from "lucide-react";
import type { NavItem, SiteSettings } from "@/types/content";
import { SETTINGS_FIELD_CLASS as fieldClass } from "@/features/admin/site-settings/site-settings-config";

interface NavigationMenuEditorProps {
  settings: SiteSettings;
  setSettings: (next: SiteSettings) => void;
}

/** "Menu & dropdowns": header menu items, ordering, visibility and dropdown sub-links. */
export function NavigationMenuEditor({
  settings,
  setSettings,
}: NavigationMenuEditorProps) {
  function moveNav(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= settings.navigation.length) return;
    const copy = [...settings.navigation];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setSettings({
      ...settings,
      navigation: copy.map((n, i) => ({ ...n, order: i + 1 })),
    });
  }

  function addNavItem() {
    const next: NavItem = {
      id: `nav_${Date.now().toString(36)}`,
      label: "Resources",
      href: "/blog",
      isVisible: true,
      order: settings.navigation.length + 1,
      children: [],
    };
    setSettings({ ...settings, navigation: [...settings.navigation, next] });
  }

  function updateSubNav(navIndex: number, nextChildren: NavItem[]) {
    const navigation = [...settings.navigation];
    const current = navigation[navIndex];
    if (!current) return;
    navigation[navIndex] = {
      ...current,
      children: nextChildren.map((c, idx) => ({ ...c, order: idx + 1 })),
    };
    setSettings({ ...settings, navigation });
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-ink-heading">
            Header menu &amp; dropdown sub-links
          </h3>
          <p className="mt-1 text-xs text-ink-muted">
            Top-level links split evenly left &amp; right around
            the center Montolab logo. Expand any link to add
            custom dropdown sub-links.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setSettings({
                ...settings,
                primaryCtaLabel: "Get in touch",
                primaryCtaHref: "/contact?intent=call",
                navigation: [
                  {
                    id: "nav-about",
                    label: "Pages",
                    href: "/about",
                    isVisible: true,
                    order: 1,
                  },
                  {
                    id: "nav-services",
                    label: "Services",
                    href: "/services",
                    isVisible: true,
                    order: 2,
                  },
                  {
                    id: "nav-solutions",
                    label: "Solutions",
                    href: "/solutions",
                    isVisible: true,
                    order: 3,
                  },
                  {
                    id: "nav-blog",
                    label: "Blog",
                    href: "/blog",
                    isVisible: true,
                    order: 4,
                  },
                  {
                    id: "nav-contact",
                    label: "Contacts",
                    href: "/contact",
                    isVisible: true,
                    order: 5,
                  },
                  {
                    id: "nav-cases",
                    label: "Case Studies",
                    href: "/case-studies",
                    isVisible: false,
                    order: 6,
                  },
                  {
                    id: "nav-pricing",
                    label: "Pricing",
                    href: "/pricing",
                    isVisible: false,
                    order: 7,
                  },
                  {
                    id: "nav-demos",
                    label: "Live Demos",
                    href: "/demos",
                    isVisible: false,
                    order: 8,
                  },
                ],
              })
            }
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/15"
          >
            Load Montolab Reference Menu
          </button>
          <button
            type="button"
            onClick={addNavItem}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-medium text-ink-heading hover:bg-surface-muted"
          >
            <Plus className="h-3.5 w-3.5" />
            Add link
          </button>
        </div>
      </div>

      {settings.navigation.map((item, index) => {
        const subLinks = Array.isArray(item.children)
          ? item.children
          : [];
        const usesAutoFallback =
          subLinks.length === 0 &&
          (item.href === "/services" || item.href === "/about");

        return (
          <article
            key={item.id}
            className="space-y-3 rounded-lg border border-line p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink-muted">
                Link {index + 1}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={`Move ${item.label} up`}
                  onClick={() => moveNav(index, -1)}
                  disabled={index === 0}
                  className="rounded-md border border-line p-1.5 text-ink-muted disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${item.label} down`}
                  onClick={() => moveNav(index, 1)}
                  disabled={
                    index === settings.navigation.length - 1
                  }
                  className="rounded-md border border-line p-1.5 text-ink-muted disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                {settings.navigation.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove ${item.label}`}
                    onClick={() =>
                      setSettings({
                        ...settings,
                        navigation: settings.navigation.filter(
                          (link) => link.id !== item.id
                        ),
                      })
                    }
                    className="rounded-md border border-line p-1.5 text-ink-muted hover:text-ink-heading"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-ink-muted">
                Label
                <input
                  value={item.label}
                  onChange={(event) => {
                    const navigation = [...settings.navigation];
                    navigation[index] = {
                      ...item,
                      label: event.target.value,
                    };
                    setSettings({ ...settings, navigation });
                  }}
                  className={fieldClass}
                />
              </label>
              <label className="block text-xs font-medium text-ink-muted">
                Link
                <input
                  value={item.href}
                  onChange={(event) => {
                    const navigation = [...settings.navigation];
                    navigation[index] = {
                      ...item,
                      href: event.target.value,
                    };
                    setSettings({ ...settings, navigation });
                  }}
                  className={fieldClass}
                />
              </label>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-ink-body">
              <input
                type="checkbox"
                checked={item.isVisible}
                onChange={(event) => {
                  const navigation = [...settings.navigation];
                  navigation[index] = {
                    ...item,
                    isVisible: event.target.checked,
                  };
                  setSettings({ ...settings, navigation });
                }}
              />
              Show in header
            </label>

            <details className="rounded-md border border-line-subtle bg-surface-muted/30 p-2.5">
              <summary className="cursor-pointer text-xs font-medium text-ink-heading">
                Dropdown sub-links ({subLinks.length} custom
                {usesAutoFallback
                  ? " · currently synced with Footer column"
                  : ""}
                )
              </summary>
              <div className="mt-2.5 space-y-2">
                {usesAutoFallback && (
                  <p className="text-[11px] text-ink-muted">
                    When custom sub-links are empty,{" "}
                    <code>{item.href}</code> automatically shows
                    links from your Footer{" "}
                    {item.href === "/services"
                      ? "Services"
                      : "Company"}{" "}
                    column. Add custom sub-links below to override
                    it.
                  </p>
                )}
                {subLinks.map((sub, sIdx) => (
                  <div
                    key={sub.id || sIdx}
                    className="grid grid-cols-1 gap-1.5 sm:grid-cols-[1fr_1fr_auto_auto]"
                  >
                    <input
                      value={sub.label}
                      onChange={(e) => {
                        const next = [...subLinks];
                        next[sIdx] = {
                          ...sub,
                          label: e.target.value,
                        };
                        updateSubNav(index, next);
                      }}
                      placeholder="Sub-link label"
                      className="rounded border border-line bg-surface px-2 py-1.5 text-xs text-ink-heading"
                    />
                    <input
                      value={sub.href}
                      onChange={(e) => {
                        const next = [...subLinks];
                        next[sIdx] = {
                          ...sub,
                          href: e.target.value,
                        };
                        updateSubNav(index, next);
                      }}
                      placeholder="/path"
                      className="rounded border border-line bg-surface px-2 py-1.5 font-mono text-xs text-ink-heading"
                    />
                    <label className="inline-flex items-center gap-1 px-1.5 text-[11px] text-ink-body">
                      <input
                        type="checkbox"
                        checked={sub.isVisible !== false}
                        onChange={(e) => {
                          const next = [...subLinks];
                          next[sIdx] = {
                            ...sub,
                            isVisible: e.target.checked,
                          };
                          updateSubNav(index, next);
                        }}
                      />
                      Show
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        updateSubNav(
                          index,
                          subLinks.filter((_, i) => i !== sIdx)
                        )
                      }
                      className="inline-flex items-center justify-center rounded border border-line bg-surface p-1.5 text-ink-muted hover:text-red-500"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    updateSubNav(index, [
                      ...subLinks,
                      {
                        id: `sub_${Date.now().toString(36)}`,
                        label: "Sub-page",
                        href: "/services",
                        isVisible: true,
                        order: subLinks.length + 1,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink-heading hover:bg-surface-muted"
                >
                  <Plus className="h-3 w-3" />
                  Add dropdown sub-link
                </button>
              </div>
            </details>
          </article>
        );
      })}
    </section>
  );
}
