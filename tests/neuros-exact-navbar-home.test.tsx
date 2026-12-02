import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BrandMark } from "@/components/ui/BrandMark";
import { PinnedHero } from "@/components/sections/PinnedHero";
import {
  NeurosAboutSplitSection,
  NeurosFeatureBannerSection,
  NeurosHomeBlogSection,
  NeurosPartnerAndShowcase,
} from "@/components/sections/neuros/NeurosHomeSections";
import { SoaleServicesShowcase } from "@/components/sections/soale/SoaleServicesShowcase";
import { SoaleWorkShowcase } from "@/components/sections/soale/SoaleWorkShowcase";
import { Footer } from "@/components/layout/Footer";
import {
  buildNavbarCssVariables,
  resolveNavbarStyleSettings,
} from "@/features/admin/navbar-style-defaults";
import { DEFAULT_PARTNER_MARKS } from "@/features/home/neuros-home-defaults";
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

describe("Neuros Home 3 Exact Navbar & 100% Admin-Controlled Homepage", () => {
  it("resolves centered Neuros navbar CSS variables while keeping baseline defaults intact", () => {
    const style = resolveNavbarStyleSettings({
      headerLayout: "neuros_centered",
      logoMode: "symbol",
      showHomePill: true,
      homeLinkLabel: "Home",
      showSearchButton: true,
    });
    expect(style.topOffset).toBe(0);
    expect(style.headerLayout).toBe("neuros_centered");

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

  it("renders Neuros Hero with Line-1 inline pill, Watch Video pill, Discover CTA, and Admin overrides", () => {
    const html = renderToStaticMarkup(
      <PinnedHero
        headlineOverride="Admin Controlled Headline"
        subtitleOverride="Admin Controlled Subtitle"
        primaryCtaLabel="Discover"
        primaryCtaHref="/services"
        secondaryCtaLabel="Watch video"
        secondaryCtaHref="/demos"
        heroCanvas={{
          heroMediaUrl: "/images/neuros-crimson-ribbon.jpg",
          videoPillImageUrl: "/images/neuros-neural-core.jpg",
          videoPillLabel: "Custom Video Label",
          videoPillHref: "/case-studies",
          showWaveLines: true,
        }}
      />
    );
    expect(html).toContain("Admin Controlled Headline");
    expect(html).toContain("Admin Controlled Subtitle");
    expect(html).toContain("neuros-hero-line1-spacer");
    expect(html).toContain("neuros-hero-discover-btn");
    expect(html).toContain('href="/services"');
    expect(html).toContain("Custom Video Label");
    expect(html).toContain('href="/case-studies"');
    expect(html).toContain("/images/neuros-neural-core.jpg");
  });

  it("renders Partner Strip, Marquee Ribbon, and 3-Column Bento with 100% Admin-editable fields", () => {
    const html = renderToStaticMarkup(
      <NeurosPartnerAndShowcase
        partners={[
          ...DEFAULT_PARTNER_MARKS.slice(0, 5),
          { id: "custom-p", name: "ACME CORP", logoUrl: "/uploads/acme.svg" },
        ]}
        marqueeText="Admin Marquee Phrase"
        stat1Value="250+"
        stat1Label="Admin Metric One"
        stat2Value="99%"
        stat2Label="Admin Metric Two"
        centerBrandLabel="CUSTOM CORE"
        videoCtaLabel="Play Reel"
        videoCtaHref="/demos"
        watermarkLabel="CustomMark"
        settings={sampleSettings}
      />
    );
    expect(html).toContain("/uploads/acme.svg");
    expect(html).toContain("Admin Marquee Phrase");
    expect(html).toContain("Admin Metric One");
    expect(html).toContain("Admin Metric Two");
    expect(html).toContain("CUSTOM CORE");
    expect(html).toContain("Play Reel");
    expect(html).toContain("CustomMark");
  });

  it("renders / about / split, 3D Feature Banner, / services / island, / projects / dark island, / blog / rows, and Footer white cutout", () => {
    const aboutHtml = renderToStaticMarkup(
      <NeurosAboutSplitSection
        badgeLabel="/ custom-about /"
        title="Admin About Heading"
        paragraph1="Paragraph one from admin."
        paragraph2="Paragraph two from admin."
        ctaLabel="Read Story"
        ctaHref="/about"
        capabilities={[
          {
            id: "c1",
            tag: "01",
            title: "Custom Cap",
            description: "Custom Cap Desc",
          },
        ]}
      />
    );
    expect(aboutHtml).toContain("/ custom-about /");
    expect(aboutHtml).toContain("Admin About Heading");
    expect(aboutHtml).toContain("Custom Cap");

    const bannerHtml = renderToStaticMarkup(
      <NeurosFeatureBannerSection
        title="Admin Banner Title"
        subtitle="Admin Banner Caption"
        ctaLabel="Open Lab"
        ctaHref="/demos"
      />
    );
    expect(bannerHtml).toContain("Admin Banner Title");
    expect(bannerHtml).toContain("Admin Banner Caption");
    expect(bannerHtml).toContain("Open Lab");

    const srvHtml = renderToStaticMarkup(
      <SoaleServicesShowcase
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
    expect(srvHtml).not.toContain("neuros-services-feature");

    const workHtml = renderToStaticMarkup(
      <SoaleWorkShowcase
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
    expect(workHtml).toContain("neuros-work-area neuros-dark-surface");
    expect(workHtml).toContain("/ custom-projects /");
    expect(workHtml).toContain('data-counter-target="42"');
    expect(workHtml).toContain("Custom Blueprints");

    const blogHtml = renderToStaticMarkup(
      <NeurosHomeBlogSection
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
    expect(footerHtml).toContain("neuros-footer-bottom-bar");
    expect(footerHtml).toContain("© CustomBrand");
  });
});
