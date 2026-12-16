import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  createInitialSeedSnapshot,
} from "@/lib/database/seed-data";
import {
  PLACEHOLDER_TOKENS,
  findUnfilledPlaceholders,
} from "@/lib/placeholders";

describe("Phase 6 — Admin CMS, Theme Studio, Pricing & {{PLACEHOLDER}} Ergonomics", () => {
  it("1. surfaces all unfilled owner placeholders ({{CONTACT_EMAIL}}, {{PRICE_FROM}}, {{FOUNDER_PHOTO_URL}}) with direct Admin deep links and clears cleanly once filled", () => {
    const seed = createInitialSeedSnapshot();

    const warnings = findUnfilledPlaceholders({
      settings: seed.siteSettings,
      pages: seed.pages,
      services: seed.services,
      caseStudies: seed.caseStudies,
      blogPosts: seed.blogPosts,
      faqs: seed.faqs,
      teamMembers: seed.teamMembers,
    });

    const contactWarn = warnings.find(
      (w) => w.token === PLACEHOLDER_TOKENS.CONTACT_EMAIL
    );
    const priceWarn = warnings.find(
      (w) => w.token === PLACEHOLDER_TOKENS.PRICE_FROM
    );
    const founderWarn = warnings.find(
      (w) => w.token === PLACEHOLDER_TOKENS.FOUNDER_PHOTO_URL
    );

    expect(contactWarn?.adminHref).toBe("/admin/settings");
    expect(priceWarn?.adminHref).toBe("/admin/settings?section=pricing");
    expect(founderWarn?.adminHref).toBe("/admin/content/team");

    // Once all 3 owner slots are populated, warnings drop to 0
    const filledPricing = JSON.parse(
      JSON.stringify(seed.siteSettings.pricingConfig).replaceAll(
        PLACEHOLDER_TOKENS.PRICE_FROM,
        "$1,200"
      )
    );
    const afterFill = findUnfilledPlaceholders({
      settings: {
        ...seed.siteSettings,
        contactEmail: "hello@yourdomain.com",
        pricingConfig: filledPricing,
      },
      pages: seed.pages,
      services: seed.services,
      caseStudies: seed.caseStudies,
      blogPosts: seed.blogPosts,
      faqs: seed.faqs,
      teamMembers: seed.teamMembers.map((m) => ({
        ...m,
        avatarUrl: "/logo-mark.svg",
      })),
    });

    expect(afterFill).toHaveLength(0);
  });

  it("2. wires 1-click {{PRICE_FROM}} quick-fill in PricingSettingsEditor and removes legacy Coming Soon copy from new tier templates", () => {
    const pricingEditorSrc = fs.readFileSync(
      path.join(process.cwd(), "src/features/admin/PricingSettingsEditor.tsx"),
      "utf8"
    );

    expect(pricingEditorSrc).toContain("applyStartingPriceToken");
    expect(pricingEditorSrc).toContain("Apply Starting Rate");
    expect(pricingEditorSrc).toContain("PLACEHOLDER_TOKENS.PRICE_FROM");
    expect(pricingEditorSrc).not.toContain("Published Rate Coming Soon");
  });

  // Phase 24.2: default preset is Montolab Classic Light (owner reverted the dark default).
  it("3. initializes ThemeManagerClient in dark mode when defaultMode is dark and badges the default preset (Montolab Classic Light) as Default", () => {
    const themeClientSrc = fs.readFileSync(
      path.join(process.cwd(), "src/features/admin/ThemeManagerClient.tsx"),
      "utf8"
    );

    // Phase 25: no preset grid any more — a Light (default) / Dark mode switch + global buttons.
    expect(themeClientSrc).toContain(
      'initialConfig.defaultMode === "dark" ? "dark" : "light"'
    );
    expect(themeClientSrc).toContain("Light (default)");
    expect(themeClientSrc).toContain("Default");
    expect(themeClientSrc).toContain("<ButtonThemeSettings");
  });
});
