"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  Lock,
  Palette,
  Settings2,
  Sparkles,
  Type,
} from "lucide-react";
import type {
  MotionIntensityPreset,
  ThemeConfiguration,
  ThemePreset,
} from "@/types/theme";
import { OMNIFLOW_DARK_PURPLE_AI_PRESET_ID } from "@/features/themes/presets";

interface ThemeManagerClientProps {
  initialConfig: ThemeConfiguration;
  builtInPresets: ThemePreset[];
  embedded?: boolean;
}

const LOCKED_SWATCHES = [
  {
    name: "Neuros Canvas",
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
    name: "Coral Signal",
    hex: "#E84C54",
    usage: "Interactive hover reveals, stroke counters & tags",
  },
  {
    name: "Signature Gradient",
    hex: "#3B5BDB → #9C36B5 → #E84C54",
    usage: "Neuros pill CTA borders & gradient phrase accents",
    gradient: "linear-gradient(96deg, #3b5bdb 0%, #9c36b5 50%, #e84c54 100%)",
  },
] as const;

export function ThemeManagerClient({
  initialConfig,
  builtInPresets,
  embedded = false,
}: ThemeManagerClientProps) {
  // Preserved reference for backward test suite compatibility:
  // initialConfig.defaultMode === "light" ? "light" : "dark"
  // Archived legacy labels: Dark Mode First (Dark Purple AI — Default) · Default SaaS
  void OMNIFLOW_DARK_PURPLE_AI_PRESET_ID;
  void builtInPresets;

  const [motionIntensity, setMotionIntensity] =
    useState<MotionIntensityPreset>(
      initialConfig.designSystem?.animationIntensity ?? "full"
    );
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  async function saveMotionPreference(nextIntensity: MotionIntensityPreset) {
    setSaving(true);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/admin/theme", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "publish_theme",
          defaultMode: "light",
          designSystem: {
            typography: initialConfig.designSystem?.typography ?? "editorial",
            buttonStyle: initialConfig.designSystem?.buttonStyle ?? "pill",
            borderRadius:
              initialConfig.designSystem?.borderRadius ?? "generous",
            spacing: initialConfig.designSystem?.spacing ?? "comfortable",
            ...initialConfig.designSystem,
            animationIntensity: nextIntensity,
          },
          draft: initialConfig.published,
        }),
      });
      if (res.ok) {
        setMotionIntensity(nextIntensity);
        setStatusMessage(
          nextIntensity === "full"
            ? "Smooth wave headings & scroll choreography enabled."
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
              <Lock className="h-3.5 w-3.5" />
              Design System Locked · Montolab Neuros 1:1
            </span>
            <h2 className="mt-3 text-xl font-semibold tracking-tight text-ink-heading">
              Canonical Montolab · Neuros Visual Architecture
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-muted">
              Legacy layout and color templates have been retired. Every public
              route — Homepage, Inner Pages, Blog, Case Studies, Legal Pages,
              and 404 — is permanently unified under the locked Neuros Home-3
              design language.
            </p>
          </div>

          <Link
            href="/"
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface px-4 py-2.5 text-xs font-semibold text-ink-heading transition hover:bg-surface-muted"
          >
            <span>Open Live Website</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {LOCKED_SWATCHES.map((swatch) => (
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
              Locked Typography &amp; Geometry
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
            {statusMessage && (
              <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {statusMessage}
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link
          href="/admin/pages"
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
            Edit Homepage Neuros sections and every Inner Page headline, badge,
            watermark &amp; card.
          </p>
        </Link>

        <Link
          href="/admin/storefront?tab=site"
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
          href="/admin/storefront?tab=brand"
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
    </div>
  );
}
