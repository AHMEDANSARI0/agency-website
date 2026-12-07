"use client";

import React, { useEffect, useState } from "react";
import {
  normalizeHeroMediaUrl,
  type HeroCanvasConfig,
} from "@/types/hero-canvas";
import { SITE_LINKS_LIST_ID } from "@/features/admin/pages/SiteLinksDatalist";

interface HeroGlobeStudioPanelProps {
  selectedSlug: string;
  heroCanvasConfig: HeroCanvasConfig;
  canvasPositionDragMode: boolean;
  onToggleDragMode: () => void;
  onSwitchToHome: () => void;
  onUpdateHeroCanvas: (patch: Partial<HeroCanvasConfig>) => void;
}

export function HeroGlobeStudioPanel({
  selectedSlug,
  heroCanvasConfig,
  onSwitchToHome,
  onUpdateHeroCanvas,
}: HeroGlobeStudioPanelProps) {
  const [mediaUrlDraft, setMediaUrlDraft] = useState(
    heroCanvasConfig.heroMediaUrl ?? ""
  );
  const [wideUrlDraft, setWideUrlDraft] = useState(
    heroCanvasConfig.videoPillImageUrl ?? ""
  );
  const [videoUrlDraft, setVideoUrlDraft] = useState(
    heroCanvasConfig.heroVideoUrl ?? ""
  );
  const [mediaError, setMediaError] = useState("");

  useEffect(() => {
    setMediaUrlDraft(heroCanvasConfig.heroMediaUrl ?? "");
    setWideUrlDraft(heroCanvasConfig.videoPillImageUrl ?? "");
    setVideoUrlDraft(heroCanvasConfig.heroVideoUrl ?? "");
  }, [
    heroCanvasConfig.heroMediaUrl,
    heroCanvasConfig.videoPillImageUrl,
    heroCanvasConfig.heroVideoUrl,
  ]);

  function applyMediaUrls() {
    const normTop = normalizeHeroMediaUrl(mediaUrlDraft);
    const normWide = normalizeHeroMediaUrl(wideUrlDraft);
    const normVid = normalizeHeroMediaUrl(videoUrlDraft);
    if (normTop === null || normWide === null || normVid === null) {
      setMediaError("Use a local / path or a valid HTTPS URL without spaces.");
      return;
    }
    setMediaError("");
    onUpdateHeroCanvas({
      heroMediaUrl: normTop,
      videoPillImageUrl: normWide,
      heroVideoUrl: normVid,
    });
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line-subtle bg-surface-card p-3 text-xs text-ink-body">
        Montolab Editorial Hero Studio. Control the inline Line-1 pill artwork, the
        wide Watch Video pill label/link/video, wave contour lines, optional
        eyebrow, and optional command center below.
      </div>

      {selectedSlug !== "home" && (
        <button
          type="button"
          onClick={onSwitchToHome}
          className="text-xs font-semibold text-primary underline"
        >
          Switch to Home Page
        </button>
      )}

      <div className="space-y-2.5 rounded-xl border border-line-subtle bg-surface-card p-3">
        <label className="flex cursor-pointer items-center justify-between gap-3 text-xs text-ink-body">
          <span>Show inline &amp; wide hero pills</span>
          <input
            type="checkbox"
            checked={heroCanvasConfig.showHeroMedia !== false}
            onChange={(e) =>
              onUpdateHeroCanvas({ showHeroMedia: e.target.checked })
            }
            className="h-4 w-4 rounded accent-primary"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-3 text-xs text-ink-body">
          <span>Show left neural wave contour lines</span>
          <input
            type="checkbox"
            checked={heroCanvasConfig.showWaveLines !== false}
            onChange={(e) =>
              onUpdateHeroCanvas({ showWaveLines: e.target.checked })
            }
            className="h-4 w-4 rounded accent-primary"
          />
        </label>
      </div>

      <div className="space-y-2.5 rounded-xl border border-line-subtle bg-surface-card p-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="hero-video-pill-label"
              className="mb-1 block text-xs font-semibold text-ink-muted"
            >
              Left pill label
            </label>
            <input
              id="hero-video-pill-label"
              type="text"
              maxLength={48}
              value={heroCanvasConfig.videoPillLabel ?? ""}
              onChange={(e) =>
                onUpdateHeroCanvas({ videoPillLabel: e.target.value })
              }
              placeholder="Watch video"
              className="w-full rounded-control border border-line bg-surface-input px-2.5 py-2 text-xs text-ink-heading"
            />
          </div>
          <div>
            <label
              htmlFor="hero-video-pill-href"
              className="mb-1 block text-xs font-semibold text-ink-muted"
            >
              Left pill link (if no MP4)
            </label>
            <input
              id="hero-video-pill-href"
              type="text"
              maxLength={200}
              value={heroCanvasConfig.videoPillHref ?? ""}
              onChange={(e) => {
                const norm = normalizeHeroMediaUrl(e.target.value);
                if (norm !== null) {
                  onUpdateHeroCanvas({ videoPillHref: norm });
                }
              }}
              list={SITE_LINKS_LIST_ID} placeholder="/demos"
              className="w-full rounded-control border border-line bg-surface-input px-2.5 py-2 text-xs text-ink-heading"
            />
          </div>
        </div>

        <label
          htmlFor="hero-media-url"
          className="block text-xs font-semibold text-ink-muted"
        >
          Inline pill artwork URL (Line 1)
        </label>
        <input
          id="hero-media-url"
          type="text"
          value={mediaUrlDraft}
          maxLength={512}
          onChange={(e) => {
            setMediaUrlDraft(e.target.value);
            setMediaError("");
          }}
          placeholder="/images/mt-ribbon-flow.jpg"
          className="w-full rounded-control border border-line bg-surface-input px-3 py-2 text-xs text-ink-heading"
        />

        <label
          htmlFor="hero-wide-media-url"
          className="block text-xs font-semibold text-ink-muted"
        >
          Wide Watch-Video pill artwork URL
        </label>
        <input
          id="hero-wide-media-url"
          type="text"
          value={wideUrlDraft}
          maxLength={512}
          onChange={(e) => {
            setWideUrlDraft(e.target.value);
            setMediaError("");
          }}
          placeholder="/images/mt-ribbon-flow.jpg"
          className="w-full rounded-control border border-line bg-surface-input px-3 py-2 text-xs text-ink-heading"
        />

        <label
          htmlFor="hero-mp4-url"
          className="block text-xs font-semibold text-ink-muted"
        >
          Optional MP4 video URL (opens video modal on click)
        </label>
        <input
          id="hero-mp4-url"
          type="text"
          value={videoUrlDraft}
          maxLength={512}
          onChange={(e) => {
            setVideoUrlDraft(e.target.value);
            setMediaError("");
          }}
          placeholder="/videos/showreel.mp4 or https://..."
          className="w-full rounded-control border border-line bg-surface-input px-3 py-2 text-xs text-ink-heading"
        />

        <button
          type="button"
          onClick={applyMediaUrls}
          className="w-full rounded-control border border-line bg-surface-elevated px-3 py-2 text-xs font-semibold text-ink-heading hover:border-primary/40"
        >
          Apply Hero Media &amp; Video URLs
        </button>
        {mediaError && (
          <p role="alert" className="text-xs text-status-error">
            {mediaError}
          </p>
        )}
      </div>

      <div className="space-y-2 rounded-xl border border-line-subtle bg-surface-card p-3">
        <label
          htmlFor="hero-eyebrow"
          className="block text-xs font-semibold text-ink-muted"
        >
          Optional Hero eyebrow badge (leave blank to hide like Montolab Editorial)
        </label>
        <input
          id="hero-eyebrow"
          type="text"
          maxLength={90}
          value={heroCanvasConfig.eyebrowOverride ?? ""}
          onChange={(e) =>
            onUpdateHeroCanvas({ eyebrowOverride: e.target.value })
          }
          placeholder="Leave blank for clean Montolab Hero"
          className="w-full rounded-control border border-line bg-surface-input px-3 py-2 text-xs text-ink-heading"
        />
      </div>

      <div className="rounded-xl border border-line-subtle bg-surface-card p-3">
        <label className="flex cursor-pointer items-center justify-between gap-3 text-xs text-ink-body">
          <span>Show optional command center preview card</span>
          <input
            type="checkbox"
            checked={heroCanvasConfig.showCommandCenter}
            onChange={(e) =>
              onUpdateHeroCanvas({ showCommandCenter: e.target.checked })
            }
            className="h-4 w-4 rounded accent-primary"
          />
        </label>
      </div>
    </div>
  );
}
