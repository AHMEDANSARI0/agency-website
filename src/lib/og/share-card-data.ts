import fs from "node:fs/promises";
import path from "node:path";
import {
  getCachedBlogPostBySlug,
  getCachedBrandAssets,
  getCachedCaseStudyBySlug,
  getCachedPageBySlug,
  getCachedPages,
  getCachedPublishedBlogPosts,
  getCachedPublishedCaseStudies,
  getCachedPublishedServices,
  getCachedServiceBySlug,
  getCachedSiteSettings,
  getCachedThemeConfig,
} from "@/lib/cache/public-cache";
import { getCanonicalSiteUrl } from "@/features/seo/json-ld";
import { isCustomPageSlug } from "@/features/pages/custom-pages";
import { isPageDocumentLive } from "@/lib/pages/page-publication";
import { resolveButtonColors } from "@/features/themes/color-utils";
import { STATIC_ROUTE_SEO_DEFAULTS } from "@/lib/seo/static-route-metadata";
import { stripTrailingBrand } from "@/lib/seo/title";
import { getShareCardSettings } from "@/lib/og/share-card-settings";
import { isValidShareCardKey } from "@/lib/og/share-image";
import { readableTextOn, type ShareCardLogo, type ShareCardModel } from "@/lib/og/share-card";
import type { BrandAssetConfig, ShareCardSettings } from "@/types/brand";
import type { SiteSettings } from "@/types/content";
import { resolveLocationLine } from "@/lib/site/location-line";

/**
 * Phase 32 — which cards exist and what each one says. Pure data (no drawing),
 * shared by the deploy-time PNG route and the Admin live preview.
 */

const HOME_FALLBACK_DESCRIPTION =
  "Practical automation for service businesses, with people in control.";

export async function listShareCardKeys(): Promise<string[]> {
  const [posts, services, caseStudies, pages] = await Promise.all([
    getCachedPublishedBlogPosts(),
    getCachedPublishedServices(),
    getCachedPublishedCaseStudies(),
    getCachedPages(),
  ]);
  const keys = [
    "home",
    ...Object.keys(STATIC_ROUTE_SEO_DEFAULTS).map((slug) => `page/${slug}`),
    ...posts.filter((p) => p.status === "published").map((p) => `blog/${p.slug}`),
    ...services.map((s) => `services/${s.slug}`),
    ...caseStudies.map((c) => `case-studies/${c.slug}`),
    ...pages
      .filter((p) => isCustomPageSlug(p.slug) && isPageDocumentLive(p))
      .map((p) => `p/${p.slug}`),
  ];
  return Array.from(new Set(keys.filter(isValidShareCardKey)));
}

interface CardText {
  eyebrow: string;
  title: string;
  description: string;
}

async function resolveCardText(
  key: string,
  card: ShareCardSettings,
  settings: SiteSettings
): Promise<CardText | null> {
  const brand = settings.companyName || "Montolab";
  const clean = (t: string | undefined | null) => stripTrailingBrand((t ?? "").trim(), brand);
  const [kind, ...rest] = key.split("/");
  const slug = rest.join("/");

  if (key === "home") {
    const home = await getCachedPageBySlug("home");
    return {
      eyebrow: card.eyebrow || settings.positioning || "",
      title: card.headline || settings.tagline || brand,
      description:
        card.subline ||
        home?.seo?.ogDescription?.trim() ||
        home?.seo?.seoDescription?.trim() ||
        HOME_FALLBACK_DESCRIPTION,
    };
  }
  if (kind === "page") {
    const fallback = STATIC_ROUTE_SEO_DEFAULTS[slug];
    if (!fallback) return null;
    const raw = await getCachedPageBySlug(slug);
    const doc = raw && isPageDocumentLive(raw) ? raw : null;
    return {
      eyebrow: fallback.label,
      title: clean(doc?.seo?.ogTitle) || clean(doc?.seo?.seoTitle) || clean(fallback.defaultTitle),
      description:
        doc?.seo?.ogDescription?.trim() || doc?.seo?.seoDescription?.trim() || fallback.defaultDescription,
    };
  }
  if (kind === "blog") {
    const post = await getCachedBlogPostBySlug(slug);
    if (!post || post.status !== "published") return null;
    const parts = ["Blog", post.category?.trim()].filter(Boolean);
    if (post.readingTimeMinutes > 0) parts.push(`${post.readingTimeMinutes} min read`);
    return {
      eyebrow: parts.join(" · "),
      title: clean(post.seo?.ogTitle) || clean(post.title),
      description: post.seo?.ogDescription?.trim() || post.seo?.seoDescription?.trim() || post.excerpt,
    };
  }
  if (kind === "services") {
    const svc = await getCachedServiceBySlug(slug);
    if (!svc) return null;
    return {
      eyebrow: "Service",
      title: clean(svc.seo?.ogTitle) || clean(svc.title),
      description: svc.seo?.ogDescription?.trim() || svc.seo?.seoDescription?.trim() || svc.shortSummary,
    };
  }
  if (kind === "case-studies") {
    const cs = await getCachedCaseStudyBySlug(slug);
    if (!cs) return null;
    return {
      eyebrow: "Case study",
      title: clean(cs.seo?.ogTitle) || clean(cs.title),
      description: cs.seo?.ogDescription?.trim() || cs.seo?.seoDescription?.trim() || cs.problemSummary,
    };
  }
  if (kind === "p") {
    const page = await getCachedPageBySlug(slug);
    if (!page || !isCustomPageSlug(page.slug) || !isPageDocumentLive(page)) return null;
    const hero = page.sections.find((s) => s.type === "hero");
    return {
      eyebrow: card.eyebrow || settings.positioning || "",
      title: clean(page.seo?.ogTitle) || clean(page.seo?.seoTitle) || clean(page.title),
      description:
        page.seo?.ogDescription?.trim() ||
        page.seo?.seoDescription?.trim() ||
        hero?.subtitle?.trim() ||
        settings.tagline ||
        "",
    };
  }
  return null;
}

