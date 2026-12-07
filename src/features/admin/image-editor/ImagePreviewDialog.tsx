"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";
import { ImagePlacementPreview } from "@/features/admin/image-editor/ImagePlacementPreview";

interface ImagePreviewDialogProps {
  src: string;
  alt?: string;
  onClose: () => void;
}

/** Draft preview of an uploaded/selected image in the site's common slots. */
export function ImagePreviewDialog({ src, alt, onClose }: ImagePreviewDialogProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Image draft preview"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="flex items-center border-b border-[#E3E3E3] px-4 py-3">
          <h2 className="text-[15px] font-semibold text-[#303030]">Draft preview — how it will look</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="ml-auto rounded-lg p-1.5 text-[#616161] hover:bg-[#F1F1F1]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="overflow-y-auto p-4" data-lenis-prevent="">
          <ImagePlacementPreview src={src} alt={alt} />
          <p className="mt-4 text-[12px] text-[#616161]">
            Nothing is live yet: visitors see it after you Save / Publish. In the theme editor the
            live canvas already shows the change.
          </p>
        </div>
      </div>
    </div>
  );
}
