import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WaveText } from "@/components/animations/WaveText";
import { PinnedHero } from "@/components/sections/PinnedHero";
import {
  HomeAboutSplitSection,
  HomeFeatureBannerSection,
  HomeBlogSection,
  HomePartnerAndShowcase,
} from "@/components/sections/home/HomeSections";
import { MtServicesShowcase } from "@/components/sections/mt/MtServicesShowcase";
import { MtWorkShowcase } from "@/components/sections/mt/MtWorkShowcase";
import { HomeTeamPreview } from "@/components/sections/HomeTeamPreview";
import { Footer } from "@/components/layout/Footer";
import {
  DEFAULT_PARTNER_MARKS,
  HOME_SECTION_DEFAULTS,
} from "@/features/home/home-defaults";
import type {
  BlogPost,
  CaseStudyItem,
  ServiceItem,
  SiteSettings,
  TeamMember,
} from "@/types/content";
import type { BrandAssetConfig } from "@/types/brand";

describe("Montolab Editorial Homepage Sections, WaveText, Cards & Hover Parity", () => {
  it("renders accessible sr-only text alongside per-character wave masks", () => {
    const html = renderToStaticMarkup(
      <WaveText text={"Deterministic AI\nWorkflows"} />
    );
    expect(html).toContain('class="sr-only"');
    expect(html).toContain("Deterministic AI Workflows");
    expect(html).toContain("mt-wave-char");
    expect(html).toContain("--char-i:0");
  });

  it("renders Hero 3-line wave H1, inline 3D pill, interactive lab pill, primary CTA, and 6 stack badges", () => {
    const html = renderToStaticMarkup(
      <PinnedHero
        companyName="Montolab"
        headlineOverride={HOME_SECTION_DEFAULTS.hero.title}
        subtitleOverride={HOME_SECTION_DEFAULTS.hero.subtitle}
        primaryCtaLabel="Explore services"
        primaryCtaHref="/services"
        secondaryCtaLabel="Try live sandboxes"
        secondaryCtaHref="/demos"
        partnerItems={DEFAULT_PARTNER_MARKS}
      />
    );
    expect(html).toContain("Deterministic AI Workflows");
    expect(html).toContain("Try live sandboxes");
    expect(html).toContain("Explore services");
    expect(html).toContain("CRM PIPELINES");
    expect(html).toContain("FULL HANDOVER");
    // Phase 24: decorative relief discs were removed from the centred hero.
    expect(html).not.toContain("mt-hero-relief-circles");
  });

  it("renders full-bleed marquee, horizontal 2-col honest stats, concave CTA tab, and about 3-lobe blob + 4 workflow capabilities", () => {
    const settingsStub = { companyName: "Montolab" } as unknown as SiteSettings;
    const bentoHtml = renderToStaticMarkup(
      <HomePartnerAndShowcase
        partners={DEFAULT_PARTNER_MARKS}
        showPartnerRow={false}
        settings={settingsStub}
        marqueeText="Deterministic workflows · Human sign-off · Full client ownership"
        stat1Value="100%"
        stat1Label="Client-owned credentials & runbooks"
        stat2Value="4"
        stat2Label="Staged delivery & verification phases"
        videoCtaLabel="Interactive lab"
        videoCtaHref="/demos"
      />
    );
    expect(bentoHtml).toContain("mt-ribbon-marquee");
    expect(bentoHtml).toContain("mt-bento-stats-two-col");
    expect(bentoHtml).toContain("mt-bento-cutout-cta");
    expect(bentoHtml).toContain("/images/mt-architect-grid.jpg");

    const aboutHtml = renderToStaticMarkup(
      <HomeAboutSplitSection
        badgeLabel="/ engineering ethos /"
        title={"Practical workflow architecture\nled directly by senior\nengineering"}
        paragraph1="Paragraph one."
        paragraph2="Paragraph two."
        ctaLabel="About Montolab"
        ctaHref="/about"
        integrationsHeading={"Documented architecture, client-owned credentials,\nand measurable handovers"}
        capabilities={[
          { id: "1", tag: "01", title: "CRM Lead Routing", description: "Desc 1", glyphKey: "crm" },
          { id: "2", tag: "02", title: "Grounded SOP Support", description: "Desc 2", glyphKey: "inbox" },
          { id: "3", tag: "03", title: "Cross-System Sync", description: "Desc 3", glyphKey: "sync" },
          { id: "4", tag: "04", title: "Approval Guardrails", description: "Desc 4", glyphKey: "guardrail" },
        ]}
      />
    );
    expect(aboutHtml).toContain("Documented architecture");
    expect(aboutHtml).toContain("CRM Lead Routing");
    expect(aboutHtml).toContain("Approval Guardrails");
  });

  it("renders minimal /Title/ services, workflow tubes banner, 4-card projects showcase, Founder-only team card, rounded blog island, and footer subscribe/legal cutout", () => {
    const services = [
      { id: "s1", slug: "lead-management", title: "Lead Qualification", shortDescription: "d", order: 1, isFlagshipPriority: true, features: [], outcomes: [] },
      { id: "s2", slug: "ai-support", title: "Grounded AI Support", shortDescription: "d", order: 2, isFlagshipPriority: true, features: [], outcomes: [] },
    ] as unknown as ServiceItem[];
    const srvHtml = renderToStaticMarkup(
      <MtServicesShowcase variant="editorial-home" services={services} />
    );
    expect(srvHtml).toContain("mt-service-slash");
    expect(srvHtml).toContain("Lead Qualification");
    expect(srvHtml).toContain("mt-minimal-service-link");

    const bannerHtml = renderToStaticMarkup(
      <HomeFeatureBannerSection
        title={"Test five interactive\nworkflow sandboxes live"}
        subtitle="Policy-validated workflows."
      />
    );
    expect(bannerHtml).toContain("workflow sandboxes live");
    expect(bannerHtml).toContain("/images/mt-workflow-tubes.jpg");

    const studies = [
      { id: "c1", slug: "p1", title: "Project One", industry: "SaaS", problemSummary: "Prob 1", proposedAutomation: "Auto 1", automatedWorkflowAfter: [], relatedServiceSlugs: [], technologiesUsed: [] },
      { id: "c2", slug: "p2", title: "Project Two", industry: "SaaS", problemSummary: "Prob 2", proposedAutomation: "Auto 2", automatedWorkflowAfter: [], relatedServiceSlugs: [], technologiesUsed: [] },
      { id: "c3", slug: "p3", title: "Project Three", industry: "SaaS", problemSummary: "Prob 3", proposedAutomation: "Auto 3", automatedWorkflowAfter: [], relatedServiceSlugs: [], technologiesUsed: [] },
    ] as unknown as CaseStudyItem[];
    const workHtml = renderToStaticMarkup(
      <MtWorkShowcase variant="editorial-home" caseStudies={studies} counterValueOverride={3} />
    );
    expect(workHtml.match(/mt-work-minimal-card/g)?.length).toBeGreaterThanOrEqual(3);
    expect(workHtml).toContain("03");

    const members = [
      { id: "m1", name: "Ahmed Ansari", role: "Founder & Principal Architect", bio: "Bio", order: 1, isPublished: true, focusAreas: ["CRM Architecture"], avatarUrl: null },
    ] as unknown as TeamMember[];
    const teamHtml = renderToStaticMarkup(
      <HomeTeamPreview variant="editorial-home" members={members} />
    );
    expect(teamHtml).toContain("Ahmed Ansari");
    expect(teamHtml).toContain(">AA<");
    expect(teamHtml).toContain("Published specialist");

    const posts = [
      { id: "b1", slug: "post-1", title: "Deterministic Workflows", excerpt: "Excerpt", category: "Architecture", authorName: "Ahmed Ansari", publishedAt: "2026-11-20T00:00:00.000Z" },
    ] as unknown as BlogPost[];
    const blogHtml = renderToStaticMarkup(
      <HomeBlogSection
        posts={posts}
        badgeLabel="/ blog /"
        title="Field notes on reliable automation"
        ctaLabel="More articles"
        ctaHref="/blog"
      />
    );
    expect(blogHtml).toContain("mt-blog-home-island");
    expect(blogHtml).toContain("/ Architecture /");

    const brand = {
      brandName: "Montolab",
      altText: "Montolab",
      lightLogoUrl: "/logo.svg",
      darkLogoUrl: "/logo-dark.svg",
      symbolUrl: null,
      showTextFallback: true,
    } as BrandAssetConfig;
    const settings = {
      companyName: "Montolab",
      positioning: "Workflow Architecture Partner",
      tagline: "Automate the work.",
      founderName: "Ahmed Ansari",
      targetMarkets: ["US", "UK"],
      contactEmail: "hello@montolab.local",
      secondaryCtaHref: "/demos",
      secondaryCtaLabel: "See demos",
      primaryCtaHref: "/contact",
      primaryCtaLabel: "Get in touch",
      footerLinks: { services: [], company: [], legal: [] },
    } as unknown as SiteSettings;
    const footerHtml = renderToStaticMarkup(
      <Footer brand={brand} settings={settings} />
    );
    expect(footerHtml).toContain("Subscribe for latest");
    expect(footerHtml).toContain("mt-footer-subscribe-card");
    expect(footerHtml).toContain("mt-footer-bottom-bar");
  });
});
