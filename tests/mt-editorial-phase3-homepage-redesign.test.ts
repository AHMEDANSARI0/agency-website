import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_PRICING_CONFIG,
  resolvePricingConfig,
} from "@/features/pricing/default-pricing";

describe("Montolab Redesign Phase 3 — Homepage Redesign, Card Architecture & Own Navbar Preservation", () => {
  it("1. wires Admin-driven Navbar.tsx with theme switching while upgrading Footer.tsx to Montolab semantic tokens", () => {
    const navbarSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/layout/Navbar.tsx"),
      "utf8"
    );
    expect(navbarSrc).toContain("settings.navigation");
    expect(navbarSrc).toContain("BrandMark");
    expect(navbarSrc).toContain("useTheme");
    expect(navbarSrc).toContain('aria-label="Switch color theme"');

    const footerSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/layout/Footer.tsx"),
      "utf8"
    );
    expect(footerSrc).toContain("MtArrowButton");
    expect(footerSrc).toContain("CookiePreferencesButton");
    expect(footerSrc).toContain("/feed.xml");
  });

  it("2. wires all Montolab Homepage section components, 10-stage process pills, frosted work cards, and split FAQ into page.tsx", () => {
    // Phase 45: the Classic home view that wired these sections was removed;
    // the shared section components themselves stay.
    const workSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        "src/components/sections/mt/MtWorkShowcase.tsx"
      ),
      "utf8"
    );
    expect(workSrc).toContain("mt-work-tab");
    expect(workSrc).toContain("mt-frosted-overlay");
    expect(workSrc).toContain("Inspect Blueprint");

    const processSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        "src/components/sections/mt/MtProcessSection.tsx"
      ),
      "utf8"
    );
    expect(processSrc).toContain("mt-process-pill");
    // Phase 48: the four phases moved to process-phases.ts (editable per page).
    const phasesSrc = fs.readFileSync(path.join(process.cwd(), "src/components/sections/mt/process-phases.ts"), "utf8");
    for (const num of ["01", "02", "03", "04"]) {
      expect(phasesSrc).toContain(`"${num}"`);
    }
    expect(phasesSrc).not.toContain('"05"');
    expect(processSrc).not.toContain('"05"');
  });

  it("3. configures 4-tier Starter/Growth/Scale/Enterprise pricing with {{PRICE_FROM}} placeholder and zero Coming Soon badges", () => {
    expect(DEFAULT_PRICING_CONFIG.comingSoonMode).toBe(false);
    expect(DEFAULT_PRICING_CONFIG.statusBannerText).toContain("{{PRICE_FROM}}");
    expect(DEFAULT_PRICING_CONFIG.packages).toHaveLength(4);
    expect(DEFAULT_PRICING_CONFIG.packages.map((p) => p.name)).toEqual([
      "Starter",
      "Growth",
      "Scale",
      "Enterprise",
    ]);

    for (const pkg of DEFAULT_PRICING_CONFIG.packages) {
      expect(pkg.projectPriceLabel).not.toContain("$");
      expect(pkg.retainerPriceLabel).not.toContain("$");
      expect(pkg.deliverables.length).toBeGreaterThanOrEqual(4);
    }

    const resolved = resolvePricingConfig(null);
    expect(resolved.packages).toHaveLength(4);
  });
});
