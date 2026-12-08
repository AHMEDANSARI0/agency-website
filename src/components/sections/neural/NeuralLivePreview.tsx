"use client";

import React, { useEffect, useState } from "react";
import type { PageSectionBlock } from "@/types/content";
import { NeuralHome } from "@/components/sections/neural/NeuralHome";
import type { NeuralHomeData } from "@/components/sections/neural/NeuralSectionsB";

/**
 * Theme-editor canvas for the new home: re-renders instantly from the
 * editor's unsaved sections (MONTOLAB_VE_SYNC), so every text, image and
 * order change shows without saving or reloading.
 */
export function NeuralLivePreview({
  initialSections,
  data,
}: {
  initialSections: PageSectionBlock[];
  data: NeuralHomeData;
}) {
  const [sections, setSections] = useState(initialSections);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const payload = event.data as { type?: string; sections?: unknown } | null;
      if (payload?.type !== "MONTOLAB_VE_SYNC" || !Array.isArray(payload.sections)) return;
      setSections(
        (payload.sections as PageSectionBlock[]).filter(
          (s) => s && typeof s === "object" && s.type === "neural_block" && typeof s.id === "string"
        )
      );
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return <NeuralHome sections={sections} data={data} showHidden />;
}
