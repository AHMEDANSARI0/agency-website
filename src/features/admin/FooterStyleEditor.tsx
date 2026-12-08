"use client";

import React from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { FooterConfig, NavItem, SiteSettings } from "@/types/content";
import { resolveFooterConfig } from "@/features/admin/footer-style-defaults";
import { SITE_LINKS_LIST_ID } from "@/features/admin/pages/SiteLinksDatalist";
import { FooterExtrasEditor } from "@/features/admin/FooterExtrasEditor";

interface FooterStyleEditorProps {
  settings: SiteSettings;
  onChange: (nextSettings: SiteSettings) => void;
}

export function FooterStyleEditor({
  settings,
  onChange,
}: FooterStyleEditorProps) {
  const cfg = resolveFooterConfig(settings);

  const patchCfg = (patch: Partial<FooterConfig>) => {
    onChange({
      ...settings,
      footerConfig: {
        ...cfg,
        ...patch,
      },
    });
  };

  const updateStandardCol = (
    col: "services" | "company" | "legal",
    nextLinks: NavItem[]
  ) => {
    onChange({
      ...settings,
      footerLinks: {
        ...settings.footerLinks,
        [col]: nextLinks,
      },
    });
  };

  type ColumnKey = "services" | "solutions" | "company" | "legal";
  const COLUMN_VISIBILITY: Record<ColumnKey, keyof FooterConfig> = {
    services: "showServicesColumn",
    solutions: "showSolutionsColumn",
    company: "showCompanyColumn",
    legal: "showLegalColumn",
  };
  const columnLinks = (key: ColumnKey): NavItem[] =>
    key === "solutions" ? cfg.solutionsLinks : settings.footerLinks[key];
  const columnTitle = (key: ColumnKey): string =>
    ({
      services: cfg.servicesHeading,
      solutions: cfg.solutionsHeading,
      company: cfg.companyHeading,
      legal: cfg.legalHeading,
    })[key];

  /** Writes several columns in one update (needed when a link moves between columns). */
  const writeColumns = (patch: Partial<Record<ColumnKey, NavItem[]>>) => {
    const renumber = (links: NavItem[]) =>
      links.map((item, idx) => ({ ...item, order: idx + 1 }));
    onChange({
      ...settings,
      footerLinks: {
        services: patch.services ? renumber(patch.services) : settings.footerLinks.services,
        company: patch.company ? renumber(patch.company) : settings.footerLinks.company,
        legal: patch.legal ? renumber(patch.legal) : settings.footerLinks.legal,
      },
      footerConfig: {
        ...cfg,
        ...(patch.solutions ? { solutionsLinks: renumber(patch.solutions) } : {}),
      },
    });
  };

  const moveLinkToColumn = (from: ColumnKey, index: number, to: ColumnKey) => {
    const source = columnLinks(from);
    const link = source[index];
    if (!link || from === to) return;
    writeColumns({
      [from]: source.filter((_, i) => i !== index),
      [to]: [...columnLinks(to), { ...link, children: undefined }],
    });
  };

  const moveLink = (
    links: NavItem[],
    index: number,
    dir: -1 | 1,
    onLinksChange: (next: NavItem[]) => void
  ) => {
    const target = index + dir;
    if (target < 0 || target >= links.length) return;
    const copy = [...links];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onLinksChange(copy.map((item, idx) => ({ ...item, order: idx + 1 })));
  };

  const renderLinkColumn = (
    key: "services" | "solutions" | "company" | "legal",
    title: string,
    links: NavItem[],
    onLinksChange: (next: NavItem[]) => void
  ) => (
    <details
      key={key}
      className="rounded-lg border border-line p-3"
      open={key === "services"}
    >
      <summary className="cursor-pointer text-sm font-medium text-ink-heading">
        {title}{" "}
        <span className="text-xs text-ink-muted">
          · {links.length} links
          {cfg[COLUMN_VISIBILITY[key]] === false ? " · hidden" : ""}
        </span>
      </summary>
      <div className="mt-3 space-y-2.5">
        <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-heading">
          <input
            type="checkbox"
            checked={cfg[COLUMN_VISIBILITY[key]] !== false}
            onChange={(e) => patchCfg({ [COLUMN_VISIBILITY[key]]: e.target.checked })}
          />
          Show this column in the footer
        </label>
        {links.map((link, index) => (
          <div
            key={link.id || index}
            className="space-y-2 rounded-md border border-line-subtle bg-surface-muted/30 p-2.5"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                aria-label={`${key} link ${index + 1} label`}
                value={link.label}
                onChange={(event) => {
                  const next = [...links];
                  next[index] = { ...link, label: event.target.value };
                  onLinksChange(next);
                }}
                placeholder="Link label"
                className="min-w-0 rounded-md border border-line bg-surface px-2.5 py-2 text-xs text-ink-heading"
              />
              <input
                aria-label={`${key} link ${index + 1} URL`}
                value={link.href}
                onChange={(event) => {
                  const next = [...links];
                  next[index] = { ...link, href: event.target.value };
                  onLinksChange(next);
                }}
                list={SITE_LINKS_LIST_ID} placeholder="/path"
                className="min-w-0 rounded-md border border-line bg-surface px-2.5 py-2 font-mono text-xs text-ink-heading"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs text-ink-body">
                <input
                  type="checkbox"
                  checked={link.isVisible !== false}
                  onChange={(e) => {
                    const next = [...links];
                    next[index] = { ...link, isVisible: e.target.checked };
                    onLinksChange(next);
                  }}
                />
                Visible in footer
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs text-ink-body">
                <input
                  type="checkbox"
                  checked={link.openInNewTab === true}
                  onChange={(e) => {
                    const next = [...links];
                    next[index] = { ...link, openInNewTab: e.target.checked };
                    onLinksChange(next);
                  }}
                />
                New tab
              </label>
              <select
                aria-label={`Move ${link.label} to another column`}
                value=""
                onChange={(e) =>
                  e.target.value &&
                  moveLinkToColumn(key, index, e.target.value as ColumnKey)
                }
                className="rounded-md border border-line bg-surface px-1.5 py-1 text-[11px] text-ink-heading"
              >
                <option value="">Move to column…</option>
                {(["services", "solutions", "company", "legal"] as const)
                  .filter((col) => col !== key)
                  .map((col) => (
                    <option key={col} value={col}>
                      {columnTitle(col)}
                    </option>
                  ))}
              </select>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => moveLink(links, index, -1, onLinksChange)}
                  title="Move up"
                  className="inline-flex items-center justify-center rounded-md border border-line bg-surface p-1.5 text-ink-muted hover:text-ink-heading disabled:opacity-30"
                >
                  <ArrowUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={index === links.length - 1}
                  onClick={() => moveLink(links, index, 1, onLinksChange)}
                  title="Move down"
                  className="inline-flex items-center justify-center rounded-md border border-line bg-surface p-1.5 text-ink-muted hover:text-ink-heading disabled:opacity-30"
                >
                  <ArrowDown className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onLinksChange(links.filter((_, i) => i !== index))
                  }
                  title="Remove link"
                  className="inline-flex items-center justify-center rounded-md border border-line bg-surface p-1.5 text-ink-muted hover:text-red-500"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            onLinksChange([
              ...links,
              {
                id: `ft_${key}_${Date.now()}`,
                label: "New Link",
                href: "/contact",
                order: links.length + 1,
                isVisible: true,
              },
            ])
          }
          className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-heading hover:border-primary/40"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Link
        </button>
      </div>
    </details>
  );

  return (
    <div className="space-y-5">
      {/* 1. Subscribe Box & Top Statement Controls */}
      <div className="space-y-3 rounded-lg border border-line bg-surface-muted/30 p-3.5">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
          1. Top Subscribe Card &amp; Wave Headline
        </p>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-2 text-xs text-ink-heading">
            <input
              type="checkbox"
              checked={cfg.showSubscribeBox !== false}
              onChange={(e) => patchCfg({ showSubscribeBox: e.target.checked })}
            />
            Show White Subscribe Box
          </label>
          <label className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-2 text-xs text-ink-heading">
            <input
              type="checkbox"
              checked={cfg.showTopCtaButtons !== false}
              onChange={(e) =>
                patchCfg({ showTopCtaButtons: e.target.checked })
              }
            />
            Show Top CTA Buttons
          </label>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-ink-muted">
            Footer Wave Headline (use Enter for line break)
          </label>
          <textarea
            rows={2}
            value={
              cfg.subscribeHeading ??
              "Subscribe for latest\nupdates & insights"
            }
            onChange={(e) => patchCfg({ subscribeHeading: e.target.value })}
            className="w-full rounded-md border border-line bg-surface px-2.5 py-2 text-xs text-ink-heading"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-ink-muted">
            Top Subtitle Override (Leave blank to use Positioning + Tagline)
          </label>
          <input
            type="text"
            value={cfg.subscribeSubtitle ?? ""}
            onChange={(e) => patchCfg({ subscribeSubtitle: e.target.value })}
            placeholder={`${settings.positioning} — ${settings.tagline}`}
            className="w-full rounded-md border border-line bg-surface px-2.5 py-2 text-xs text-ink-heading"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-muted">
              Email Input Placeholder
            </label>
            <input
              type="text"
              value={cfg.subscribePlaceholder ?? "Email"}
              onChange={(e) =>
                patchCfg({ subscribePlaceholder: e.target.value })
              }
              className="w-full rounded-md border border-line bg-surface px-2.5 py-2 text-xs text-ink-heading"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-muted">
              Subscribe Button Label
            </label>
            <input
              type="text"
              value={cfg.subscribeButtonLabel ?? "Subscribe"}
              onChange={(e) =>
                patchCfg({ subscribeButtonLabel: e.target.value })
              }
              className="w-full rounded-md border border-line bg-surface px-2.5 py-2 text-xs text-ink-heading"
            />
          </div>
        </div>
      </div>

      {/* 2. Column Headings, Badges & Bottom Cutout Legal Bar */}
      <div className="space-y-3 rounded-lg border border-line bg-surface-muted/30 p-3.5">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
          2. Column Headings, Badges &amp; Bottom Legal Cutout Bar
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-muted">
              Trust Badge Text
            </label>
            <input
              type="text"
              value={cfg.trustBadgeText}
              onChange={(e) => patchCfg({ trustBadgeText: e.target.value })}
              className="w-full rounded-md border border-line bg-surface px-2.5 py-2 text-xs text-ink-heading"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-muted">
              Direct Contact Heading
            </label>
            <input
              type="text"
              value={cfg.contactHeading}
              onChange={(e) => patchCfg({ contactHeading: e.target.value })}
              className="w-full rounded-md border border-line bg-surface px-2.5 py-2 text-xs text-ink-heading"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-muted">
              Founder Label Prefix
            </label>
            <input
              type="text"
              value={cfg.founderPrefix}
              onChange={(e) => patchCfg({ founderPrefix: e.target.value })}
              className="w-full rounded-md border border-line bg-surface px-2.5 py-2 text-xs text-ink-heading"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-muted">
              RSS Feed Link Label
            </label>
            <input
              type="text"
              value={cfg.rssLabel}
              onChange={(e) => patchCfg({ rssLabel: e.target.value })}
              className="w-full rounded-md border border-line bg-surface px-2.5 py-2 text-xs text-ink-heading"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-ink-muted">
              Col 1 Heading
            </label>
            <input
              type="text"
              value={cfg.servicesHeading}
              onChange={(e) => patchCfg({ servicesHeading: e.target.value })}
              className="w-full rounded-md border border-line bg-surface px-2 py-1.5 text-xs text-ink-heading"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-ink-muted">
              Col 2 Heading
            </label>
            <input
              type="text"
              value={cfg.solutionsHeading}
              onChange={(e) => patchCfg({ solutionsHeading: e.target.value })}
              className="w-full rounded-md border border-line bg-surface px-2 py-1.5 text-xs text-ink-heading"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-ink-muted">
              Col 3 Heading
            </label>
            <input
              type="text"
              value={cfg.companyHeading}
              onChange={(e) => patchCfg({ companyHeading: e.target.value })}
              className="w-full rounded-md border border-line bg-surface px-2 py-1.5 text-xs text-ink-heading"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-ink-muted">
              Col 4 Heading
            </label>
            <input
              type="text"
              value={cfg.legalHeading}
              onChange={(e) => patchCfg({ legalHeading: e.target.value })}
              className="w-full rounded-md border border-line bg-surface px-2 py-1.5 text-xs text-ink-heading"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-ink-muted">
            Copyright Line Override (Leave blank for automatic ©{" "}
            {settings.companyName} {new Date().getFullYear()})
          </label>
          <input
            type="text"
            value={cfg.copyrightOverride}
            onChange={(e) => patchCfg({ copyrightOverride: e.target.value })}
            placeholder={`© ${settings.companyName} ${new Date().getFullYear()}. All rights reserved.`}
            className="w-full rounded-md border border-line bg-surface px-2.5 py-2 text-xs text-ink-heading"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-ink-muted">
            Bottom Disclosure / Legal Note
          </label>
          <input
            type="text"
            value={cfg.bottomNote}
            onChange={(e) => patchCfg({ bottomNote: e.target.value })}
            className="w-full rounded-md border border-line bg-surface px-2.5 py-2 text-xs text-ink-heading"
          />
        </div>

        <div className="flex flex-wrap gap-4 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-ink-body">
            <input
              type="checkbox"
              checked={cfg.showCookieLink}
              onChange={(e) => patchCfg({ showCookieLink: e.target.checked })}
            />
            Show Cookie Preferences Button
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-ink-body">
            <input
              type="checkbox"
              checked={cfg.showRssLink}
              onChange={(e) => patchCfg({ showRssLink: e.target.checked })}
            />
            Show Insights RSS Link
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-ink-body">
            <input
              type="checkbox"
              checked={cfg.showContactColumn !== false}
              onChange={(e) => patchCfg({ showContactColumn: e.target.checked })}
            />
            Show Logo &amp; Contact Column
          </label>
        </div>
      </div>

      <FooterExtrasEditor cfg={cfg} settings={settings} patchCfg={patchCfg} />

      {/* 4. All 4 Editable Link Columns */}
      <div className="space-y-3">
        {renderLinkColumn(
          "services",
          `Column 1 · ${cfg.servicesHeading}`,
          settings.footerLinks.services,
          (next) => updateStandardCol("services", next)
        )}
        {renderLinkColumn(
          "solutions",
          `Column 2 · ${cfg.solutionsHeading}`,
          cfg.solutionsLinks,
          (next) => patchCfg({ solutionsLinks: next })
        )}
        {renderLinkColumn(
          "company",
          `Column 3 · ${cfg.companyHeading}`,
          settings.footerLinks.company,
          (next) => updateStandardCol("company", next)
        )}
        {renderLinkColumn(
          "legal",
          `Column 4 · ${cfg.legalHeading}`,
          settings.footerLinks.legal,
          (next) => updateStandardCol("legal", next)
        )}
      </div>
    </div>
  );
}
