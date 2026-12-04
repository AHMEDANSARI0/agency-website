import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BrandMark } from "@/components/ui/BrandMark";
import { Footer } from "@/components/layout/Footer";
import { resolveNavbarStyleSettings } from "@/features/admin/navbar-style-defaults";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";
import { alt as ogAlt, size as ogSize } from "@/app/opengraph-image";
import type { BrandAssetConfig } from "@/types/brand";

describe("Montolab Brand Identity, Exact Lockup Logo & Pixel-Cut 'm' Favicon", () => {
  it("1. ships pure-vector Montolab light/dark SVG lockups and pixel-cut 'm' favicons + PNG/ICO/OG assets", () => {
    const root = process.cwd();
    const logoLight = fs.readFileSync(path.join(root, "public/logo.svg"), "utf8");
    const logoDark = fs.readFileSync(path.join(root, "public/logo-dark.svg"), "utf8");
    const faviconSvg = fs.readFileSync(path.join(root, "public/favicon.svg"), "utf8");
    const appIconSvg = fs.readFileSync(path.join(root, "src/app/icon.svg"), "utf8");
    const manifest = JSON.parse(
      fs.readFileSync(path.join(root, "public/site.webmanifest"), "utf8")
    ) as { name: string; short_name: string };

    expect(logoLight).toContain('viewBox="36 38 400 104"');
    expect(logoLight).toContain('fill="#0A0B0D"');
    expect(logoLight).not.toContain("<text");

    expect(logoDark).toContain('viewBox="36 38 400 104"');
    expect(logoDark).toContain('fill="#FFFFFF"');
    expect(logoDark).not.toContain("<text");

    expect(faviconSvg).toContain("M 8.5 24.55 H 16.65 V 18.35");
    expect(appIconSvg).toContain("M 8.5 24.55 H 16.65 V 18.35");

    for (const rel of [
      "public/favicon.ico",
      "public/favicon-16x16.png",
      "public/favicon-32x32.png",
      "public/apple-touch-icon.png",
      "public/og-image.png",
    ]) {
      const stat = fs.statSync(path.join(root, rel));
      expect(stat.size).toBeGreaterThan(200);
    }

    expect(manifest.name).toContain("Montolab");
    expect(manifest.short_name).toBe("Montolab");
  });

  it("2. renders BrandMark with /logo.svg on light surfaces, /logo-dark.svg on inverse dark surfaces, and pixel-cut 'm' in symbol mode", () => {
    const seed = createInitialSeedSnapshot();
    expect(seed.brandAssets.brandName).toBe("Montolab");
    expect(seed.brandAssets.lightLogoUrl).toBe("/logo.svg");
    expect(seed.brandAssets.darkLogoUrl).toBe("/logo-dark.svg");

    const lightHtml = renderToStaticMarkup(
      <BrandMark brand={seed.brandAssets} tone="light" />
    );
    expect(lightHtml).toContain('src="/logo.svg"');

    const legacySlotBrand: BrandAssetConfig = {
      ...seed.brandAssets,
      darkLogoUrl: null,
    };
    const inverseHtml = renderToStaticMarkup(
      <BrandMark brand={legacySlotBrand} tone="inverse" />
    );
    expect(inverseHtml).toContain('src="/logo-dark.svg"');

    const symbolHtml = renderToStaticMarkup(
      <BrandMark brand={seed.brandAssets} variant="symbol" />
    );
    expect(symbolHtml).toContain("M 0.5 14.2 H 11.5 V 5.82");
  });

  it("3. defaults centered Navbar logoMode to 'full' so header renders full Montolab lockup while remaining Admin-editable", () => {
    const style = resolveNavbarStyleSettings();
    expect(style.logoMode).toBe("full");

    const overridden = resolveNavbarStyleSettings({ logoMode: "symbol" });
    expect(overridden.logoMode).toBe("symbol");
  });

  it("4. ships idempotent JSONB SQL migration 0007 instead of runtime brand-rebrand filtering", () => {
    const sql = fs.readFileSync(
      path.join(
        process.cwd(),
        "supabase/migrations/20261203120000_0007_montolab_brand_migration.sql"
      ),
      "utf8"
    );
    expect(sql).toContain("montolab_migrate_brand_jsonb");
    expect(sql).toContain("pg_dump");
    expect(sql).toContain("0007_montolab_brand_migration");
  });

  it("5. ensures clean Montolab strings across Seed data, Footer, and OpenGraph metadata", () => {
    const seed = createInitialSeedSnapshot();
    expect(seed.siteSettings.companyName).toBe("Montolab");
    const publicJson = JSON.stringify({
      siteSettings: seed.siteSettings,
      brandAssets: seed.brandAssets,
      pages: seed.pages,
      services: seed.services,
      caseStudies: seed.caseStudies,
      faqs: seed.faqs,
      teamMembers: seed.teamMembers,
    });
    expect(publicJson).toContain("Montolab");

    const footerHtml = renderToStaticMarkup(
      <Footer settings={seed.siteSettings} brand={seed.brandAssets} />
    );
    expect(footerHtml).toContain("Montolab");

    expect(ogAlt).toBe("Montolab — Future Tech & Automation");
    expect(ogSize).toEqual({ width: 1200, height: 630 });
  });
});
