"use client";

import React from "react";

interface SearchResultPreviewProps {
  path: string;
  title: string;
  description: string;
  brand?: string;
}

export const SEO_TITLE_MAX = 60;
export const SEO_DESCRIPTION_MAX = 160;

function siteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/+$/, "");
  return typeof window !== "undefined" ? window.location.origin : "https://montolab.com";
}

function clip(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;
}

function counterTone(length: number, max: number): string {
  if (length === 0) return "text-[#8A8A8A]";
  return length > max ? "text-[#B42318]" : "text-[#0C7A43]";
}

/**
 * How the page can look in Google: "Title | Montolab", the URL and the meta
 * description. (Extra sitelinks under the result are chosen by Google.)
 */
export function SearchResultPreview({ path, title, description, brand = "Montolab" }: SearchResultPreviewProps) {
  const origin = siteOrigin();
  const host = origin.replace(/^https?:\/\//, "");
  const crumbs = path.split("/").filter(Boolean).join(" › ");
  const fullTitle = title.trim() ? `${title.trim()} | ${brand}` : brand;
  return (
    <div className="space-y-1.5" data-testid="search-result-preview">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#616161]">Google preview</p>
      <div className="rounded-xl border border-[#E3E3E3] bg-white p-3 font-sans">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F1F1F1] text-[11px] font-bold text-[#303030]">
            {brand.slice(0, 1).toUpperCase()}
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[12px] text-[#202124]">{brand}</span>
            <span className="block truncate text-[11px] text-[#4D5156]">
              https://{host}
              {crumbs ? ` › ${crumbs}` : ""}
            </span>
          </span>
        </div>
        <p className="mt-1.5 truncate text-[16px] leading-snug text-[#1A0DAB]">{clip(fullTitle, 70)}</p>
        <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-[#4D5156]">
          {description.trim() ? clip(description.trim(), 170) : "Add a meta description so Google shows your own summary."}
        </p>
      </div>
      <p className="flex justify-between text-[11px]">
        <span className={counterTone(title.trim().length, SEO_TITLE_MAX)}>
          Title {title.trim().length}/{SEO_TITLE_MAX}
        </span>
        <span className={counterTone(description.trim().length, SEO_DESCRIPTION_MAX)}>
          Description {description.trim().length}/{SEO_DESCRIPTION_MAX}
        </span>
      </p>
    </div>
  );
}
