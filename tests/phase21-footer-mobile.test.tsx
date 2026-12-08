import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Footer } from "@/components/layout/Footer";
import { FooterStyleEditor } from "@/features/admin/FooterStyleEditor";
import { resolveFooterConfig } from "@/features/admin/footer-style-defaults";
import { sanitizeFooterExtras, cleanFooterHref } from "@/features/admin/footer-extra";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";

const seed = createInitialSeedSnapshot();

delete process.env.DATABASE_URL;

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

describe("Phase 21 — footer fully editable + mobile fixes", () => {
  it("every footer text, link and switch comes from footerConfig (blank = site default)", () => {
    const base = seed.siteSettings;
    const brand = seed.brandAssets;
    const plain = renderToStaticMarkup(<Footer brand={brand} settings={base} />);
    expect(plain).toContain(base.primaryCtaLabel);

    const settings = {
      ...base,
      footerConfig: {
        ...resolveFooterConfig(base),
        primaryCtaLabel: "Start a project",
        primaryCtaHref: "/start",
        secondaryCtaLabel: "Watch demo",
        marketsText: "Worldwide",
        contactLinkLabel: "Write to us",
        contactLinkHref: "/contact?from=footer",
        founderNameOverride: "Ahmed A.",
        bottomNoteHref: "/about",
        showTrustBadge: false,
        showLogo: false,
      },
    };
    const html = renderToStaticMarkup(<Footer brand={brand} settings={settings} />);
    expect(html).toContain("Start a project");
    expect(html).toContain('href="/start"');
    expect(html).toContain("Watch demo");
    expect(html).toContain("Worldwide");
    expect(html).toContain("Write to us");
    expect(html).toContain('href="/contact?from=footer"');
    expect(html).toContain("Ahmed A.");
    expect(html).toContain('href="/about"');
    expect(html).not.toContain(resolveFooterConfig(base).trustBadgeText);

    const noBar = renderToStaticMarkup(
      <Footer brand={brand} settings={{ ...settings, footerConfig: { ...settings.footerConfig, showBottomBar: false } }} />
    );
    expect(noBar).not.toContain("mt-footer-bottom-bar");
  });

  it("server sanitizer keeps only safe values", () => {
    const out = sanitizeFooterExtras({
      primaryCtaHref: "javascript:alert(1)",
      secondaryCtaHref: "/demos",
      marketsText: "<b>EU</b>",
      showLogo: false,
      evil: "x",
    });
    expect(out.primaryCtaHref).toBe("");
    expect(out.secondaryCtaHref).toBe("/demos");
    expect(out.marketsText).not.toContain("<b>");
    expect(out.showLogo).toBe(false);
    expect(out).not.toHaveProperty("evil");
    expect(cleanFooterHref("//evil.com")).toBe("");
    expect(read("src/app/api/admin/settings/route.ts")).toContain("...sanitizeFooterExtras(");
  });

  it("the footer editor exposes the new fields", () => {
    const settings = seed.siteSettings;
    const html = renderToStaticMarkup(<FooterStyleEditor settings={settings} onChange={() => undefined} />);
    for (const label of ["Button 1 text (outline)", "Button 2 link", "Markets line", "Contact link text", "Founder name", "Show bottom bar", "Show logo"]) {
      expect(html).toContain(label);
    }
  });

  it("mobile: crossing ribbons form a clear X and back-to-top stays above the footer bar", () => {
    const css = read("src/styles/home-neural.css");
    expect(css).toContain(".nx-ribbon-red { transform: translateY(-50%) rotate(-7deg); }");
    expect(css).toContain(".nx-top { z-index: 45; }");
    expect(read("src/components/sections/neural/NeuralClientParts.tsx")).toContain("createPortal(button, portalTarget)");
    const footerCss = read("src/styles/mt-footer.css");
    expect(footerCss).toContain(".mt-back-to-top { z-index: 45 !important; }");
    expect(footerCss).toContain("padding: 1.1rem 4.25rem 1.1rem 1.35rem;");
  });
});
