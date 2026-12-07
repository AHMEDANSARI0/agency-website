import React from "react";
import {
  ArrowDown,
  ArrowUp,
  CornerLeftUp,
  Eye,
  EyeOff,
  Plus,
  Trash2,
} from "lucide-react";
import type { NavItem } from "@/types/content";
import { SETTINGS_FIELD_CLASS as fieldClass } from "@/features/admin/site-settings/site-settings-config";
import {
  moveChildTo,
  moveItem,
  moveTopLevel,
  nestUnder,
  newMenuId,
  patchTopLevel,
  promoteChild,
  removeTopLevel,
  setChildren,
  usesFooterFallback,
} from "@/features/admin/site-settings/navigation-menu-operations";
import { SITE_LINKS_LIST_ID } from "@/features/admin/pages/SiteLinksDatalist";

interface NavigationLinkCardProps {
  navigation: NavItem[];
  index: number;
  footerColumnLabel: (href: string) => string;
  onNavigationChange: (next: NavItem[]) => void;
}

const smallBtn =
  "inline-flex items-center justify-center rounded-md border border-line bg-surface p-1.5 text-ink-muted hover:text-ink-heading disabled:opacity-30";
const smallField =
  "min-w-0 rounded border border-line bg-surface px-2 py-1.5 text-xs text-ink-heading";

