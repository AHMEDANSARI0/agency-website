import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/404-preview",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

import { db } from "@/lib/database";
import * as publicCache from "@/lib/cache/public-cache";
import { NotFoundContent } from "@/components/sections/NotFoundContent";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageConversionBanner } from "@/components/sections/PageConversionBanner";
import { MtSectionHeader } from "@/components/ui/mt";
import { Footer } from "@/components/layout/Footer";
import { ThemeManagerClient } from "@/features/admin/ThemeManagerClient";
import { NavbarStyleEditor } from "@/features/admin/NavbarStyleEditor";
import { DEFAULT_NAVBAR_STYLE_SETTINGS } from "@/features/admin/navbar-style-defaults";
import { BUILT_IN_THEME_PRESETS } from "@/features/themes/presets";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Montolab Inner Pages, 404 Page, Speed Cache & Admin Studio", () => {
  it("1. wires public website layout to data-mt-palette and uses getCachedCardMotion instead of uncached db.getCardMotion", () => {
    expect(typeof publicCache.getCachedCardMotion).toBe("function");

    const websiteLayoutSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/(website)/layout.tsx"),
      "utf8"
    );
    expect(websiteLayoutSrc).toContain("getCachedCardMotion");
    expect(websiteLayoutSrc).not.toContain("db.getCardMotion()");
    expect(websiteLayoutSrc).toContain("data-mt-palette=");
  });

  it("2. renders WaveText character spans across PageHeader, MtSectionHeader, and PageConversionBanner", async () => {
    vi.spyOn(publicCache, "getCachedPageBySlug").mockResolvedValue(null);

    const headerView = await PageHeader({
      pageSlug: "services",
      variant: "image",
      breadcrumbs: [{ label: "Services" }],
      badge: "/ AI Services /",
      title: "Practical AI Workflows",
      description: "Deterministic guardrails with human approval.",
    });
    const headerHtml = renderToStaticMarkup(<>{headerView}</>);
    expect(headerHtml).toContain("mt-wave-char");
    expect(headerHtml).toContain("Practical AI Workflows");
    expect(headerHtml).toContain("mt-breadcrumb-dock");

    const secHtml = renderToStaticMarkup(
      <MtSectionHeader
        eyebrow="/ capabilities /"
        title="Unified Inner Heading"
        description="Matching Montolab editorial wave typography."
      />
    );
    expect(secHtml).toContain("mt-wave-char");
    expect(secHtml).toContain("Unified Inner Heading");

    const bannerView = await PageConversionBanner({
      pageSlug: "services",
      title: "Ready to automate one bottleneck?",
      description: "Book a 25-minute review.",
      primaryLabel: "Get in touch",
      primaryHref: "/contact",
    });
    const bannerHtml = renderToStaticMarkup(<>{bannerView}</>);
    expect(bannerHtml).toContain("mt-closing-banner mt-dark-surface");
    expect(bannerHtml).toContain("mt-wave-char");
  });

  it("3. renders custom Montolab 404 page with Navbar, Footer, 404 stroke numeral, and honors Admin notFoundConfig overrides", async () => {
    const baseSettings = await db.getSiteSettings();
    const brand = await db.getBrandAssets();

    vi.spyOn(publicCache, "getCachedSiteSettings").mockResolvedValue({
      ...baseSettings,
      notFoundConfig: {
        badge: "/ custom 404 badge /",
        heading: "Custom Admin 404 Headline",
        description: "Custom admin recovery instructions.",
        primaryCtaLabel: "Return to Studio Home",
        primaryCtaHref: "/",
        secondaryCtaLabel: "Browse Blueprints",
        secondaryCtaHref: "/case-studies",
      },
    });
    vi.spyOn(publicCache, "getCachedBrandAssets").mockResolvedValue(brand);

    // Phase 24.1: the 404 body renders inside the website layout, which owns the
    // navbar and footer (the root not-found is a tiny fallback).
    const view = await NotFoundContent();
    const html = renderToStaticMarkup(<>{view}</>);

    expect(html).toContain("mt-404-hero");
    expect(html).toContain("mt-404-stroke-numeral");
    expect(html).toContain("/ custom 404 badge /");
    expect(html).toContain("Custom Admin 404 Headline");
    expect(html).toContain("Custom admin recovery instructions.");
    expect(html).toContain("Return to Studio Home");
    expect(html).toContain("Browse Blueprints");
    expect(html).toContain("404 Not Found");
    const websiteLayout = fs.readFileSync(path.join(process.cwd(), "src/app/(website)/layout.tsx"), "utf8");
    expect(websiteLayout).toContain("<Navbar");
    expect(websiteLayout).toContain("<Footer");
    for (const segment of ["[pageSlug]", "[...missing]", "blog/[slug]", "case-studies/[slug]", "services/[slug]"]) {
      const boundary = fs.readFileSync(path.join(process.cwd(), "src/app/(website)", segment, "not-found.tsx"), "utf8");
      expect(boundary).toContain("<NotFoundContent />");
    }
  });

  it("4. honors Admin Footer Subscribe heading, subtitle, placeholder & button label", async () => {
    const baseSettings = await db.getSiteSettings();
    const brand = await db.getBrandAssets();

    const html = renderToStaticMarkup(
      <Footer
        brand={brand}
        settings={{
          ...baseSettings,
          footerConfig: {
            trustBadgeText: "100% Client IP",
            contactHeading: "Direct Contact",
            founderPrefix: "Founder —",
            servicesHeading: "Core Systems",
            solutionsHeading: "Solutions & Lab",
            companyHeading: "Company",
            legalHeading: "Legal",
            copyrightOverride: "",
            bottomNote: "Transparent disclosure.",
            rssLabel: "RSS",
            showRssLink: true,
            showCookieLink: true,
            solutionsLinks: [],
            subscribeHeading: "Join Montolab Dispatch",
            subscribeSubtitle: "Monthly deterministic workflow playbooks.",
            subscribePlaceholder: "Enter work email",
            subscribeButtonLabel: "Join Now",
            showSubscribeBox: true,
            showTopCtaButtons: true,
          },
        }}
      />
    );

    expect(html).toContain("Join Montolab Dispatch");
    expect(html).toContain("Monthly deterministic workflow playbooks.");
    expect(html).toContain('placeholder="Enter work email"');
    expect(html).toContain("Join Now");
  });

  it("5. renders ThemeManagerClient and Centered Floating Pill Header editor cleanly", async () => {
    const themeConfig = await db.getThemeConfig();
    const themeHtml = renderToStaticMarkup(
      <ThemeManagerClient
        initialConfig={themeConfig}
        builtInPresets={BUILT_IN_THEME_PRESETS}
      />
    );
    expect(themeHtml).toContain("Montolab");

    const navEditorHtml = renderToStaticMarkup(
      <NavbarStyleEditor
        value={DEFAULT_NAVBAR_STYLE_SETTINGS}
        onChange={() => undefined}
      />
    );
    expect(navEditorHtml).toContain("Centered Floating Pill Header");
    expect(navEditorHtml).not.toContain('type="color"');
  });
});
