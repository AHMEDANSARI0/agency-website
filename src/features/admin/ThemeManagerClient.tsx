"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  Palette,
  RotateCcw,
  Settings2,
  Sparkles,
  Type,
} from "lucide-react";
import type {
  MotionIntensityPreset,
  ThemeConfiguration,
  ThemePreset,
} from "@/types/theme";
import { DEFAULT_THEME_PRESET_ID } from "@/features/themes/presets";
import { HeadingMotionControls } from "@/features/admin/theme/HeadingMotionControls";
import { ButtonThemeSettings } from "@/features/admin/theme/ButtonThemeSettings";

interface ThemeManagerClientProps {
  initialConfig: ThemeConfiguration;
  builtInPresets: ThemePreset[];
  embedded?: boolean;
}

const EDITORIAL_SWATCHES = [
  {
    name: "Montolab Canvas",
    hex: "#F7F7F8",
    usage: "Global page canvas & concave-fillet tabs",
  },
  {
    name: "Editorial Island",
    hex: "#F0F1F4",
    usage: "Services, Blog, About & Contact light islands",
  },
  {
    name: "Pure Card Surface",
    hex: "#FFFFFF",
    usage: "Floating pill header, Bento cards & Subscribe box",
  },
  {
    name: "Dark Showcase",
    hex: "#18181B",
    usage: "Projects, Inner hero banners, 404 & Footer",
  },
  {
    name: "Coral Buttons",
    hex: "#E84C54 → hover #1E1E1E",
    usage: "Default primary button + hover (edit below in Buttons)",
  },
  {
    name: "Signature Gradient",
    hex: "#3B5BDB → #9C36B5 → #E84C54",
    usage: "Gradient phrase accents in headings",
    gradient: "linear-gradient(96deg, #3b5bdb 0%, #9c36b5 50%, #e84c54 100%)",
  },
] as const;

