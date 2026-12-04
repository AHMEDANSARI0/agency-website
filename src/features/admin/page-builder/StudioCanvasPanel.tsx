import React from "react";
import {
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import type { StudioLayoutMode } from "@/features/admin/page-builder/studio-routes";

interface StudioCanvasPanelProps {
  layoutMode: StudioLayoutMode;
  routePath: string;
  canvasReady: boolean;
  setCanvasReady: (ready: boolean) => void;
  setIframeKey: React.Dispatch<React.SetStateAction<number>>;
  viewportFrameClass: string;
  /** Remount key for the preview iframe (route + reload counter). */
  iframeKey: string;
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  canvasSrc: string;
  postSyncToCanvas: (scrollToSectionId?: string | null) => void;
}

/** Right-hand live website canvas (browser chrome + visual-editor iframe). */
export function StudioCanvasPanel({
  layoutMode,
  routePath,
  canvasReady,
  setCanvasReady,
  setIframeKey,
  viewportFrameClass,
  iframeKey,
  iframeRef,
  canvasSrc,
  postSyncToCanvas,
}: StudioCanvasPanelProps) {
  return (
    <section
      className={`flex flex-col overflow-hidden rounded-2xl border border-line-subtle bg-surface-card shadow-card ${
        layoutMode === "split" ? "lg:col-span-7 xl:col-span-8" : ""
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle bg-surface-elevated px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
          <span className="ml-2 rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1 font-mono text-[11px] text-ink-body">
            {routePath}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] ${
              canvasReady
                ? "bg-emerald-500/12 text-emerald-400"
                : "bg-surface-card text-ink-muted"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                canvasReady ? "bg-emerald-400" : "bg-ink-muted"
              }`}
            />
            {canvasReady ? "Live Bridge Active" : "Syncing Canvas…"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCanvasReady(false);
              setIframeKey((k) => k + 1);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1 text-[11px] text-ink-muted hover:text-ink-heading"
          >
            <RefreshCw className="h-3 w-3" />
            Reload
          </button>
          <a
            href={routePath}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1 text-[11px] text-ink-muted hover:text-ink-heading"
          >
            Open Tab
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      <div className="flex-1 bg-[#07050E] p-2 sm:p-3">
        <div
          className={`${viewportFrameClass} overflow-hidden rounded-xl border border-white/10 bg-canvas shadow-elevated transition-all duration-300`}
        >
          <iframe
            key={iframeKey}
            ref={iframeRef}
            src={canvasSrc}
            title={`Live Website Preview (${routePath})`}
            onLoad={() => {
              setCanvasReady(true);
              postSyncToCanvas();
            }}
            className="h-[74vh] min-h-[580px] w-full border-0 bg-canvas"
          />
        </div>
      </div>
    </section>
  );
}
