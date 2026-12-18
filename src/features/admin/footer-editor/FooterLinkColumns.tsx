"use client";

import React from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import type { FooterConfig, NavItem, SiteSettings } from "@/types/content";
import { DEFAULT_FOOTER_CONFIG } from "@/features/admin/footer-style-defaults";
import { SITE_LINKS_LIST_ID } from "@/features/admin/pages/SiteLinksDatalist";
import { FE_INPUT, FE_SMALL_BUTTON, SwitchRow, TextField } from "./footer-editor-ui";

export type ColumnKey = "services" | "solutions" | "company" | "legal" | "resources";

const COLUMNS: Array<{
  key: ColumnKey;
  number: number;
  visibility: keyof FooterConfig;
  heading: "servicesHeading" | "solutionsHeading" | "companyHeading" | "legalHeading" | "resourcesHeading";
}> = [
  { key: "services", number: 1, visibility: "showServicesColumn", heading: "servicesHeading" },
  { key: "solutions", number: 2, visibility: "showSolutionsColumn", heading: "solutionsHeading" },
  { key: "company", number: 3, visibility: "showCompanyColumn", heading: "companyHeading" },
  { key: "legal", number: 4, visibility: "showLegalColumn", heading: "legalHeading" },
  // Phase 47: optional fifth column (Blog, Demos, Pricing …) — hidden while it has no links.
  { key: "resources", number: 5, visibility: "showResourcesColumn", heading: "resourcesHeading" },
];

interface FooterLinkColumnsProps {
  settings: SiteSettings;
  cfg: FooterConfig;
  onChange: (next: SiteSettings) => void;
  patchCfg: (patch: Partial<FooterConfig>) => void;
}

