import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { normalizeShareCard, DEFAULT_SHARE_CARD } from "@/lib/og/share-card-settings";
import {
  isLegacyDefaultShareImage,
  isValidShareCardKey,
  resolveShareImage,
  shareCardPath,
} from "@/lib/og/share-image";
import {
  ShareCard,
  clampText,
  contrastRatio,
  readableTextOn,
  titleFontSize,
  type ShareCardModel,
} from "@/lib/og/share-card";
import { imageDimensions } from "@/lib/og/share-card-data";
import { buildEntryMetadata } from "@/lib/seo/entry-metadata";
import { buildCustomPageMetadata } from "@/features/pages/custom-page-metadata";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");
const BASE = "https://montolab.com";

const model: ShareCardModel = {
  style: "light",
  accent: "#D94444",
  accentText: "#FFFFFF",
  logo: { src: "/logo.svg", width: 216, height: 56 },
  brandName: "Montolab",
  eyebrow: "Blog · HVAC · 5 min read",
  title: "How HVAC companies recover missed calls",
  description: "A practical playbook for answering every lead.",
  badge: "United States",
  cta: "Book a free demo",
  domain: "montolab.com",
  motif: true,
};

function ogImageUrl(meta: { openGraph?: unknown }): string {
  const images = (meta.openGraph as { images?: Array<{ url: string }> })?.images ?? [];
  return images[0]?.url ?? "";
}

describe("Phase 32 — social share cards: settings", () => {
  it("normalises missing / hostile settings to safe defaults", () => {
    expect(normalizeShareCard(undefined)).toEqual(DEFAULT_SHARE_CARD);
    const n = normalizeShareCard({
      mode: "custom",
      style: "dark",
      accentColor: "red; background:url(x)",
      headline: "<script>alert(1)</script>Book   more\njobs",
      badge: "x".repeat(500),
      showCta: false,
      perPageCards: false,
    });
    expect(n.mode).toBe("custom");
    expect(n.style).toBe("dark");
    expect(n.accentColor).toBeNull();
    expect(n.headline).toBe("alert(1)Book more jobs");
    expect(n.badge.length).toBe(60);
    expect(n.showCta).toBe(false);
    expect(n.perPageCards).toBe(false);
    expect(normalizeShareCard({ accentColor: "#d94444" }).accentColor).toBe("#D94444");
  });
});

