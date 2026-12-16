import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BrandMark } from "@/components/ui/BrandMark";
import { HomeBlogSection } from "@/components/sections/home/HomeSections";
import { MtServicesShowcase } from "@/components/sections/mt/MtServicesShowcase";
import { MtWorkShowcase } from "@/components/sections/mt/MtWorkShowcase";
import { Footer } from "@/components/layout/Footer";
import {
  buildNavbarCssVariables,
  resolveNavbarStyleSettings,
} from "@/features/admin/navbar-style-defaults";
import type {
  BlogPost,
  CaseStudyItem,
  ServiceItem,
  SiteSettings,
} from "@/types/content";
import type { BrandAssetConfig } from "@/types/brand";

const sampleBrand: BrandAssetConfig = {
  brandName: "CustomBrand",
  tagline: "Custom AI",
  altText: "CustomBrand Logo",
  lightLogoUrl: null,
  darkLogoUrl: null,
  symbolUrl: null,
  faviconUrl: null,
  ogImageUrl: null,
  showTextFallback: true,
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const sampleSettings = {
  companyName: "CustomBrand",
  positioning: "Custom AI Operations",
  tagline: "Built with human approval gates",
  founderName: "Jane Doe",
  targetMarkets: ["US", "UK"],
  contactEmail: "hello@custombrand.example",
  supportHours: "Mon-Fri",
  primaryCtaLabel: "Get in touch",
  primaryCtaHref: "/contact",
  secondaryCtaLabel: "Watch video",
  secondaryCtaHref: "/demos",
  footerLinks: {
    services: [
      { id: "s1", label: "Lead Routing", href: "/services", order: 1, isVisible: true },
    ],
    company: [
      { id: "c1", label: "About", href: "/about", order: 1, isVisible: true },
    ],
    legal: [
      { id: "l1", label: "Privacy", href: "/privacy-policy", order: 1, isVisible: true },
    ],
  },
} as unknown as SiteSettings;

describe("Montolab Editorial Exact Navbar & 100% Admin-Controlled Homepage", () => {
  it("resolves centered Montolab navbar CSS variables while keeping baseline defaults intact", () => {
    const style = resolveNavbarStyleSettings({
      headerLayout: "centered_pill",
      logoMode: "symbol",
      showHomePill: true,
      homeLinkLabel: "Home",
      showSearchButton: true,
    });
    expect(style.topOffset).toBe(0);
    expect(style.headerLayout).toBe("centered_pill");

    const cssVars = buildNavbarCssVariables(style, true) as Record<string, string>;
    expect(cssVars["--nav-bar-radius"]).toBe("24px");
    expect(cssVars["--nav-bar-padding-x"]).toBe("28px");
  });

  it("renders BrandMark in symbol-only mode and honors custom uploaded symbol URL", () => {
    const defaultMark = renderToStaticMarkup(
      <BrandMark brand={sampleBrand} variant="symbol" />
    );
    expect(defaultMark).toContain("<svg");
    expect(defaultMark).not.toContain("CustomBrand</span>");

    const uploadedMark = renderToStaticMarkup(
      <BrandMark
        brand={{ ...sampleBrand, symbolUrl: "/uploads/custom-node.svg" }}
        variant="symbol"
      />
    );
    expect(uploadedMark).toContain("/uploads/custom-node.svg");
  });

  it("renders / services / island, / projects / dark island, / blog / rows, and Footer white cutout", () => {
    const srvHtml = renderToStaticMarkup(
      <MtServicesShowcase
        services={[
          {
            id: "s1",
            slug: "lead-management",
            title: "Lead Management",
            categoryName: "Sales",
            isFlagshipPriority: true,
            shortSummary: "Summary",
            benefits: [],
            processSteps: [],
            order: 1,
          } as unknown as ServiceItem,
        ]}
        eyebrow="/ custom-services /"
        title="Custom Services Heading"
        ctaLabel="All Services"
        ctaHref="/services"
        showFeatureCallout={false}
      />
    );
    expect(srvHtml).toContain("/ custom-services /");
    expect(srvHtml).toContain("Custom Services Heading");
    expect(srvHtml).not.toContain("mt-services-feature");

    const workHtml = renderToStaticMarkup(
      <MtWorkShowcase
        caseStudies={[
          {
            id: "w1",
            slug: "alpha",
            title: "Alpha Blueprint",
            workType: "concept_demo",
            industry: "Legal",
            businessType: "Firm",
            problemSummary: "Slow intake",
            proposedAutomation: "Fast intake",
            automatedWorkflowAfter: ["Intake"],
            relatedServiceSlugs: [],
            technologiesUsed: ["HubSpot"],
            projectDuration: null,
          } as unknown as CaseStudyItem,
        ]}
        eyebrow="/ custom-projects /"
        counterValueOverride={42}
        counterLabelOverride="Custom Blueprints"
      />
    );
    expect(workHtml).toContain("mt-work-area mt-dark-surface");
    expect(workHtml).toContain("/ custom-projects /");
    expect(workHtml).toContain('data-counter-target="42"');
    expect(workHtml).toContain("Custom Blueprints");

    const blogHtml = renderToStaticMarkup(
      <HomeBlogSection
        posts={[
          {
            id: "b1",
            slug: "ai-ops",
            title: "AI Operations Guide",
            excerpt: "Practical guide.",
            category: "Architecture",
            authorName: "Jane Doe",
            publishedAt: "2026-03-15T00:00:00.000Z",
            updatedAt: "2026-03-15T00:00:00.000Z",
          } as unknown as BlogPost,
        ]}
        badgeLabel="/ journal /"
        title="Latest Journal"
        ctaLabel="View Journal"
        ctaHref="/blog"
      />
    );
    expect(blogHtml).toContain("/ journal /");
    expect(blogHtml).toContain("15");
    expect(blogHtml).toContain("AI Operations Guide");

    const footerHtml = renderToStaticMarkup(
      <Footer brand={sampleBrand} settings={sampleSettings} />
    );
    expect(footerHtml).toContain("mt-footer-bottom-bar");
    expect(footerHtml).toContain("© CustomBrand");
  });
});