/** The link columns: heading, show/hide, and every link (order, column, new tab). */
export function FooterLinkColumns({ settings, cfg, onChange, patchCfg }: FooterLinkColumnsProps) {
  const linksOf = (key: ColumnKey): NavItem[] =>
    key === "solutions" ? cfg.solutionsLinks : key === "resources" ? (cfg.resourcesLinks ?? []) : settings.footerLinks[key];
  const titleOf = (key: ColumnKey): string => {
    const col = COLUMNS.find((c) => c.key === key)!;
    return cfg[col.heading] || DEFAULT_FOOTER_CONFIG[col.heading] || `Column ${col.number}`;
  };

  const renumber = (links: NavItem[]) => links.map((item, idx) => ({ ...item, order: idx + 1 }));

  /** Writes several columns in one update (needed when a link moves between columns). */
  const writeColumns = (patch: Partial<Record<ColumnKey, NavItem[]>>) => {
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
        ...(patch.resources ? { resourcesLinks: renumber(patch.resources) } : {}),
      },
    });
  };
  const setLinks = (key: ColumnKey, next: NavItem[]) => writeColumns({ [key]: next });

  const moveToColumn = (from: ColumnKey, index: number, to: ColumnKey) => {
    const source = linksOf(from);
    const link = source[index];
    if (!link || from === to) return;
    writeColumns({
      [from]: source.filter((_, i) => i !== index),
      [to]: [...linksOf(to), { ...link, children: undefined }],
    });
  };

  const moveWithin = (key: ColumnKey, index: number, dir: -1 | 1) => {
    const links = linksOf(key);
    const target = index + dir;
    if (target < 0 || target >= links.length) return;
    const copy = [...links];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setLinks(key, copy);
  };

  const patchLink = (key: ColumnKey, index: number, patch: Partial<NavItem>) => {
    const next = [...linksOf(key)];
    next[index] = { ...next[index], ...patch };
    setLinks(key, next);
  };

  return (
    <div className="space-y-3">
      {COLUMNS.map((col) => {
        const links = linksOf(col.key);
        const visible = cfg[col.visibility] !== false;
        return (
          <details
            key={col.key}
            open={col.key === "services"}
            className="group/col rounded-lg border border-[#E3E3E3] bg-white"
          >
            <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 [&::-webkit-details-marker]:hidden">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#F1F1F1] text-[10.5px] font-semibold text-[#616161]">
                {col.number}
              </span>
              <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-[#303030]">
                {titleOf(col.key)}
              </span>
              <span className="shrink-0 text-[11px] text-[#8A8A8A]">
                {links.length} links{visible ? "" : " · hidden"}
              </span>
            </summary>
            <div className="space-y-3 border-t border-[#EBEBEB] p-3">
              <SwitchRow
                label="Show this column in the footer"
                checked={visible}
                onChange={(next) => patchCfg({ [col.visibility]: next })}
              />
              <TextField
                id={`${col.key}-heading`}
                label="Column heading"
                value={cfg[col.heading] ?? ""}
                fallback={DEFAULT_FOOTER_CONFIG[col.heading] || ""}
                onChange={(next) => patchCfg({ [col.heading]: next })}
              />

              <ul className="space-y-2">
                {links.map((link, index) => (
                  <li key={link.id || index} className="space-y-2 rounded-lg border border-[#EBEBEB] bg-[#FAFAFA] p-2.5">
                    <input
                      aria-label={`${col.key} link ${index + 1} label`}
                      value={link.label}
                      onChange={(e) => patchLink(col.key, index, { label: e.target.value })}
                      placeholder="Link text"
                      className={FE_INPUT}
                    />
                    <input
                      aria-label={`${col.key} link ${index + 1} URL`}
                      value={link.href}
                      onChange={(e) => patchLink(col.key, index, { href: e.target.value })}
                      list={SITE_LINKS_LIST_ID}
                      placeholder="/page or https://"
                      className={`${FE_INPUT} font-mono text-[12px]`}
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => patchLink(col.key, index, { isVisible: link.isVisible === false })}
                        title={link.isVisible === false ? "Hidden — click to show" : "Visible in footer"}
                        aria-label={link.isVisible === false ? "Show link" : "Hide link"}
                        className={FE_SMALL_BUTTON}
                      >
                        {link.isVisible === false ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                      <label className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#E3E3E3] bg-white px-2 text-[11px] text-[#4A4A4A]">
                        <input
                          type="checkbox"
                          checked={link.openInNewTab === true}
                          onChange={(e) => patchLink(col.key, index, { openInNewTab: e.target.checked })}
                        />
                        New tab
                      </label>
                      <select
                        aria-label={`Move ${link.label} to another column`}
                        value=""
                        onChange={(e) => e.target.value && moveToColumn(col.key, index, e.target.value as ColumnKey)}
                        className="h-7 min-w-0 flex-1 rounded-md border border-[#E3E3E3] bg-white px-1.5 text-[11px] text-[#303030]"
                      >
                        <option value="">Move to column…</option>
                        {COLUMNS.filter((c) => c.key !== col.key).map((c) => (
                          <option key={c.key} value={c.key}>
                            {titleOf(c.key)}
                          </option>
                        ))}
                      </select>
                      <button type="button" disabled={index === 0} onClick={() => moveWithin(col.key, index, -1)} title="Move up" aria-label={`Move ${link.label || "link"} up`} className={FE_SMALL_BUTTON}>
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={index === links.length - 1}
                        onClick={() => moveWithin(col.key, index, 1)}
                        title="Move down"
                        aria-label={`Move ${link.label || "link"} down`}
                        className={FE_SMALL_BUTTON}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setLinks(col.key, links.filter((_, i) => i !== index))}
                        title="Remove link"
                        aria-label={`Remove ${link.label || "link"}`}
                        className={`${FE_SMALL_BUTTON} hover:text-[#D72C0D]`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() =>
                  setLinks(col.key, [
                    ...links,
                    { id: `ft_${col.key}_${Date.now()}`, label: "New link", href: "/contact", order: links.length + 1, isVisible: true },
                  ])
                }
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#C9C9C9] bg-white px-3 py-2 text-[12px] font-semibold text-[#303030] hover:border-[#8A8A8A]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add link
              </button>
            </div>
          </details>
        );
      })}
    </div>
  );
}