describe("Phase 32 — which image a page shares", () => {
  it("only accepts safe card keys", () => {
    for (const ok of ["home", "page/services", "blog/my-post-2", "case-studies/acme", "services/x", "p/projects"]) {
      expect(isValidShareCardKey(ok), ok).toBe(true);
    }
    for (const bad of ["../etc", "blog/../x", "blog/Upper", "blog/", "page/a/b", "x/y", "home.png", ""]) {
      expect(isValidShareCardKey(bad), bad).toBe(false);
    }
    expect(shareCardPath("blog/../x")).toBe("/og/home.png");
  });

  it("page image → Brand custom image → per-page auto card", () => {
    const brand = { ogImageUrl: "/uploads/brand-og.png", shareCard: normalizeShareCard({}), updatedAt: "" };
    expect(resolveShareImage({ key: "blog/a", pageImage: "/uploads/post.jpg", brand, baseUrl: BASE })).toMatchObject({
      url: `${BASE}/uploads/post.jpg`,
      source: "page",
    });
    // Brand image is only used when the owner picks "My own image".
    const auto = resolveShareImage({ key: "blog/a", brand, baseUrl: BASE });
    expect(auto.source).toBe("auto");
    expect(auto.url).toMatch(/^https:\/\/montolab\.com\/og\/blog\/a\.png\?v=[0-9a-z]+$/);
    expect(auto.type).toBe("image/png");
    const custom = resolveShareImage({
      key: "blog/a",
      brand: { ...brand, shareCard: normalizeShareCard({ mode: "custom" }) },
      baseUrl: BASE,
    });
    expect(custom).toMatchObject({ url: `${BASE}/uploads/brand-og.png`, source: "brand" });
  });

  it("treats the old defaults (/opengraph-image, seeded /og-image.png) as 'no own image'", () => {
    expect(isLegacyDefaultShareImage("/opengraph-image")).toBe(true);
    expect(isLegacyDefaultShareImage(`${BASE}/opengraph-image?x=1`)).toBe(true);
    expect(isLegacyDefaultShareImage("/og-image.png")).toBe(true);
    expect(isLegacyDefaultShareImage("/uploads/a.png")).toBe(false);
    const seedBrand = createInitialSeedSnapshot().brandAssets; // ogImageUrl "/og-image.png"
    const r = resolveShareImage({
      key: "page/services",
      pageImage: "/opengraph-image",
      brand: { ...seedBrand, shareCard: normalizeShareCard({ mode: "custom" }) },
      baseUrl: BASE,
    });
    expect(r.source).toBe("auto");
    expect(r.url).toContain("/og/page/services.png");
  });

  it("one card for every page when per-page cards are off; version follows the text", () => {
    const brand = { ogImageUrl: null, shareCard: normalizeShareCard({ perPageCards: false }), updatedAt: "" };
    expect(resolveShareImage({ key: "blog/a", brand, baseUrl: BASE }).url).toContain("/og/home.png?v=");
    const a = resolveShareImage({ key: "blog/a", brand: null, baseUrl: BASE, versionSeed: "Title A" }).url;
    const b = resolveShareImage({ key: "blog/a", brand: null, baseUrl: BASE, versionSeed: "Title B" }).url;
    expect(a).not.toBe(b);
  });

  it("detail and custom pages emit their own card + site name + locale", () => {
    const meta = buildEntryMetadata({
      title: "Missed calls",
      description: "Recover them.",
      path: "/blog/missed-calls",
      brand: "Montolab",
      ogType: "article",
      shareKey: "blog/missed-calls",
      brandAssets: { ogImageUrl: null, updatedAt: "" },
    });
    expect(ogImageUrl(meta)).toContain("/og/blog/missed-calls.png?v=");
    const og = meta.openGraph as { siteName?: string; locale?: string };
    expect(og.siteName).toBe("Montolab");
    expect(og.locale).toBe("en_US");
    expect(JSON.stringify(meta.twitter)).toContain("/og/blog/missed-calls.png");

    const seed = createInitialSeedSnapshot();
    const page = { ...seed.pages[0], slug: "projects", title: "Projects", seo: { noIndex: false } };
    expect(ogImageUrl(buildCustomPageMetadata(page, seed.siteSettings, seed.brandAssets))).toContain("/og/p/projects.png");
    const own = { ...page, seo: { noIndex: false, ogImageUrl: "/uploads/projects.jpg" } };
    expect(ogImageUrl(buildCustomPageMetadata(own, seed.siteSettings, seed.brandAssets))).toMatch(/\/uploads\/projects\.jpg$/);
  });

  it("no metadata builder falls back to the old /opengraph-image any more", () => {
    for (const rel of [
      "src/lib/seo/static-route-metadata.ts",
      "src/lib/seo/entry-metadata.ts",
      "src/features/home/home-metadata.ts",
      "src/features/pages/custom-page-metadata.ts",
      "src/app/layout.tsx",
      "src/features/seo/site-seo-inspector.ts",
    ]) {
      const src = read(rel);
      expect(src, rel).not.toContain("/opengraph-image`");
      expect(src, rel).toContain("resolveShareImage");
    }
    expect(read("src/app/layout.tsx")).not.toContain('brand.ogImageUrl || "/og-image.png"');
  });
});

describe("Phase 32 — the card itself", () => {
  it("renders logo, eyebrow, title, description, badge, domain and button", () => {
    const html = renderToStaticMarkup(<ShareCard model={model} />);
    for (const text of ["How HVAC companies recover missed calls", "Blog · HVAC · 5 min read", "United States", "montolab.com", "Book a free demo", 'src="/logo.svg"']) {
      expect(html).toContain(text);
    }
    expect(html).toContain("width:1200px");
    const noExtras = renderToStaticMarkup(<ShareCard model={{ ...model, badge: null, cta: null, logo: null }} />);
    expect(noExtras).not.toContain("Book a free demo");
    expect(noExtras).toContain("montolab"); // text wordmark fallback
  });

  it("keeps long text inside the card and the accent readable", () => {
    expect(clampText("word ".repeat(80), 90).length).toBeLessThanOrEqual(90);
    expect(clampText("short", 90)).toBe("short");
    expect(titleFontSize("Short")).toBeGreaterThan(titleFontSize("x".repeat(80)));
    expect(readableTextOn("#0A0B0D")).toBe("#FFFFFF");
    expect(readableTextOn("#FFE066")).toBe("#0A0B0D");
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 0);
    // Near-black button colour on the dark card: eyebrow falls back to white text.
    const dark = renderToStaticMarkup(<ShareCard model={{ ...model, style: "dark", accent: "#0A0B0D" }} />);
    expect(dark).toContain("color:#FFFFFF");
  });

  it("reads logo sizes from SVG / PNG / JPEG and rejects other formats", () => {
    expect(imageDimensions(fs.readFileSync(path.join(root, "public/logo.svg")))).toEqual({ type: "svg", width: 400, height: 104 });
    expect(imageDimensions(fs.readFileSync(path.join(root, "public/og-image.png")))).toEqual({ type: "png", width: 1200, height: 630 });
    expect(imageDimensions(Buffer.from("RIFF0000WEBPVP8 "))).toBeNull();
  });

  it("draws a real 1200×630 PNG with the bundled fonts (deploy-time renderer)", async () => {
    const { renderShareCardPng } = await import("@/lib/og/render-share-card");
    const png = await renderShareCardPng({
      ...model,
      logo: {
        src: `data:image/svg+xml;base64,${fs.readFileSync(path.join(root, "public/logo.svg")).toString("base64")}`,
        width: 216,
        height: 56,
      },
    });
    expect(png.readUInt32BE(0)).toBe(0x89504e47);
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
    expect(png.length).toBeLessThan(400_000); // WhatsApp/LinkedIn friendly
  }, 30_000);
});

