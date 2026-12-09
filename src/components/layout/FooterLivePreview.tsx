"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import type { BrandAssetConfig } from "@/types/brand";
import type { SiteSettings } from "@/types/content";

/** Loaded only inside the theme editor canvas, never for normal visitors. */
const PreviewFooter = dynamic(() => import("./Footer").then((m) => m.Footer), { ssr: false });

export const FOOTER_PREVIEW_EVENT = "montolab:ve-footer-update";

/**
 * Shows the server-rendered footer, and swaps in a live copy as soon as the theme
 * editor sends unsaved footer settings, so every edit is visible before publishing.
 */
export function FooterLivePreview({
  brand,
  children,
}: {
  brand: BrandAssetConfig;
  children: React.ReactNode;
}) {
  const [draft, setDraft] = useState<SiteSettings | null>(null);

  useEffect(() => {
    const onUpdate = (event: Event) => {
      const detail = (event as CustomEvent<SiteSettings>).detail;
      if (detail && typeof detail === "object" && detail.footerLinks) setDraft(detail);
    };
    window.addEventListener(FOOTER_PREVIEW_EVENT, onUpdate);
    return () => window.removeEventListener(FOOTER_PREVIEW_EVENT, onUpdate);
  }, []);

  if (!draft) return <>{children}</>;
  return <PreviewFooter brand={brand} settings={draft} />;
}
