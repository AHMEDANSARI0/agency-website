"use client";

import React, { useEffect, useRef, useState } from "react";
import { Share2 } from "lucide-react";
import type { ShareCardSettings } from "@/types/brand";
import { AdminImageField } from "@/features/admin/page-builder/AdminImageField";
import { SHARE_CARD_TEXT_LIMITS } from "@/lib/og/share-card-settings";
import { SHARE_CARD_SIZE, ShareCard, type ShareCardModel } from "@/lib/og/share-card";

interface ShareCardSettingsPanelProps {
  value: ShareCardSettings;
  onChange: (next: ShareCardSettings) => void;
  ogImageUrl: string | null;
  onChangeOgImageUrl: (url: string | null) => void;
}

const FIELD =
  "w-full rounded-control border border-line bg-surface-input px-3 py-2 text-sm text-ink-heading";
const LABEL = "mb-1 block text-xs font-semibold text-ink-muted";

export function shareCardKeyLabel(key: string): string {
  if (key === "home") return "Home page";
  const [kind, slug] = [key.slice(0, key.indexOf("/")), key.slice(key.indexOf("/") + 1)];
  const nice = slug.replace(/-/g, " ");
  if (kind === "page") return `Page · ${nice}`;
  if (kind === "blog") return `Blog · ${nice}`;
  if (kind === "services") return `Service · ${nice}`;
  if (kind === "case-studies") return `Case study · ${nice}`;
  return `Custom page · ${nice}`;
}

/** Scales the 1200×630 card to the panel width. */
function ScaledCard({ model }: { model: ShareCardModel }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / SHARE_CARD_SIZE.width);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div
      ref={boxRef}
      className="relative w-full overflow-hidden rounded-xl border border-line"
      style={{ aspectRatio: `${SHARE_CARD_SIZE.width} / ${SHARE_CARD_SIZE.height}` }}
    >
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          transformOrigin: "top left",
          transform: `scale(${scale})`,
        }}
      >
        <ShareCard model={model} />
      </div>
    </div>
  );
}

/**
 * Phase 32 — Admin → Storefront → Brand → "Social sharing (link previews)".
 * Part of the Brand form: saved together with the brand assets.
 */
