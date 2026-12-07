"use client";

import React from "react";
import { Lock, RotateCcw } from "lucide-react";
import type { NavbarStyleSettings } from "@/types/content";
import { DEFAULT_NAVBAR_STYLE_SETTINGS } from "./navbar-style-defaults";

interface NavbarStyleEditorProps {
  value: NavbarStyleSettings;
  onChange: (next: NavbarStyleSettings) => void;
}

const inputClass =
  "mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink-heading";

export function NavbarStyleEditor({ value, onChange }: NavbarStyleEditorProps) {
  function set<K extends keyof NavbarStyleSettings>(
    key: K,
    next: NavbarStyleSettings[K]
  ) {
    onChange({
      ...value,
      headerLayout: "centered_pill",
      [key]: next,
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-line bg-surface-muted/40 p-3.5">
        <div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            <Lock className="h-3 w-3" />
            Centered Floating Pill Header · Locked Layout
          </span>
          <p className="mt-1 text-xs text-ink-muted">
            White floating 3-column Montolab header with centered Montolab lockup,
            split navigation wings, and gradient-bordered CTA pill.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            onChange({
              ...DEFAULT_NAVBAR_STYLE_SETTINGS,
              headerLayout: "centered_pill",
              logoMode: "full",
            })
          }
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-heading hover:bg-surface-muted"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset defaults
        </button>
      </div>

      <section className="space-y-3 rounded-xl border border-line p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-heading">
          Center Brand &amp; Logo Display
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-medium text-ink-muted">
            Center Logo Variant
            <select
              value={value.logoMode === "symbol" ? "symbol" : "full"}
              onChange={(e) =>
                set(
                  "logoMode",
                  e.target.value === "symbol" ? "symbol" : "full"
                )
              }
              className={inputClass}
            >
              <option value="full">Full Montolab Lockup (Wordmark + Tagline)</option>
              <option value="symbol">Compact Symbol Mark Only</option>
            </select>
          </label>

          <label className="block text-xs font-medium text-ink-muted">
            Logo Size
            <select
              value={value.brandMarkSize}
              onChange={(e) =>
                set(
                  "brandMarkSize",
                  e.target.value as NavbarStyleSettings["brandMarkSize"]
                )
              }
              className={inputClass}
            >
              <option value="sm">Small</option>
              <option value="md">Medium (Recommended)</option>
              <option value="lg">Large</option>
            </select>
          </label>
        </div>
      </section>

      <section className="space-y-3 rounded-xl border border-line p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-heading">
          Home Pill &amp; Quick Search Controls
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-2 rounded-lg border border-line bg-surface p-2.5 text-xs font-medium text-ink-heading">
            <input
              type="checkbox"
              checked={value.showHomePill !== false}
              onChange={(e) => set("showHomePill", e.target.checked)}
            />
            Show Left &ldquo;HOME&rdquo; Pill Link
          </label>

          <label className="flex items-center gap-2 rounded-lg border border-line bg-surface p-2.5 text-xs font-medium text-ink-heading">
            <input
              type="checkbox"
              checked={value.showSearchButton !== false}
              onChange={(e) => set("showSearchButton", e.target.checked)}
            />
            Show Quick Search Icon (Magnifier)
          </label>

          <label className="flex items-center gap-2 rounded-lg border border-line bg-surface p-2.5 text-xs font-medium text-ink-heading">
            <input
              type="checkbox"
              checked={value.showContactPanelButton === true}
              onChange={(e) => set("showContactPanelButton", e.target.checked)}
            />
            Show Left Grid Icon (opens contact panel)
          </label>
        </div>

        <label className="block text-xs font-medium text-ink-muted">
          Home Pill Label
          <input
            type="text"
            maxLength={24}
            value={value.homeLinkLabel ?? "Home"}
            onChange={(e) => set("homeLinkLabel", e.target.value)}
            placeholder="Home"
            className={inputClass}
          />
        </label>
      </section>

      <section className="space-y-3 rounded-xl border border-line p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-heading">
          Left Contact Drawer (Grid Icon Panel)
        </h3>
        <p className="text-xs text-ink-muted">
          Customize the slide-out contact panel opened by the top-left 4-dot grid
          button. Email, hours, and CTA button automatically sync with Business
          details.
        </p>

        <label className="block text-xs font-medium text-ink-muted">
          Drawer Heading
          <input
            type="text"
            maxLength={40}
            value={value.contactDrawerHeading ?? "Contact"}
            onChange={(e) => set("contactDrawerHeading", e.target.value)}
            placeholder="Contact"
            className={inputClass}
          />
        </label>

        <label className="block text-xs font-medium text-ink-muted">
          Drawer Summary Override (Optional)
          <textarea
            rows={2}
            maxLength={220}
            value={value.contactDrawerSummary ?? ""}
            onChange={(e) => set("contactDrawerSummary", e.target.value)}
            placeholder="Leave blank to automatically show your Company Positioning line"
            className={inputClass}
          />
        </label>
      </section>
    </div>
  );
}