describe("Phase 32 — no drawing on the live Worker", () => {
  it("cards are prerendered at build into public/og and the route never draws at runtime", () => {
    const route = read("src/app/og-render/[...key]/route.tsx");
    expect(route).toContain('export const dynamic = "force-static"');
    expect(route).toContain("generateStaticParams");
    expect(route).toContain("if (!canDrawShareCards())");
    expect(route).toContain("writeShareCardFile(key, png)");
    const renderer = read("src/lib/og/render-share-card.tsx");
    expect(renderer).toContain('process.env.NEXT_PHASE === "phase-production-build"');
    expect(renderer).toContain('path.join(process.cwd(), "public", "og"');
    const legacy = read("src/app/opengraph-image.tsx");
    expect(legacy).toContain("if (!canDrawShareCards())");
    expect(legacy).toContain('Location: "/og/home.png"');
  });

  it("missing cards fall back via an afterFiles rewrite; builds start clean; output is not committed", () => {
    const cfg = read("next.config.ts");
    expect(cfg).toMatch(/afterFiles: \[\s*\{ source: "\/og\/:path\*", destination: "\/og-render\/:path\*" \}/);
    expect(read(".gitignore")).toMatch(/^public\/og\/$/m);
    const snap = read("scripts/build-snapshot.mjs");
    expect(snap).toContain("export function cleanShareCards");
    expect(snap).toContain("cleanShareCards(root);");
    for (const f of ["PlusJakartaSans-latin-700.woff", "PlusJakartaSans-latin-800.woff", "Inter-latin-500.woff"]) {
      expect(fs.statSync(path.join(root, "src/lib/og/fonts", f)).size).toBeGreaterThan(10_000);
    }
  });

  it("Admin: brand API stores shareCard (sanitised) and the preview API is admin-only", () => {
    const brandRoute = read("src/app/api/admin/brand/route.ts");
    expect(brandRoute).toContain("shareCard: z");
    expect(brandRoute).toContain("normalizeShareCard(data.shareCard)");
    const preview = read("src/app/api/admin/brand/share-preview/route.ts");
    expect(preview).toContain('requireAdminApiAuth(request, "brand:manage")');
    expect(preview).toContain('logoMode: "url"');
    const ui = read("src/features/admin/BrandManagerClient.tsx");
    expect(ui).toContain("<ShareCardSettingsPanel");
    expect(read("src/features/admin/page-builder/PageSeoPanel.tsx")).toContain("<AdminImageField");
  });
});

describe("Phase 32 — app icons and reserved URLs", () => {
  it("manifest lists 192/512 PNG icons (plus maskable) that exist and match their size", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(process.cwd(), "public/site.webmanifest"), "utf8")) as {
      name: string; short_name: string; theme_color: string; icons: Array<{ src: string; sizes: string; purpose?: string }>;
    };
    expect(manifest.short_name).toBe("Montolab");
    expect(manifest.theme_color).toBe("#FFFFFF"); // Light is the default theme
    for (const [src, size, purpose] of [["/icon-192.png", 192, "any"], ["/icon-512.png", 512, "any"], ["/icon-maskable-512.png", 512, "maskable"]] as const) {
      const icon = manifest.icons.find((i) => i.src === src);
      expect(icon?.sizes).toBe(`${size}x${size}`);
      expect(icon?.purpose).toBe(purpose);
      const png = fs.readFileSync(path.join(process.cwd(), "public", src));
      expect(png.readUInt32BE(16)).toBe(size);
      expect(png.readUInt32BE(20)).toBe(size);
    }
  });

  it("a custom page can never take the share-card URLs", async () => {
    const { validateNewPageSlug } = await import("@/features/pages/custom-pages");
    for (const slug of ["og", "og-render", "opengraph-image"]) expect(validateNewPageSlug(slug, [])).not.toBeNull();
    expect(validateNewPageSlug("hvac-offer", [])).toBeNull();
  });
});