export function ShareCardSettingsPanel({
  value,
  onChange,
  ogImageUrl,
  onChangeOgImageUrl,
}: ShareCardSettingsPanelProps) {
  const [previewKey, setPreviewKey] = useState("home");
  const [keys, setKeys] = useState<string[]>(["home"]);
  const [model, setModel] = useState<ShareCardModel | null>(null);
  const [previewError, setPreviewError] = useState("");
  const set = <K extends keyof ShareCardSettings>(k: K, v: ShareCardSettings[K]) =>
    onChange({ ...value, [k]: v });

  const settingsJson = JSON.stringify(value);
  useEffect(() => {
    if (value.mode !== "auto") return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch("/api/admin/brand/share-preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key: previewKey, shareCard: JSON.parse(settingsJson) }),
          signal: controller.signal,
        });
        const data = (await res.json().catch(() => ({}))) as {
          model?: ShareCardModel;
          keys?: string[];
          error?: string;
        };
        if (!res.ok || !data.model) {
          setPreviewError(data.error || "Preview unavailable.");
          return;
        }
        setPreviewError("");
        setModel(data.model);
        if (Array.isArray(data.keys) && data.keys.length) setKeys(data.keys);
      } catch (error) {
        if ((error as { name?: string })?.name !== "AbortError") setPreviewError("Preview unavailable.");
      }
    }, 350);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [settingsJson, previewKey, value.mode]);

  return (
    <div className="space-y-4 border-t border-line pt-4" data-testid="share-card-settings">
      <div className="flex items-center gap-2">
        <Share2 className="h-4 w-4 text-primary" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-ink-heading">Social sharing (link previews)</h2>
      </div>
      <p className="text-xs text-ink-muted">
        The image, title and logo people see when a montolab.com link is shared on WhatsApp,
        Facebook, LinkedIn, X or Slack. A page&apos;s own &quot;Social share image&quot; (page / post SEO
        panel) always wins over this.
      </p>

      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className={LABEL}>Share image</legend>
        {(
          [
            ["auto", "Branded card per page (recommended)", "Logo, page title, description and your button colour — drawn for every page at deploy."],
            ["custom", "My own image for every page", "One uploaded 1200×630 image (JPG/PNG) used on all pages."],
          ] as const
        ).map(([mode, title, hint]) => (
          <label
            key={mode}
            className={`flex cursor-pointer flex-col gap-1 rounded-control border p-3 text-xs ${
              value.mode === mode ? "border-primary bg-primary/5" : "border-line"
            }`}
          >
            <span className="flex items-center gap-2 font-semibold text-ink-heading">
              <input
                type="radio"
                name="share-card-mode"
                checked={value.mode === mode}
                onChange={() => set("mode", mode)}
              />
              {title}
            </span>
            <span className="text-ink-muted">{hint}</span>
          </label>
        ))}
      </fieldset>

      {value.mode === "custom" ? (
        <div className="space-y-2">
          <AdminImageField
            label="Default share image (1200×630)"
            value={ogImageUrl ?? ""}
            onChange={(url) => onChangeOgImageUrl(url || null)}
            altHint="Montolab social share image"
          />
          <p className="text-xs text-ink-muted">
            Applies right after Save — no deploy needed. Without an image the branded card is used.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <span className={LABEL}>Card style</span>
              <div className="flex gap-2">
                {(["light", "dark"] as const).map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => set("style", style)}
                    aria-pressed={value.style === style}
                    className={`flex-1 rounded-control border px-3 py-2 text-xs font-semibold capitalize ${
                      value.style === style ? "border-primary bg-primary/10 text-ink-heading" : "border-line text-ink-muted"
                    }`}
                  >
                    {style}
                  </button>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <span className={LABEL}>Accent colour</span>
              <div className="flex flex-wrap items-center gap-3 text-xs text-ink-heading">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={value.accentColor === null}
                    onChange={(e) => set("accentColor", e.target.checked ? null : "#D94444")}
                  />
                  Use my Primary button colour (Theme → Buttons)
                </label>
                {value.accentColor !== null ? (
                  <input
                    type="color"
                    aria-label="Accent colour"
                    value={value.accentColor}
                    onChange={(e) => set("accentColor", e.target.value.toUpperCase())}
                    className="h-8 w-12 cursor-pointer rounded border border-line"
                  />
                ) : null}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="share-eyebrow" className={LABEL}>Home card · small line above headline</label>
              <input id="share-eyebrow" className={FIELD} maxLength={SHARE_CARD_TEXT_LIMITS.eyebrow} value={value.eyebrow} placeholder="Empty = Site settings → Positioning" onChange={(e) => set("eyebrow", e.target.value)} />
            </div>
            <div>
              <label htmlFor="share-headline" className={LABEL}>Home card · headline</label>
              <input id="share-headline" className={FIELD} maxLength={SHARE_CARD_TEXT_LIMITS.headline} value={value.headline} placeholder="Empty = Site settings → Tagline" onChange={(e) => set("headline", e.target.value)} />
            </div>
          </div>
          <div>
            <label htmlFor="share-subline" className={LABEL}>Home card · supporting line</label>
            <input id="share-subline" className={FIELD} maxLength={SHARE_CARD_TEXT_LIMITS.subline} value={value.subline} placeholder="Empty = Home page SEO description" onChange={(e) => set("subline", e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-2 text-xs font-semibold text-ink-muted">
                <input type="checkbox" checked={value.showBadge} onChange={(e) => set("showBadge", e.target.checked)} />
                Top-right pill
              </label>
              <input aria-label="Top-right pill text" className={FIELD} disabled={!value.showBadge} maxLength={SHARE_CARD_TEXT_LIMITS.badge} value={value.badge} placeholder="Empty = target markets" onChange={(e) => set("badge", e.target.value)} />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-2 text-xs font-semibold text-ink-muted">
                <input type="checkbox" checked={value.showCta} onChange={(e) => set("showCta", e.target.checked)} />
                Button on the card
              </label>
              <input aria-label="Card button text" className={FIELD} disabled={!value.showCta} maxLength={SHARE_CARD_TEXT_LIMITS.ctaLabel} value={value.ctaLabel} placeholder="Empty = primary CTA label" onChange={(e) => set("ctaLabel", e.target.value)} />
            </div>
          </div>
          <label className="flex items-center gap-2.5 text-xs text-ink-heading">
            <input type="checkbox" checked={value.perPageCards} onChange={(e) => set("perPageCards", e.target.checked)} className="h-4 w-4" />
            <span>Every page and blog post gets its own card with its own title (off = the home card everywhere)</span>
          </label>

          <div className="space-y-2 rounded-card border border-line bg-surface-elevated p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">Live preview (1200×630)</span>
              {value.perPageCards ? (
                <select
                  aria-label="Preview page"
                  value={previewKey}
                  onChange={(e) => setPreviewKey(e.target.value)}
                  className="max-w-[60%] rounded-control border border-line bg-surface-input px-2 py-1 text-xs text-ink-heading"
                >
                  {keys.map((k) => (
                    <option key={k} value={k}>
                      {shareCardKeyLabel(k)}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>
            {model ? <ScaledCard model={model} /> : <div className="aspect-[1200/630] w-full animate-pulse rounded-xl bg-line/40" />}
            {previewError ? <p className="text-xs text-status-error">{previewError}</p> : null}
            <p className="text-xs text-ink-muted">
              Cards are drawn when the site is deployed (no cost on the live site). After changing
              these settings, Save and deploy again (push to GitHub) to refresh the cards. Facebook /
              LinkedIn keep old previews for a while — use their &quot;Sharing Debugger&quot; / &quot;Post
              Inspector&quot; to refresh a link.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