export function ThemeManagerClient({
  initialConfig,
  builtInPresets,
  embedded = false,
}: ThemeManagerClientProps) {
  const [currentConfig, setCurrentConfig] =
    useState<ThemeConfiguration>(initialConfig);
  // Phase 25: light is the default; dark only when the owner explicitly chose it.
  const initialMode =
    initialConfig.defaultMode === "dark" ? "dark" : "light";
  const [activePresetId, setActivePresetId] = useState<string>(
    initialConfig.activePresetId || DEFAULT_THEME_PRESET_ID
  );
  const [defaultMode, setDefaultMode] = useState<"light" | "dark">(initialMode);
  const [hasRollbackSnapshot, setHasRollbackSnapshot] = useState<boolean>(
    Boolean(initialConfig.previousPublished)
  );
  const [motionIntensity, setMotionIntensity] =
    useState<MotionIntensityPreset>(
      initialConfig.designSystem?.animationIntensity ?? "full"
    );
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  // Lives here (not in ButtonThemeSettings) because that panel remounts after a save.
  const [buttonNotice, setButtonNotice] = useState<string | null>(null);

  function syncFromThemeConfig(nextConfig: ThemeConfiguration) {
    setCurrentConfig(nextConfig);
    setActivePresetId(nextConfig.activePresetId);
    setDefaultMode(nextConfig.defaultMode === "dark" ? "dark" : "light");
    setMotionIntensity(nextConfig.designSystem?.animationIntensity ?? "full");
    setHasRollbackSnapshot(Boolean(nextConfig.previousPublished));
  }

  async function saveDefaultMode(nextMode: "light" | "dark", publish: boolean) {
    setSaving(true);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/admin/theme", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultMode: nextMode,
          activePresetId,
          designSystem: currentConfig.designSystem,
          light: currentConfig.draft.light,
          dark: currentConfig.draft.dark,
          overrides: currentConfig.draft.overrides,
          publish,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          themeConfig?: ThemeConfiguration;
        };
        if (json.themeConfig) {
          syncFromThemeConfig(json.themeConfig);
        } else {
          setDefaultMode(nextMode);
          if (publish) setHasRollbackSnapshot(true);
        }
        setStatusMessage(
          publish
            ? `${nextMode === "light" ? "Light" : "Dark"} mode published as the website default.`
            : `${nextMode === "light" ? "Light" : "Dark"} mode saved to draft (live website unchanged).`
        );
      } else {
        setStatusMessage("Could not update the default mode.");
      }
    } catch {
      setStatusMessage("Could not update the default mode.");
    } finally {
      setSaving(false);
    }
  }

  async function rollbackPublishedTheme() {
    setSaving(true);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/admin/theme", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rollback" }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          themeConfig?: ThemeConfiguration;
          config?: ThemeConfiguration;
        };
        const nextTheme = json.themeConfig ?? json.config;
        if (nextTheme) {
          syncFromThemeConfig(nextTheme);
        }
        setStatusMessage("Restored previous published theme snapshot.");
      } else {
        setStatusMessage("No previous published snapshot available.");
      }
    } catch {
      setStatusMessage("Rollback request failed.");
    } finally {
      setSaving(false);
    }
  }

  async function saveMotionPreference(nextIntensity: MotionIntensityPreset) {
    setSaving(true);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/admin/theme", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultMode,
          activePresetId,
          designSystem: {
            typography: currentConfig.designSystem?.typography ?? "editorial",
            buttonStyle: currentConfig.designSystem?.buttonStyle ?? "pill",
            borderRadius:
              currentConfig.designSystem?.borderRadius ?? "generous",
            spacing: currentConfig.designSystem?.spacing ?? "comfortable",
            ...currentConfig.designSystem,
            animationIntensity: nextIntensity,
          },
          light: currentConfig.draft.light,
          dark: currentConfig.draft.dark,
          overrides: currentConfig.draft.overrides,
          publish: true,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          themeConfig?: ThemeConfiguration;
        };
        if (json.themeConfig) {
          syncFromThemeConfig(json.themeConfig);
        } else {
          setMotionIntensity(nextIntensity);
          setHasRollbackSnapshot(true);
        }
        setStatusMessage(
          nextIntensity === "full"
            ? "Smooth wave headings & scroll choreography published."
            : "Minimal reduced-motion mode published."
        );
      }
    } catch {
      setStatusMessage("Could not update motion preference.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={embedded ? "space-y-6" : "mx-auto max-w-5xl space-y-6"}>
      <section className="rounded-2xl border border-line bg-surface-card p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              <Palette className="h-3.5 w-3.5" />
              Montolab Editorial Architecture · Draft &amp; Publish Studio
            </span>
            <h2 className="mt-3 text-xl font-semibold tracking-tight text-ink-heading">
              Montolab Classic Light — Theme Settings
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-muted">
              The website uses one theme: Montolab Classic Light (light by
              default, with an optional dark mode for visitors). Change the
              button colours below once and every button on the website
              follows. Save a draft or publish live, with instant rollback.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasRollbackSnapshot && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void rollbackPublishedTheme()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface px-3.5 py-2.5 text-xs font-semibold text-ink-heading transition hover:bg-surface-muted disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Rollback Published</span>
              </button>
            )}
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface px-4 py-2.5 text-xs font-semibold text-ink-heading transition hover:bg-surface-muted"
            >
              <span>Open Live Website</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Phase 25: one theme only — a Light (default) / Dark switch instead of a preset grid. */}
        <div className="mt-6 border-t border-line pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-heading">
              Website default mode
            </h3>
            <span className="font-mono text-[11px] text-ink-muted">
              Theme: {builtInPresets[0]?.name ?? "Montolab Classic Light"}{" "}
              <span className="rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
                Default
              </span>
            </span>
          </div>
          <div className="mt-3.5 flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Website default mode"
              className="inline-flex rounded-xl border border-line bg-surface-muted p-1"
            >
              {(["light", "dark"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  disabled={saving}
                  aria-pressed={defaultMode === mode}
                  onClick={() => setDefaultMode(mode)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    defaultMode === mode
                      ? "bg-surface text-ink-heading shadow-sm"
                      : "text-ink-muted hover:text-ink-heading"
                  }`}
                >
                  {mode === "light" ? "Light (default)" : "Dark"}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveDefaultMode(defaultMode, false)}
              className="rounded-lg border border-line bg-surface-muted px-2.5 py-1.5 text-[11px] font-semibold text-ink-heading transition hover:border-line-strong disabled:opacity-50"
            >
              Save Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveDefaultMode(defaultMode, true)}
              className="rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
            >
              Publish Live
            </button>
          </div>
          <p className="mt-2 text-[11px] text-ink-muted">
            Visitors can still switch with the sun/moon toggle in the header.
          </p>
        </div>

        <ButtonThemeSettings
          key={currentConfig.updatedAt}
          config={currentConfig}
          defaultMode={defaultMode}
          activePresetId={activePresetId}
          onSaved={(next) => {
            if (next) {
              syncFromThemeConfig(next);
            }
          }}
          notice={buttonNotice}
          onNotice={setButtonNotice}
        />

        <div className="mt-6 grid grid-cols-1 gap-3.5 border-t border-line pt-5 sm:grid-cols-2 lg:grid-cols-3">
          {EDITORIAL_SWATCHES.map((swatch) => (
            <div
              key={swatch.name}
              className="flex items-center gap-3.5 rounded-xl border border-line bg-surface p-3.5"
            >
              <span
                aria-hidden="true"
                className="h-11 w-11 shrink-0 rounded-xl border border-black/10 shadow-inner"
                style={{
                  background:
                    "gradient" in swatch && swatch.gradient
                      ? swatch.gradient
                      : swatch.hex,
                }}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-xs font-semibold text-ink-heading">
                    {swatch.name}
                  </p>
                </div>
                <p className="font-mono text-[11px] text-ink-muted">
                  {swatch.hex}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                  {swatch.usage}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-line pt-5 md:grid-cols-2">
          <div className="rounded-xl border border-line bg-surface p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-heading">
              <Type className="h-4 w-4 text-primary" />
              Editorial Typography &amp; Geometry
            </div>
            <ul className="mt-3 space-y-2 text-xs text-ink-body">
              <li>
                <strong>Display &amp; Wave Headings:</strong> Plus Jakarta Sans
                (500 weight, -0.036em tracking, per-character wave reveal)
              </li>
              <li>
                <strong>Editorial Body &amp; UI:</strong> Inter + JetBrains Mono{" "}
                <code>/ slash /</code> tags
              </li>
              <li>
                <strong>Island &amp; Card Geometry:</strong> 26px architectural
                radii + 20px inverse concave-fillet tabs
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-line bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-heading">
                <Sparkles className="h-4 w-4 text-primary" />
                Wave Text &amp; Scroll Motion
              </div>
              <span className="font-mono text-[11px] text-ink-muted">
                {motionIntensity === "full" ? "Active" : "Minimal"}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              Visitors with OS <code>prefers-reduced-motion</code> automatically
              receive instant static rendering. You can also toggle site-wide
              motion below.
            </p>
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveMotionPreference("full")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  motionIntensity === "full"
                    ? "bg-primary text-primary-foreground"
                    : "border border-line bg-surface-muted text-ink-heading"
                }`}
              >
                Smooth Wave &amp; Scroll Motion
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveMotionPreference("minimal")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  motionIntensity !== "full"
                    ? "bg-primary text-primary-foreground"
                    : "border border-line bg-surface-muted text-ink-heading"
                }`}
              >
                Minimal Reduced Motion
              </button>
            </div>
            <HeadingMotionControls
              config={currentConfig}
              defaultMode={defaultMode}
              activePresetId={activePresetId}
              onSaved={(next) => next && syncFromThemeConfig(next)}
            />
            {statusMessage && (
              <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {statusMessage}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Shortcuts to the other areas — the theme editor's left rail already has them. */}
      {!embedded && (
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link
          href="/admin/editor"
          className="group rounded-xl border border-line bg-surface-card p-4 transition hover:border-primary/40"
        >
          <div className="flex items-center justify-between">
            <FileText className="h-4 w-4 text-primary" />
            <span className="font-mono text-[11px] text-ink-muted">Studio →</span>
          </div>
          <h3 className="mt-2.5 text-sm font-semibold text-ink-heading">
            Pages, Headings &amp; Banners
          </h3>
          <p className="mt-1 text-xs text-ink-muted">
            Edit Homepage Montolab sections and every Inner Page headline, badge,
            watermark &amp; card.
          </p>
        </Link>

        <Link
          href="/admin/editor?area=settings"
          className="group rounded-xl border border-line bg-surface-card p-4 transition hover:border-primary/40"
        >
          <div className="flex items-center justify-between">
            <Settings2 className="h-4 w-4 text-primary" />
            <span className="font-mono text-[11px] text-ink-muted">Studio →</span>
          </div>
          <h3 className="mt-2.5 text-sm font-semibold text-ink-heading">
            Navbar, Dropdowns, Footer &amp; 404
          </h3>
          <p className="mt-1 text-xs text-ink-muted">
            Manage Header links, dropdown submenus, Footer Subscribe box, all 4
            footer columns &amp; 404 page copy.
          </p>
        </Link>

        <Link
          href="/admin/editor?area=brand"
          className="group rounded-xl border border-line bg-surface-card p-4 transition hover:border-primary/40"
        >
          <div className="flex items-center justify-between">
            <Palette className="h-4 w-4 text-primary" />
            <span className="font-mono text-[11px] text-ink-muted">Studio →</span>
          </div>
          <h3 className="mt-2.5 text-sm font-semibold text-ink-heading">
            Montolab Logo &amp; Favicon
          </h3>
          <p className="mt-1 text-xs text-ink-muted">
            Manage light/dark brand lockups, center navbar wordmark, and browser
            favicon assets.
          </p>
        </Link>
      </section>
      )}
    </div>
  );
}
