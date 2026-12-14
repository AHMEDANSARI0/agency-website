import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { readRouteSource } from "./helpers/inner-route-source";

describe("Montolab Redesign Phase 4 — Inner Pages Redesign, Sticky Service Deck, Pricing Route & Legacy Redirects", () => {
  it("1. upgrades PageHeader, PageConversionBanner, WorkFilterGrid, and BlogFilterList to Montolab primitives", () => {
    const headerSrc = ["src/components/ui/PageHeader.tsx", "src/components/ui/PageHeaderView.tsx"].map((p) => readRouteSource(p)).join("\n") /* Phase 36: shared section views */;
    expect(headerSrc).toContain("MtEyebrow");
    expect(headerSrc).toContain("mt-h1");

    const bannerSrc = ["src/components/sections/PageConversionBanner.tsx", "src/components/sections/PageConversionBannerView.tsx"].map((p) => readRouteSource(p)).join("\n") /* Phase 36: shared section views */;
    expect(bannerSrc).toContain("MtArrowButton");
    expect(bannerSrc).toContain("MtEyebrow");

    const workGridSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/sections/WorkFilterGrid.tsx"),
      "utf8"
    );
    expect(workGridSrc).toContain("mt-work-tab");
    expect(workGridSrc).toContain("mt-frosted-overlay");

    const blogListSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/sections/BlogFilterList.tsx"),
      "utf8"
    );
    expect(blogListSrc).toContain("mt-work-tab");
    expect(blogListSrc).toContain("MtCard");
  });

  it("2. implements sticky stacking service deck on /services and legacy slug redirects on /services/[slug]", () => {
    const servicesIndexSrc = readRouteSource("src/app/(website)/services/page.tsx");
    expect(servicesIndexSrc).toContain("--service-sticky-top");
    expect(servicesIndexSrc).toContain("lg:sticky");
    expect(servicesIndexSrc).toContain("lg:grid-cols-[0.75fr_1fr]");

    const serviceDetailSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/(website)/services/[slug]/page.tsx"),
      "utf8"
    );
    expect(serviceDetailSrc).toContain("LEGACY_SERVICE_SLUG_REDIRECTS");
    expect(serviceDetailSrc).toContain("ai-lead-generation");
    expect(serviceDetailSrc).toContain("/services/lead-management");
  });

  it("3. exposes dedicated /pricing route in sitemap and wires Montolab alias redirects in not-found.tsx", async () => {
    const pricingPagePath = path.join(
      process.cwd(),
      "src/app/(website)/pricing/page.tsx"
    );
    expect(fs.existsSync(pricingPagePath)).toBe(true);
    const pricingSrc = readRouteSource(pricingPagePath);
    expect(pricingSrc).toContain("MtPricingSection");
    expect(pricingSrc).toMatch(/MtFaqAccordion|LazyFaqAccordion/);

    const entries = await sitemap();
    expect(entries.some((e) => e.url.endsWith("/pricing"))).toBe(true);

    const middlewareSrc = fs.readFileSync(
      path.join(process.cwd(), "src/middleware.ts"),
      "utf8"
    );
    expect(middlewareSrc).toContain('"/about-us": "/about"');
    expect(middlewareSrc).toContain('"/contact-us": "/contact"');
    expect(middlewareSrc).toContain('"/pricing-plans": "/pricing"');
  });
});