/* ---------- logo ---------- */

const LOGO_HEIGHT = 56;
const LOGO_MAX_WIDTH = 380;

function scaleLogo(w: number, h: number): { width: number; height: number } {
  if (!(w > 0 && h > 0)) return { width: 216, height: LOGO_HEIGHT };
  let height = LOGO_HEIGHT;
  let width = Math.round((w / h) * height);
  if (width > LOGO_MAX_WIDTH) {
    width = LOGO_MAX_WIDTH;
    height = Math.round((h / w) * width);
  }
  return { width, height };
}

/** Intrinsic size of an SVG / PNG / JPEG (other formats are not drawable by satori). */
export function imageDimensions(buf: Buffer): { type: "svg" | "png" | "jpeg"; width: number; height: number } | null {
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
    return { type: "png", width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) return null;
      const marker = buf[i + 1];
      const len = buf.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { type: "jpeg", height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      i += 2 + len;
    }
    return null;
  }
  const head = buf.subarray(0, 4096).toString("utf8");
  if (/<svg[\s>]/i.test(head)) {
    const vb = /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(head);
    if (vb) return { type: "svg", width: Number(vb[1]), height: Number(vb[2]) };
    const w = /\swidth\s*=\s*["']([\d.]+)/i.exec(head);
    const h = /\sheight\s*=\s*["']([\d.]+)/i.exec(head);
    return { type: "svg", width: w ? Number(w[1]) : 0, height: h ? Number(h[1]) : 0 };
  }
  return null;
}

async function readLogoBytes(url: string): Promise<Buffer | null> {
  const clean = url.split(/[?#]/)[0];
  try {
    if (clean.startsWith("/") && !clean.startsWith("//")) {
      const publicDir = path.join(process.cwd(), "public");
      const file = path.normalize(path.join(publicDir, clean));
      if (!file.startsWith(publicDir + path.sep)) return null;
      return await fs.readFile(file);
    }
    if (/^https:\/\//i.test(url)) {
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      return buf.length <= 2_000_000 ? buf : null;
    }
  } catch {
    return null;
  }
  return null;
}

const MIME = { svg: "image/svg+xml", png: "image/png", jpeg: "image/jpeg" } as const;

/**
 * "inline" (deploy-time drawing): the file is embedded as a data URI.
 * "url" (Admin preview in the browser): the URL is used as-is.
 */
async function resolveLogo(
  brand: BrandAssetConfig,
  style: "light" | "dark",
  mode: "inline" | "url"
): Promise<ShareCardLogo | null> {
  const fallback = style === "dark" ? "/logo-dark.svg" : "/logo.svg";
  const preferred = (style === "dark" ? brand.darkLogoUrl : brand.lightLogoUrl)?.trim() || fallback;
  for (const url of preferred === fallback ? [fallback] : [preferred, fallback]) {
    const bytes = await readLogoBytes(url);
    const dims = bytes ? imageDimensions(bytes) : null;
    if (mode === "url") {
      const size = dims ? scaleLogo(dims.width, dims.height) : scaleLogo(0, 0);
      return { src: url, ...size };
    }
    if (bytes && dims) {
      return { src: `data:${MIME[dims.type]};base64,${bytes.toString("base64")}`, ...scaleLogo(dims.width, dims.height) };
    }
  }
  return null;
}

/* ---------- model ---------- */

export interface ShareCardBuildOptions {
  /** Unsaved Admin settings (live preview). */
  shareCard?: ShareCardSettings;
  logoMode?: "inline" | "url";
}

export async function buildShareCardModel(
  key: string,
  options: ShareCardBuildOptions = {}
): Promise<ShareCardModel | null> {
  if (!isValidShareCardKey(key)) return null;
  const [settings, brand, theme] = await Promise.all([
    getCachedSiteSettings(),
    getCachedBrandAssets(),
    getCachedThemeConfig(),
  ]);
  const card = options.shareCard ?? getShareCardSettings(brand);
  const text = await resolveCardText(key, card, settings);
  if (!text) return null;

  let accent = "#0A0B0D";
  let accentText = "#FFFFFF";
  try {
    const published = theme.published;
    const buttons = resolveButtonColors(published.light, published.overrides?.light);
    if (/^#[0-9a-f]{3,8}$/i.test(buttons.primaryBg)) {
      accent = buttons.primaryBg;
      accentText = buttons.primaryText;
    }
  } catch {
    /* theme unavailable: keep the brand ink */
  }
  if (card.accentColor) {
    accent = card.accentColor;
    accentText = readableTextOn(card.accentColor);
  }
  if (!/^#/.test(accentText)) accentText = readableTextOn(accent);

  let domain = "";
  try {
    domain = new URL(getCanonicalSiteUrl()).host.replace(/^www\./, "");
  } catch {
    domain = "";
  }
  const markets = resolveLocationLine(settings);

  return {
    style: card.style,
    accent,
    accentText,
    logo: await resolveLogo(brand, card.style, options.logoMode ?? "inline"),
    brandName: brand.brandName || settings.companyName || "Montolab",
    eyebrow: text.eyebrow,
    title: text.title,
    description: text.description,
    badge: card.showBadge ? card.badge || markets || null : null,
    cta: card.showCta ? card.ctaLabel || settings.primaryCtaLabel || null : null,
    domain,
    motif: !brand.symbolUrl,
  };
}