/** One top-level header link: label, URL, side of logo, visibility, new tab and its dropdown. */
export function NavigationLinkCard({
  navigation,
  index,
  footerColumnLabel,
  onNavigationChange,
}: NavigationLinkCardProps) {
  const item = navigation[index];
  if (!item) return null;
  const subLinks = Array.isArray(item.children) ? item.children : [];
  const otherLinks = navigation.filter((entry) => entry.id !== item.id);
  const fallback = usesFooterFallback(item);
  const patch = (next: Partial<NavItem>) =>
    onNavigationChange(patchTopLevel(navigation, index, next));
  const patchChild = (childIndex: number, next: Partial<NavItem>) =>
    onNavigationChange(
      setChildren(
        navigation,
        index,
        subLinks.map((sub, idx) => (idx === childIndex ? { ...sub, ...next } : sub))
      )
    );

  return (
    <article
      className={`space-y-3 rounded-lg border p-3 ${
        item.isVisible ? "border-line" : "border-dashed border-line bg-surface-muted/40"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-ink-heading">
          {index + 1}. {item.label || "Untitled link"}
          {!item.isVisible && (
            <span className="ml-2 font-normal text-ink-muted">(hidden)</span>
          )}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={`Move ${item.label} up`}
            title="Move earlier"
            onClick={() => onNavigationChange(moveTopLevel(navigation, index, -1))}
            disabled={index === 0}
            className={smallBtn}
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label={`Move ${item.label} down`}
            title="Move later"
            onClick={() => onNavigationChange(moveTopLevel(navigation, index, 1))}
            disabled={index === navigation.length - 1}
            className={smallBtn}
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label={item.isVisible ? `Hide ${item.label}` : `Show ${item.label}`}
            title={item.isVisible ? "Hide from header" : "Show in header"}
            onClick={() => patch({ isVisible: !item.isVisible })}
            className={smallBtn}
          >
            {item.isVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </button>
          {navigation.length > 1 && (
            <button
              type="button"
              aria-label={`Remove ${item.label}`}
              title="Delete link"
              onClick={() => onNavigationChange(removeTopLevel(navigation, index))}
              className={`${smallBtn} hover:text-red-500`}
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
            onChange={(event) => patch({ label: event.target.value })}
            className={fieldClass}
          />
        </label>
        <label className="block text-xs font-medium text-ink-muted">
          Link (/page, https://…, mailto:…)
          <input
            value={item.href}
            onChange={(event) => patch({ href: event.target.value })}
            list={SITE_LINKS_LIST_ID}
            placeholder="/projects"
            className={`${fieldClass} font-mono`}
          />
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-medium text-ink-muted">
          Position next to the logo
          <select
            value={item.placement ?? "auto"}
            onChange={(event) =>
              patch({ placement: event.target.value as NavItem["placement"] })
            }
            className={fieldClass}
          >
            <option value="auto">Automatic (balance both sides)</option>
            <option value="left">Left of the logo</option>
            <option value="right">Right of the logo</option>
          </select>
        </label>
        {subLinks.length === 0 && otherLinks.length > 0 && (
          <label className="block text-xs font-medium text-ink-muted">
            Put this link inside a dropdown
            <select
              value=""
              onChange={(event) =>
                event.target.value &&
                onNavigationChange(nestUnder(navigation, index, event.target.value))
              }
              className={fieldClass}
            >
              <option value="">— Keep as a main menu link —</option>
              {otherLinks.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  Move into “{entry.label}” dropdown
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <label className="inline-flex items-center gap-2 text-xs text-ink-body">
        <input
          type="checkbox"
          checked={item.openInNewTab === true}
          onChange={(event) => patch({ openInNewTab: event.target.checked })}
        />
        Open in a new tab
      </label>

      <details
        className="rounded-md border border-line-subtle bg-surface-muted/30 p-2.5"
        open={subLinks.length > 0}
      >
        <summary className="cursor-pointer text-xs font-medium text-ink-heading">
          Dropdown links ({subLinks.length}
          {fallback ? ` · showing footer “${footerColumnLabel(item.href)}” column` : ""})
        </summary>
        <div className="mt-2.5 space-y-2">
          {(fallback || item.autoDropdown === false) && subLinks.length === 0 && (
            <label className="flex items-start gap-2 text-[11px] text-ink-muted">
              <input
                type="checkbox"
                checked={item.autoDropdown !== false}
                onChange={(event) => patch({ autoDropdown: event.target.checked })}
              />
              <span>
                Fill this dropdown automatically from the footer column (turn off for
                a plain link with no dropdown). Adding your own dropdown links below
                always replaces the automatic list.
              </span>
            </label>
          )}
          {subLinks.map((sub, sIdx) => (
            <div
              key={sub.id || sIdx}
              className="space-y-1.5 rounded border border-line-subtle bg-surface p-2"
            >
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                <input
                  aria-label={`Dropdown link ${sIdx + 1} label`}
                  value={sub.label}
                  onChange={(e) => patchChild(sIdx, { label: e.target.value })}
                  placeholder="Label"
                  className={smallField}
                />
                <input
                  aria-label={`Dropdown link ${sIdx + 1} URL`}
                  value={sub.href}
                  onChange={(e) => patchChild(sIdx, { href: e.target.value })}
                  list={SITE_LINKS_LIST_ID} placeholder="/path"
                  className={`${smallField} font-mono`}
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <label className="inline-flex items-center gap-1 px-1 text-[11px] text-ink-body">
                  <input
                    type="checkbox"
                    checked={sub.isVisible !== false}
                    onChange={(e) => patchChild(sIdx, { isVisible: e.target.checked })}
                  />
                  Show
                </label>
                <label className="inline-flex items-center gap-1 px-1 text-[11px] text-ink-body">
                  <input
                    type="checkbox"
                    checked={sub.openInNewTab === true}
                    onChange={(e) => patchChild(sIdx, { openInNewTab: e.target.checked })}
                  />
                  New tab
                </label>
                <button
                  type="button"
                  title="Move up"
                  aria-label={`Move ${sub.label} up`}
                  disabled={sIdx === 0}
                  onClick={() =>
                    onNavigationChange(setChildren(navigation, index, moveItem(subLinks, sIdx, -1)))
                  }
                  className={smallBtn}
                >
                  <ArrowUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title="Move down"
                  aria-label={`Move ${sub.label} down`}
                  disabled={sIdx === subLinks.length - 1}
                  onClick={() =>
                    onNavigationChange(setChildren(navigation, index, moveItem(subLinks, sIdx, 1)))
                  }
                  className={smallBtn}
                >
                  <ArrowDown className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title="Make it a main menu link"
                  aria-label={`Move ${sub.label} to the main menu`}
                  onClick={() => onNavigationChange(promoteChild(navigation, index, sIdx))}
                  className={smallBtn}
                >
                  <CornerLeftUp className="h-3 w-3" />
                </button>
                {otherLinks.length > 0 && (
                  <select
                    aria-label={`Move ${sub.label} to another dropdown`}
                    value=""
                    onChange={(e) =>
                      e.target.value &&
                      onNavigationChange(moveChildTo(navigation, index, sIdx, e.target.value))
                    }
                    className="rounded border border-line bg-surface px-1.5 py-1 text-[11px] text-ink-heading"
                  >
                    <option value="">Move to dropdown…</option>
                    {otherLinks.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.label}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  title="Delete dropdown link"
                  aria-label={`Delete ${sub.label}`}
                  onClick={() =>
                    onNavigationChange(
                      setChildren(navigation, index, subLinks.filter((_, i) => i !== sIdx))
                    )
                  }
                  className={`${smallBtn} hover:text-red-500`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onNavigationChange(
                setChildren(navigation, index, [
                  ...subLinks,
                  {
                    id: newMenuId("sub"),
                    label: "New dropdown link",
                    href: "/",
                    isVisible: true,
                    order: subLinks.length + 1,
                  },
                ])
              )
            }
            className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink-heading hover:bg-surface-muted"
          >
            <Plus className="h-3 w-3" />
            Add dropdown link
          </button>
        </div>
      </details>
    </article>
  );
}
