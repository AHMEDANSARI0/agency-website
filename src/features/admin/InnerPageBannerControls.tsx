"use client";

import React from "react";

interface InnerPageBannerControlsProps {
  config?: Record<string, unknown>;
  onChange: (nextConfig: Record<string, unknown>) => void;
}

export function InnerPageBannerControls({
  config,
  onChange,
}: InnerPageBannerControlsProps) {
  const bannerVariant =
    config?.bannerVariant === "image" || config?.bannerVariant === "editorial"
      ? config.bannerVariant
      : "default";
  const badgeLabel =
    typeof config?.badgeLabel === "string" ? config.badgeLabel : "";
  const watermarkLabel =
    typeof config?.watermarkLabel === "string" ? config.watermarkLabel : "";

  return (
    <div className="space-y-2.5 rounded-lg border border-line-subtle bg-surface-muted/40 p-2.5">
      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
        Inner Page Banner Style
      </p>

      <div>
        <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
          Banner Surface
        </label>
        <select
          value={bannerVariant}
          onChange={(e) =>
            onChange({
              ...config,
              bannerVariant: e.target.value,
            })
          }
          aria-label="Banner Surface"
          className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
        >
          <option value="default">Route Default</option>
          <option value="image">Dark Artwork Island (#1F1F1F)</option>
          <option value="editorial">Light Editorial Island</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div>
          <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            Eyebrow Badge Override
          </label>
          <input
            type="text"
            value={badgeLabel}
            onChange={(e) =>
              onChange({
                ...config,
                badgeLabel: e.target.value,
              })
            }
            placeholder="Route default badge"
            className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
          />
        </div>
        <div>
          <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            Vertical Watermark
          </label>
          <input
            type="text"
            value={watermarkLabel}
            onChange={(e) =>
              onChange({
                ...config,
                watermarkLabel: e.target.value,
              })
            }
            placeholder="Auto from breadcrumb"
            className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
          />
        </div>
      </div>
    </div>
  );
}
