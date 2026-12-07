"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import type { StudioViewport } from "@/features/admin/page-builder/studio-routes";

interface ThemeEditorCanvasProps {
  src: string;
  frameKey: string;
  viewport: StudioViewport;
  ready: boolean;
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  onLoad: () => void;
}

const FRAME_WIDTH: Record<StudioViewport, string> = {
  desktop: "w-full",
  tablet: "w-[820px] max-w-full",
  mobile: "w-[390px] max-w-full",
};

/** Center live preview: the real storefront page in visual-editor mode. */
export function ThemeEditorCanvas({
  src,
  frameKey,
  viewport,
  ready,
  iframeRef,
  onLoad,
}: ThemeEditorCanvasProps) {
  return (
    <div className="relative flex h-full min-h-0 justify-center overflow-hidden bg-[#F1F1F1] p-3">
      <div
        className={`relative h-full overflow-hidden rounded-xl border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition-[width] duration-200 ${FRAME_WIDTH[viewport]}`}
      >
        {!ready && (
          <div
            role="status"
            className="absolute inset-0 z-10 flex items-center justify-center gap-2 bg-white/80 text-[13px] text-[#616161]"
          >
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Loading preview…
          </div>
        )}
        <iframe
          key={frameKey}
          ref={iframeRef}
          src={src}
          title="Live storefront preview"
          onLoad={onLoad}
          className="h-full w-full border-0"
        />
      </div>
    </div>
  );
}
