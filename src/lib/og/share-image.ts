import type { BrandAssetConfig } from "@/types/brand";
import { getShareCardSettings } from "@/lib/og/share-card-settings";

/**
 * Phase 32 — which image a page shares (og:image / twitter:image).
 *
 *   1. the page's own "Social share image" (page / post SEO panel)
 *   2. Admin → Brand → Social sharing → "My own image" (one image for every page)
 *   3. the branded auto card for this page: /og/<key>.png, drawn at deploy time and
 *      served as a static file (no Worker CPU). With "one card for every page" the
 *      home card is used everywhere.
 *
 * Before Phase 32 every page fell back to /opengraph-image and the Brand
 * "Default Social OpenGraph Image" was never used by any page.
 */

export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 } as const;

const KEY = /^(home|(page|blog|services|case-studies|p)\/[a-z0-9][a-z0-9-]{0,119})$/;

export function isValidShareCardKey(key: string): boolean {
  return KEY.test(key);
}

/** Old default values that mean "no own image" — they now get the new card. */
export function isLegacyDefaultShareImage(url: string): boolean {
  const u = url.trim().replace(/^https?:\/\/[^/]+/i, "").split(/[?#]/)[0];
  return u === "/opengraph-image" || u === "/og-image.png" || u === "";
}

function absolute(url: string, baseUrl: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return `${baseUrl}${url.startsWith("/") ? "" : "/"}${url}`;
}

/** Small stable hash so social apps re-fetch the card when its content changes. */
export function shareCardVersion(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

export function shareCardPath(key: string): string {
  return `/og/${isValidShareCardKey(key) ? key : "home"}.png`;
}

export interface ResolvedShareImage {
  url: string;
  source: "page" | "brand" | "auto";
  type?: string;
}

export function resolveShareImage(input: {
  key: string;
  pageImage?: string | null;
  brand?: Pick<BrandAssetConfig, "ogImageUrl" | "shareCard" | "updatedAt"> | null;
  baseUrl: string;
  /** Text shown on the card (title + description) — part of the cache-busting version. */
  versionSeed?: string;
}): ResolvedShareImage {
  const own = input.pageImage?.trim();
  if (own && !isLegacyDefaultShareImage(own)) {
    return { url: absolute(own, input.baseUrl), source: "page" };
  }
  const card = getShareCardSettings(input.brand);
  const brandImage = input.brand?.ogImageUrl?.trim();
  if (card.mode === "custom" && brandImage && !isLegacyDefaultShareImage(brandImage)) {
    return { url: absolute(brandImage, input.baseUrl), source: "brand" };
  }
  const key = card.perPageCards && isValidShareCardKey(input.key) ? input.key : "home";
  const v = shareCardVersion(`${key}|${input.versionSeed ?? ""}|${JSON.stringify(card)}`);
  return { url: `${input.baseUrl}${shareCardPath(key)}?v=${v}`, source: "auto", type: "image/png" };
}

/** og:image + twitter:image entries for Next.js Metadata. */
export function shareImageMetadata(image: ResolvedShareImage, alt: string) {
  return {
    openGraph: [
      {
        url: image.url,
        width: SHARE_IMAGE_SIZE.width,
        height: SHARE_IMAGE_SIZE.height,
        alt,
        ...(image.type ? { type: image.type } : {}),
      },
    ],
    twitter: [{ url: image.url, alt }],
  };
}
