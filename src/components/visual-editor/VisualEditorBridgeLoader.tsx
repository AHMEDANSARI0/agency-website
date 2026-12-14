"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";

/**
 * Phase 38: the theme-editor bridge is only needed inside the editor's live
 * preview (`?ve=1`). It used to ship with every public page; now normal
 * visitors never download it. Inside the editor it loads right away and sends
 * MONTOLAB_VE_READY when it starts, which makes the editor (re)send its state,
 * so nothing is missed by loading it a moment later.
 */
const VisualEditorCanvasBridge = dynamic(
  () =>
    import("@/components/visual-editor/VisualEditorCanvasBridge").then(
      (m) => m.VisualEditorCanvasBridge
    ),
  { ssr: false }
);

export function isVisualEditorPreviewUrl(search: string): boolean {
  return new URLSearchParams(search).get("ve") === "1";
}

export function VisualEditorBridgeLoader() {
  const pathname = usePathname();
  const [needed, setNeeded] = useState(false);

  useEffect(() => {
    // Once loaded it stays mounted: the bridge itself turns off outside ?ve=1.
    if (!needed && isVisualEditorPreviewUrl(window.location.search)) setNeeded(true);
  }, [pathname, needed]);

  return needed ? <VisualEditorCanvasBridge /> : null;
}
