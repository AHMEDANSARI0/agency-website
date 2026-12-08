"use client";

import React, { useState } from "react";
import type {
  HeadingAnimationSpeed,
  HeadingAnimationStyle,
  ThemeConfiguration,
} from "@/types/theme";

/**
 * Phase 20 — Admin control for the heading text animation used on every page
 * (footer-style letter wave by default). Saves + publishes the theme design
 * system so the change is live on the next page view.
 */
const STYLES: Array<{ id: HeadingAnimationStyle; label: string; hint: string }> = [
  { id: "wave", label: "Letter wave", hint: "Letters rise one by one (footer style)" },
  { id: "rise", label: "Line rise", hint: "Whole lines rise from below" },
  { id: "fade", label: "Letter fade", hint: "Letters fade in one by one" },
  { id: "none", label: "Off", hint: "Headings appear without animation" },
];
const SPEEDS: Array<{ id: HeadingAnimationSpeed; label: string }> = [
  { id: "slow", label: "Slow" },
  { id: "normal", label: "Normal" },
  { id: "fast", label: "Fast" },
];

interface HeadingMotionControlsProps {
  config: ThemeConfiguration;
  defaultMode: "light" | "dark";
  activePresetId: string;
  onSaved: (next: ThemeConfiguration | null) => void;
}

export function HeadingMotionControls({ config, defaultMode, activePresetId, onSaved }: HeadingMotionControlsProps) {
  const ds = config.designSystem;
  const [style, setStyle] = useState<HeadingAnimationStyle>(ds?.headingAnimation ?? "wave");
  const [speed, setSpeed] = useState<HeadingAnimationSpeed>(ds?.headingAnimationSpeed ?? "normal");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function save(nextStyle: HeadingAnimationStyle, nextSpeed: HeadingAnimationSpeed) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/theme", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultMode,
          activePresetId,
          designSystem: {
            typography: ds?.typography ?? "editorial",
            buttonStyle: ds?.buttonStyle ?? "pill",
            borderRadius: ds?.borderRadius ?? "generous",
            spacing: ds?.spacing ?? "comfortable",
            animationIntensity: ds?.animationIntensity ?? "full",
            ...ds,
            headingAnimation: nextStyle,
            headingAnimationSpeed: nextSpeed,
          },
          light: config.draft.light,
          dark: config.draft.dark,
          overrides: config.draft.overrides,
          publish: true,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const json = (await res.json().catch(() => ({}))) as { themeConfig?: ThemeConfiguration };
      setStyle(nextStyle);
      setSpeed(nextSpeed);
      onSaved(json.themeConfig ?? null);
      setMessage("Heading animation published.");
    } catch {
      setMessage("Could not save the heading animation.");
    } finally {
      setBusy(false);
    }
  }

  const chip = (active: boolean) =>
    `rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
      active ? "bg-primary text-primary-foreground" : "border border-line bg-surface-muted text-ink-heading"
    }`;

  return (
    <div className="mt-4 border-t border-line pt-4" data-testid="heading-motion-controls">
      <p className="text-xs font-semibold uppercase tracking-wider text-ink-heading">Heading text animation</p>
      <p className="mt-1 text-xs text-ink-muted">Applies to headings on every page, including the new home design.</p>
      <div className="mt-2.5 flex flex-wrap gap-2" role="group" aria-label="Heading animation style">
        {STYLES.map((s) => (
          <button
            key={s.id}
            type="button"
            title={s.hint}
            aria-pressed={style === s.id}
            disabled={busy}
            onClick={() => void save(s.id, speed)}
            className={chip(style === s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-2" role="group" aria-label="Heading animation speed">
        <span className="text-xs text-ink-muted">Speed</span>
        {SPEEDS.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={speed === s.id}
            disabled={busy || style === "none"}
            onClick={() => void save(style, s.id)}
            className={chip(speed === s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>
      {message && <p className="mt-2 text-xs text-ink-muted" role="status">{message}</p>}
    </div>
  );
}
