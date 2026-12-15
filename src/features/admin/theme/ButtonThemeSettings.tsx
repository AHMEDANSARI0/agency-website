"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, MousePointerClick, RotateCcw } from "lucide-react";
import type { ComponentStateTokens, ThemeConfiguration } from "@/types/theme";
import {
  MONTOLAB_CLASSIC_LIGHT_DARK,
  MONTOLAB_CLASSIC_LIGHT_LIGHT,
} from "@/features/themes/presets";
import {
  BUTTON_MIN_CONTRAST,
  applyButtonContrastGuard,
  buttonArrowCssLines,
  getContrastRatio,
  type ResolvedButtonColors,
} from "@/features/themes/color-utils";

/**
 * Phase 25 — Shopify-style global button settings.
 *
 * Every button on the public site is either a PRIMARY (filled) or a SECONDARY
 * (outline) button. One colour here changes every button of that type, and one
 * hover colour changes every hover. Values are stored in the theme tokens
 * (`components.primaryButton*` / `secondaryButton*`) and emitted as
 * `--mt-button-*` CSS variables by the theme style tag.
 */

type ButtonKey =
  | "primaryButtonBg"
  | "primaryButtonText"
  | "primaryButtonHoverBg"
  | "primaryButtonHoverText"
  | "secondaryButtonBg"
  | "secondaryButtonText"
  | "secondaryButtonBorder"
  | "secondaryButtonHoverBg"
  | "secondaryButtonHoverText"
  | "secondaryButtonHoverBorder";

type ButtonValues = Record<ButtonKey, string>;
type Mode = "light" | "dark";

const PRIMARY_FIELDS: Array<{ key: ButtonKey; label: string }> = [
  { key: "primaryButtonBg", label: "Button colour" },
  { key: "primaryButtonText", label: "Text colour" },
  { key: "primaryButtonHoverBg", label: "Hover colour" },
  { key: "primaryButtonHoverText", label: "Hover text colour" },
];

const SECONDARY_FIELDS: Array<{ key: ButtonKey; label: string }> = [
  { key: "secondaryButtonText", label: "Text colour" },
  { key: "secondaryButtonBorder", label: "Outline colour" },
  { key: "secondaryButtonBg", label: "Fill (transparent = outline only)" },
  { key: "secondaryButtonHoverBg", label: "Hover colour" },
  { key: "secondaryButtonHoverText", label: "Hover text colour" },
  { key: "secondaryButtonHoverBorder", label: "Hover outline colour" },
];

const ALL_KEYS: ButtonKey[] = [...PRIMARY_FIELDS, ...SECONDARY_FIELDS].map((f) => f.key);

/**
 * The primary button colour is one brand setting: when the owner edits it in
 * Light mode, Dark mode follows as long as Dark still had the same value.
 */
const LINKED_KEYS: ButtonKey[] = ["primaryButtonBg", "primaryButtonText"];

/**
 * Shopify-style "one hover colour for every button": changing a hover colour
 * also changes the hover colours that were following it (same value before).
 */
