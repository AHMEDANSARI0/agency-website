"use client";

import React from "react";
import { PAGE_LABEL_GROUPS } from "@/features/pages/page-labels";

const FIELD =
  "w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading";
const LABEL = "mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted";

export const PAGE_LABEL_SLUGS = ["blog", "contact", "services"] as const;

/**
 * Phase 22 — "Page texts": every fixed word/button on the Blog, Contact and
 * Services pages (including the shared article / service detail templates).
 * Blank fields keep the default shown as the placeholder.
 */
export function PageLabelsControls({
  pageSlug,
  config,
  onChange,
}: {
  pageSlug: string;
  config: Record<string, unknown> | undefined;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  if (!(PAGE_LABEL_SLUGS as readonly string[]).includes(pageSlug)) return null;
  const groups = PAGE_LABEL_GROUPS[pageSlug as (typeof PAGE_LABEL_SLUGS)[number]];
  const cfg = config ?? {};

  return (
    <div className="space-y-2 rounded-lg border border-primary/20 bg-primary/5 p-2.5" data-page-labels={pageSlug}>
      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">Page texts</p>
      <label className="flex items-center gap-2 text-xs text-ink-body">
        <input
          type="checkbox"
          checked={cfg.hideHeaderButtons === true}
          onChange={(e) => onChange({ hideHeaderButtons: e.target.checked })}
        />
        Hide header buttons
      </label>
      {groups.map((group) => (
        <details key={group.id} className="rounded-md border border-line-subtle bg-surface-card/60 p-2">
          <summary className="cursor-pointer text-xs font-semibold text-ink-heading">{group.title}</summary>
          <div className="mt-2 space-y-2">
            {group.fields.map((f) => {
              const value = typeof cfg[f.key] === "string" ? (cfg[f.key] as string) : "";
              const id = `page-label-${f.key}`;
              return (
                <div key={f.key}>
                  <label htmlFor={id} className={LABEL}>
                    {f.label}
                  </label>
                  {f.multiline ? (
                    <textarea
                      id={id}
                      rows={2}
                      maxLength={f.max}
                      value={value}
                      placeholder={f.def}
                      onChange={(e) => onChange({ [f.key]: e.target.value })}
                      className={FIELD}
                    />
                  ) : (
                    <input
                      id={id}
                      maxLength={f.max}
                      value={value}
                      placeholder={f.def}
                      onChange={(e) => onChange({ [f.key]: e.target.value })}
                      className={FIELD}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </details>
      ))}
    </div>
  );
}
