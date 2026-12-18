import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Footer } from "@/components/layout/Footer";
import { resolveFooterConfig } from "@/features/admin/footer-style-defaults";
import { resolveInnerPageCopy } from "@/features/pages/inner-page-defaults";
import type { BrandAssetConfig } from "@/types/brand";
import type { PageDocument, SiteSettings } from "@/types/content";
import { readRouteSource } from "./helpers/inner-route-source";

const brand: BrandAssetConfig = {
  brandName: "Montolab",
  altText: "Montolab Logo",
  lightLogoUrl: "/light.svg",
  darkLogoUrl: "/dark.svg",
  symbolUrl: null,
  showTextFallback: false,
} as BrandAssetConfig;

const baseSettings = {
  companyName: "Montolab",
  positioning: "B2B Workflow Architecture Studio",
  tagline: "Built with human approval gates.",
  founderName: "Ahmed Ansari",
  targetMarkets: ["US", "UK"],
  contactEmail: "hello@montolab.local",
  secondaryCtaHref: "/demos",
  secondaryCtaLabel: "Explore Demos",
  primaryCtaHref: "/contact",
  primaryCtaLabel: "Book Review",
  footerLinks: {
    services: [{ id: "s1", label: "Lead Capture", href: "/services/lead-capture", order: 1, isVisible: true }],
    company: [{ id: "c1", label: "About Studio", href: "/about", order: 1, isVisible: true }],
    legal: [{ id: "l1", label: "Privacy", href: "/privacy-policy", order: 1, isVisible: true }],
  },
} as SiteSettings;

describe("Montolab Footer Studio & Legal Inner Page Admin Controls", () => {
  it("resolves sensible defaults when footerConfig is omitted", () => {
    const resolved = resolveFooterConfig(baseSettings);
    // Phase 47: a fresh install (no footer saved yet) gets the neutral starter footer.
    expect(resolved.solutionsHeading).toBe("Industries");
    expect(resolved.solutionsLinks.map((l) => l.href)).toEqual(["/solutions"]);
    expect(resolved.resourcesHeading).toBe("Resources");
    expect(resolved.resourcesLinks?.length).toBe(4);
    // A saved footer keeps the earlier defaults for anything left blank.
    const saved = resolveFooterConfig({ ...baseSettings, footerConfig: {} as SiteSettings["footerConfig"] });
    expect(saved.solutionsHeading).toBe("Solutions & Lab");
    expect(saved.solutionsLinks.length).toBe(6);
    expect(saved.resourcesLinks).toEqual([]);
    expect(resolved.showCookieLink).toBe(true);
    expect(resolved.showRssLink).toBe(true);
  });

  it("renders custom footerConfig headings, solutions links, badges, and toggles in Footer", () => {
    const customSettings: SiteSettings = {
      ...baseSettings,
      footerConfig: {
        trustBadgeText: "SOC-Ready Guardrails · Zero Lock-In",
        contactHeading: "Studio Desk",
        founderPrefix: "Principal:",
        servicesHeading: "Automation Pillars",
        solutionsHeading: "Interactive Lab",
        companyHeading: "Firm & Proof",
        legalHeading: "Compliance",
        copyrightOverride: "© 2026 Montolab Systems Ltd.",
        bottomNote: "Custom admin-controlled legal footer note.",
        rssLabel: "Custom XML Feed",
        showRssLink: true,
        showCookieLink: false,
        solutionsLinks: [
          { id: "sol_b", label: "Second Lab Link", href: "/pricing", order: 2, isVisible: true },
          { id: "sol_a", label: "First Lab Link", href: "/solutions", order: 1, isVisible: true },
          { id: "sol_hidden", label: "Hidden Lab Link", href: "/hidden", order: 0, isVisible: false },
        ],
      },
    };

    const html = renderToStaticMarkup(
      React.createElement(Footer, { brand, settings: customSettings })
    );
    expect(html).toContain("SOC-Ready Guardrails · Zero Lock-In");
    expect(html).toContain("Studio Desk");
    expect(html).toContain("Principal:");
    expect(html).toContain("Automation Pillars");
    expect(html).toContain("Interactive Lab");
    expect(html).toContain("Firm &amp; Proof");
    expect(html).toContain("Compliance");
    expect(html).toContain("© 2026 Montolab Systems Ltd.");
    expect(html).toContain("Custom admin-controlled legal footer note.");
    expect(html).toContain("Custom XML Feed");
    expect(html.indexOf("First Lab Link")).toBeLessThan(html.indexOf("Second Lab Link"));
    expect(html).not.toContain("Hidden Lab Link");
    expect(html).not.toContain("Cookie preferences");
  });

  it("resolves editable legal clauses for privacy-policy, terms-of-service, and cookie-policy", () => {
    for (const slug of ["privacy-policy", "terms-of-service", "cookie-policy"] as const) {
      const defaults = resolveInnerPageCopy(null, slug, baseSettings);
      expect(defaults.sectionEyebrow).toContain("Effective Date:");
      expect(defaults.innerCards.length).toBeGreaterThanOrEqual(2);

      const overrideDoc = {
        id: `page_${slug}`,
        slug,
        title: "Override Legal",
        status: "published",
        scheduledFor: null,
        seo: { seoTitle: "", seoDescription: "" },
        updatedAt: new Date().toISOString(),
        draftSections: [],
        sections: [
          {
            id: "hero-1",
            type: "hero",
            title: "Hero",
            isVisible: true,
            order: 1,
            config: {
              sectionEyebrow: "Effective Date: December 1, 2026",
              innerCards: [
                {
                  id: "custom_clause_1",
                  tag: "01",
                  title: "Custom Clause Heading",
                  description: "Custom admin-edited legal clause body.",
                },
              ],
            },
          },
        ],
      } as unknown as PageDocument;

      const resolved = resolveInnerPageCopy(overrideDoc, slug, baseSettings);
      expect(resolved.sectionEyebrow).toBe("Effective Date: December 1, 2026");
      expect(resolved.innerCards).toHaveLength(1);
      expect(resolved.innerCards[0].title).toBe("Custom Clause Heading");
    }
  });

  it("ensures mt-light-surface is present on legal pages and blog/[slug]", () => {
    const routes = [
      "src/app/(website)/privacy-policy/page.tsx",
      "src/app/(website)/terms-of-service/page.tsx",
      "src/app/(website)/cookie-policy/page.tsx",
      "src/app/(website)/blog/[slug]/page.tsx",
    ];
    for (const rel of routes) {
      const src = readRouteSource(rel);
      expect(src).toContain("mt-light-surface");
    }
  });
});