const FOLLOWERS: Partial<Record<ButtonKey, ButtonKey[]>> = {
  primaryButtonHoverBg: ["secondaryButtonHoverBg", "secondaryButtonHoverBorder"],
  primaryButtonHoverText: ["secondaryButtonHoverText"],
  secondaryButtonHoverBg: ["secondaryButtonHoverBorder"],
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const HEX_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function defaultsFor(mode: Mode): ButtonValues {
  const comp = (mode === "light" ? MONTOLAB_CLASSIC_LIGHT_LIGHT : MONTOLAB_CLASSIC_LIGHT_DARK)
    .components as ComponentStateTokens;
  const out = {} as ButtonValues;
  for (const key of ALL_KEYS) out[key] = comp[key] ?? "";
  return out;
}

function valuesFrom(components: ComponentStateTokens | undefined, mode: Mode): ButtonValues {
  const base = defaultsFor(mode);
  const out = { ...base };
  for (const key of ALL_KEYS) {
    const v = components?.[key];
    if (typeof v === "string" && v.trim()) out[key] = v.trim();
  }
  return out;
}

/** Same shape the website uses, so the Admin preview shows exactly what is published. */
function toResolved(v: ButtonValues): ResolvedButtonColors {
  return {
    primaryBg: v.primaryButtonBg,
    primaryText: v.primaryButtonText,
    primaryHoverBg: v.primaryButtonHoverBg,
    primaryHoverText: v.primaryButtonHoverText,
    secondaryBg: v.secondaryButtonBg,
    secondaryText: v.secondaryButtonText,
    secondaryBorder: v.secondaryButtonBorder,
    secondaryHoverBg: v.secondaryButtonHoverBg,
    secondaryHoverText: v.secondaryButtonHoverText,
    secondaryHoverBorder: v.secondaryButtonHoverBorder,
  };
}

function isValidValue(value: string): boolean {
  const v = value.trim();
  return v === "transparent" || HEX_RE.test(v) || /^rgba?\([\d\s.,%]+\)$/i.test(v);
}

/** <input type="color"> only understands #rrggbb. */
function toPickerHex(value: string, fallback: string): string {
  const v = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(v)) return v;
  if (/^#[0-9a-fA-F]{3}$/.test(v)) {
    return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`;
  }
  return /^#[0-9a-fA-F]{6}$/.test(fallback) ? fallback : "#ffffff";
}

interface ButtonThemeSettingsProps {
  config: ThemeConfiguration;
  defaultMode: Mode;
  activePresetId: string;
  onSaved: (next: ThemeConfiguration | null) => void;
  /** Kept by the parent so the message survives the remount after a save. */
  notice: string | null;
  onNotice: (message: string | null) => void;
}

export function ButtonThemeSettings({
  config,
  defaultMode,
  activePresetId,
  onSaved,
  notice,
  onNotice,
}: ButtonThemeSettingsProps) {
  const [editMode, setEditMode] = useState<Mode>("light");
  const [values, setValues] = useState<Record<Mode, ButtonValues>>(() => ({
    light: valuesFrom(config.draft.light.components, "light"),
    dark: valuesFrom(config.draft.dark.components, "dark"),
  }));
  // Phase 28: "Keep button text readable" — on unless the stored theme turned it off.
  const [contrastGuard, setContrastGuard] = useState<boolean>(
    () => config.draft.light.components?.buttonContrastGuard !== false
  );
  // Phase 38.2: the hero "Discover" arrow hover on every button — on unless turned off.
  const [arrowHover, setArrowHover] = useState<boolean>(
    () => config.draft.light.components?.buttonArrowHover !== false
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const current = values[editMode];
  const allValid = ALL_KEYS.every((k) => isValidValue(current[k]));
  const stored = toResolved(current);
  const effective = contrastGuard && allValid ? applyButtonContrastGuard(stored) : stored;
  const contrastRows = [
    { label: "Button colour + text", bg: stored.primaryBg, text: stored.primaryText, onSiteBg: effective.primaryBg, onSiteText: effective.primaryText },
    { label: "Hover colour + hover text", bg: stored.primaryHoverBg, text: stored.primaryHoverText, onSiteBg: effective.primaryHoverBg, onSiteText: effective.primaryHoverText },
  ].map((row) => ({
    ...row,
    storedRatio: getContrastRatio(row.text, row.bg),
    onSiteRatio: getContrastRatio(row.onSiteText, row.onSiteBg),
    changed: !same(row.bg, row.onSiteBg) || !same(row.text, row.onSiteText),
  }));
  const invalidKeys = useMemo(
    () =>
      (["light", "dark"] as Mode[]).flatMap((m) =>
        ALL_KEYS.filter((k) => !isValidValue(values[m][k])).map((k) => `${m}:${k}`)
      ),
    [values]
  );

  function setValue(key: ButtonKey, raw: string) {
    setValues((prev) => {
      const before = prev[editMode];
      const updated: ButtonValues = { ...before, [key]: raw };
      for (const follower of FOLLOWERS[key] ?? []) {
        if (same(before[follower], before[key])) updated[follower] = raw;
      }
      const next = { ...prev, [editMode]: updated };
      if (editMode === "light" && LINKED_KEYS.includes(key) && same(prev.dark[key], prev.light[key])) {
        next.dark = { ...prev.dark, [key]: raw };
      }
      return next;
    });
  }

  function resetToDefaults() {
    setValues({ light: defaultsFor("light"), dark: defaultsFor("dark") });
    setContrastGuard(true);
    setError(null);
    onNotice(null);
  }

  async function save(publish: boolean) {
    if (invalidKeys.length > 0) {
      setError("Please use a hex colour like #E84C54 (or “transparent”).");
      return;
    }
    setBusy(true);
    setError(null);
    onNotice(null);
    try {
      const light = structuredClone(config.draft.light);
      const dark = structuredClone(config.draft.dark);
      for (const key of ALL_KEYS) {
        light.components[key] = values.light[key].trim();
        dark.components[key] = values.dark[key].trim();
      }
      light.components.buttonContrastGuard = contrastGuard;
      dark.components.buttonContrastGuard = contrastGuard;
      light.components.buttonArrowHover = arrowHover;
      dark.components.buttonArrowHover = arrowHover;
      const res = await fetch("/api/admin/theme", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultMode,
          activePresetId,
          designSystem: config.designSystem,
          light,
          dark,
          overrides: config.draft.overrides,
          publish,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const json = (await res.json().catch(() => ({}))) as { themeConfig?: ThemeConfiguration };
      onNotice(
        publish
          ? "Button colours published — every button on the site now uses them."
          : "Button colours saved as a draft (live site unchanged until you publish)."
      );
      onSaved(json.themeConfig ?? null);
    } catch {
      setError("Could not save the button colours. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const previewStyle = {
    "--mt-button-primary-bg": effective.primaryBg,
    "--mt-button-primary-text": effective.primaryText,
    "--mt-button-primary-hover-bg": effective.primaryHoverBg,
    "--mt-button-primary-hover-text": effective.primaryHoverText,
    "--mt-button-secondary-bg": effective.secondaryBg,
    "--mt-button-secondary-text": effective.secondaryText,
    "--mt-button-secondary-border": effective.secondaryBorder,
    "--mt-button-secondary-hover-bg": effective.secondaryHoverBg,
    "--mt-button-secondary-hover-text": effective.secondaryHoverText,
    "--mt-button-secondary-hover-border": effective.secondaryHoverBorder,
    ...Object.fromEntries(buttonArrowCssLines(arrowHover)),
    background: editMode === "light" ? "#F7F7F8" : "#18181B",
  } as React.CSSProperties;

  const renderField = ({ key, label }: { key: ButtonKey; label: string }) => {
    const value = current[key];
    const invalid = !isValidValue(value);
    const fallback = defaultsFor(editMode)[key];
    return (
      <label key={key} className="flex items-center gap-2.5 rounded-lg border border-line bg-surface p-2.5">
        <input
          type="color"
          aria-label={`${label} picker`}
          value={toPickerHex(value, fallback)}
          disabled={busy}
          onChange={(e) => setValue(key, e.target.value.toUpperCase())}
          className="h-9 w-9 shrink-0 cursor-pointer rounded-md border border-line bg-transparent p-0.5"
        />
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-semibold text-ink-heading">{label}</span>
          <input
            type="text"
            value={value}
            disabled={busy}
            spellCheck={false}
            aria-invalid={invalid}
            onChange={(e) => setValue(key, e.target.value)}
            className={`mt-0.5 w-full rounded border bg-surface-muted px-1.5 py-0.5 font-mono text-[11px] text-ink-heading ${
              invalid ? "border-status-error" : "border-line"
            }`}
          />
        </span>
      </label>
    );
  };

  return (
    <section
      id="theme-buttons"
      aria-labelledby="theme-buttons-title"
      className="mt-6 border-t border-line pt-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3
            id="theme-buttons-title"
            className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-heading"
          >
            <MousePointerClick className="h-4 w-4 text-primary" />
            Buttons (all buttons on the website)
          </h3>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-muted">
            Like Shopify theme settings: change a colour once and every button of
            that type changes — header, hero, cards, forms, footer and inner pages.
            Every button uses the same hover effect.
          </p>
        </div>
        <div role="group" aria-label="Colours for" className="inline-flex rounded-lg border border-line bg-surface-muted p-1">
          {(["light", "dark"] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={editMode === m}
              onClick={() => setEditMode(m)}
              className={`rounded-md px-3 py-1 text-[11px] font-semibold ${
                editMode === m ? "bg-surface text-ink-heading shadow-sm" : "text-ink-muted"
              }`}
            >
              {m === "light" ? "Light mode" : "Dark mode"}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface-card p-3.5">
          <p className="text-xs font-semibold text-ink-heading">Primary button (filled)</p>
          <p className="mt-0.5 text-[11px] text-ink-muted">Main calls to action, e.g. “Book a call”, form submit.</p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">{PRIMARY_FIELDS.map(renderField)}</div>
        </div>
        <div className="rounded-xl border border-line bg-surface-card p-3.5">
          <p className="text-xs font-semibold text-ink-heading">Secondary button (outline)</p>
          <p className="mt-0.5 text-[11px] text-ink-muted">Outline buttons, filters and tabs. Selected tabs use the primary colours.</p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">{SECONDARY_FIELDS.map(renderField)}</div>
        </div>
      </div>

      <label
        className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-surface-card p-3.5"
        data-testid="button-arrow-hover"
      >
        <input
          type="checkbox"
          checked={arrowHover}
          disabled={busy}
          onChange={(e) => setArrowHover(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--mt-color-primary)]"
        />
        <span>
          <span className="block text-xs font-semibold text-ink-heading">Arrow hover on every button</span>
          <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-muted">
            The home hero &ldquo;Discover&rdquo; effect on all buttons: a › before the text; on hover it slides
            away, the text moves a little left and a › appears at the end. Turn off for a colour-only hover.
          </span>
        </span>
      </label>

      <div className="mt-4 rounded-xl border border-line bg-surface-card p-3.5" data-testid="button-contrast-panel">
        <label className="flex cursor-pointer items-start gap-2.5">
          <input
            type="checkbox"
            checked={contrastGuard}
            disabled={busy}
            onChange={(e) => setContrastGuard(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--mt-color-primary)]"
          />
          <span>
            <span className="block text-xs font-semibold text-ink-heading">
              Keep button text readable (recommended)
            </span>
            <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-muted">
              If a colour pair is below the accessibility minimum ({BUTTON_MIN_CONTRAST}:1, WCAG AA),
              the website uses a slightly darker (or lighter) shade of your colour so the text stays
              readable for everyone and Google/Lighthouse accessibility checks pass. Your chosen colour
              stays saved.
            </span>
          </span>
        </label>
        <ul className="mt-3 space-y-1.5">
          {contrastRows.map((row) => {
            const passes = (row.onSiteRatio ?? 0) >= BUTTON_MIN_CONTRAST;
            return (
              <li key={row.label} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                {passes ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-status-error" />
                )}
                <span className="font-semibold text-ink-heading">{row.label}:</span>
                <span className="font-mono text-ink-body">
                  {row.storedRatio !== null ? `${row.storedRatio.toFixed(2)}:1` : "n/a"}
                </span>
                {row.changed ? (
                  <span className="text-ink-muted">
                    → on the website{" "}
                    <span
                      className="inline-block h-3 w-3 rounded-sm border border-line align-middle"
                      style={{ background: row.onSiteBg }}
                    />{" "}
                    <span className="font-mono">{row.onSiteBg}</span> /{" "}
                    <span className="font-mono">{row.onSiteText}</span> (
                    {row.onSiteRatio?.toFixed(2)}:1)
                  </span>
                ) : passes ? (
                  <span className="text-emerald-700 dark:text-emerald-400">readable</span>
                ) : (
                  <span className="text-status-error">
                    too low: hard to read and fails accessibility checks
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-4 rounded-xl border border-line p-4" style={previewStyle}>
        <p
          className="mb-3 font-mono text-[10px] uppercase tracking-wider"
          style={{ color: editMode === "light" ? "#5B5B66" : "#B4B4BE" }}
        >
          Preview — hover the buttons ({editMode === "light" ? "light" : "dark"} mode)
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <span role="presentation" className="mt-button mt-button-primary px-6 py-3 text-sm">
            Primary button
          </span>
          <span role="presentation" className="mt-button mt-button-secondary px-6 py-3 text-sm">
            Secondary button
          </span>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void save(false)}
          className="rounded-lg border border-line bg-surface-muted px-3 py-1.5 text-xs font-semibold text-ink-heading transition hover:border-line-strong disabled:opacity-50"
        >
          Save Draft
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void save(true)}
          className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
        >
          {busy ? "Saving…" : "Publish Live"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={resetToDefaults}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-ink-muted transition hover:text-ink-heading disabled:opacity-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset to coral defaults
        </button>
      </div>
      {error && <p role="alert" className="mt-2.5 text-xs text-status-error">{error}</p>}
      {notice && !error && (
        <p role="status" className="mt-2.5 inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {notice}
        </p>
      )}
    </section>
  );
}
