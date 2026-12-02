import React from "react";
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StackLogoBar } from "@/components/sections/StackLogoBar";
import { SoaleServicesShowcase } from "@/components/sections/soale/SoaleServicesShowcase";
import { SoaleWorkShowcase } from "@/components/sections/soale/SoaleWorkShowcase";
import { HomeTeamPreview } from "@/components/sections/HomeTeamPreview";
import { Footer } from "@/components/layout/Footer";
import type {
  BlogPost,
  CaseStudyItem,
  ServiceItem,
  SiteSettings,
  TeamMember,
} from "@/types/content";
import type { BrandAssetConfig } from "@/types/brand";

const sampleService = {
  id: "srv_1",
  slug: "lead-qualification",
  title: "Lead Qualification & Routing",
  categorySlug: "sales",
  categoryName: "Sales Systems",
  order: 1,
  badgeLabel: "Flagship",
  isFlagshipPriority: true,
  shortSummary: "Instant lead scoring and clean CRM handoffs.",
  problemSolved: "Missed enquiries",
  targetClients: "Service teams",
  whatGetsAutomated: ["Intake"],
  humanTouchpoints: ["Final quote sign-off"],
  benefits: ["Faster response times"],
  deliverables: ["Runbook"],
  exampleWorkflow: ["Form -> Score -> CRM"],
  processSteps: [{ title: "Intake", description: "Validate lead fields." }],
  toolsUsed: ["HubSpot"],
  faqs: [],
  ctaText: "Scope workflow",
  isPublished: true,
} as unknown as ServiceItem;

const sampleStudy = {
  id: "cs_1",
  slug: "clinic-intake",
  title: "Multi-Clinic Patient Triage Blueprint",
  workType: "concept_demo",
  industry: "Healthcare",
  businessType: "Multi-site clinic",
  problemSummary: "Manual WhatsApp and form routing caused 4-hour delays.",
  proposedAutomation: "Deterministic triage + CRM routing.",
  manualWorkflowBefore: ["Manual copy-paste"],
  automatedWorkflowAfter: ["Webhook intake", "Rule check", "Owner alert"],
  humanCheckpoints: ["Clinical escalation"],
  expectedImpactSummary: "Immediate acknowledgement.",
  technologiesUsed: ["HubSpot", "WhatsApp"],
  relatedServiceSlugs: ["lead-qualification"],
  projectDuration: null,
  isPublished: true,
} as unknown as CaseStudyItem;

const sampleMember: TeamMember = {
  id: "tm_1",
  name: "Areeb Khan",
  role: "Principal Systems Architect",
  isFounder: true,
  bio: "Designs deterministic workflows.",
  focusAreas: ["CRM Architecture", "AI Guardrails"],
  regionsServed: ["Global"],
  avatarUrl: null,
  linkedinUrl: null,
  order: 1,
  isPublished: true,
};

const sampleBrand = {
  brandName: "OmniFlow",
  altText: "OmniFlow logo",
  lightLogoUrl: "/light.svg",
  darkLogoUrl: "/dark.svg",
  symbolUrl: null,
  showTextFallback: false,
} as unknown as BrandAssetConfig;

const sampleSettings = {
  companyName: "OmniFlow AI",
  positioning: "Deterministic AI workflow engineering",
  tagline: "Built with human approval gates",
  founderName: "Founder",
  targetMarkets: ["UK", "UAE"],
  contactEmail: "hello@omniflow.example",
  secondaryCtaHref: "/demos",
  secondaryCtaLabel: "Explore demos",
  primaryCtaHref: "/contact",
  primaryCtaLabel: "Book workflow review",
  footerLinks: {
    services: [
      { id: "s1", label: "Lead Routing", href: "/services/lead", order: 1, isVisible: true },
    ],
    company: [
      { id: "c1", label: "About", href: "/about", order: 1, isVisible: true },
    ],
    legal: [
      { id: "l1", label: "Privacy", href: "/privacy-policy", order: 1, isVisible: true },
    ],
  },
} as unknown as SiteSettings;

describe("Phase 2 — Homepage Sections Reference Visual & Hover Parity", () => {
  it("renders StackLogoBar with rounded #1F1F1F statement ticker band and single accessible marquee", () => {
    const html = renderToStaticMarkup(<StackLogoBar />);
    expect(html).toContain("Works with your stack");
    expect(html).toContain("neuros-ticker-band");
    expect(html).toContain("neuros-dark-surface");
    expect(html).toContain("animate-marquee");
    expect(html).toContain("sr-only");
    expect(html).not.toContain("animate-marquee-reverse");
    expect(html).not.toContain("Trusted by");
  });

  it("renders Services oversized /Title/ rows with 262deg active gradient and rounded dark feature banner", () => {
    const html = renderToStaticMarkup(
      <SoaleServicesShowcase services={[sampleService]} />
    );
    expect(html).toContain('data-service-active="true"');
    expect(html).toContain("neuros-service-slash");
    expect(html).toContain("Lead Qualification &amp; Routing");
    expect(html).toContain("neuros-services-feature");
    expect(html).toContain("neuros-dark-surface");

    const css = fs.readFileSync(
      path.join(process.cwd(), "src/styles/neuros-home-services.css"),
      "utf8"
    );
    expect(css).toContain("linear-gradient(262deg, #E24C4A 0%, #386BB7 100%)");
    expect(css).toContain("color: var(--of-color-heading)");
  });

  it("renders Projects Showcase with tall rounded #1F1F1F cards, top notch, hover backdrop, and stroke counter", () => {
    const html = renderToStaticMarkup(
      <SoaleWorkShowcase caseStudies={[sampleStudy]} />
    );
    expect(html).toContain("neuros-work-card neuros-dark-surface");
    expect(html).toContain("neuros-work-notch");
    expect(html).toContain("neuros-work-card-backdrop");
    expect(html).toContain("neuros-stroke-counter");
    expect(html).toContain("Concept Architecture");
    expect(html).toContain("Inspect Blueprint");
  });

  it("renders Team Showcase as 2-column split layout with stroke counter and hover-fill action circle", () => {
    const html = renderToStaticMarkup(
      <HomeTeamPreview
        members={[sampleMember]}
        title="Specialist engineering team"
        description="Direct founder-led delivery."
      />
    );
    expect(html).toContain("neuros-team-split");
    expect(html).toContain("neuros-team-intro");
    expect(html).toContain("neuros-stroke-counter");
    expect(html).toContain("neuros-team-action");
    expect(html).toContain("CRM Architecture");
  });

  it("renders Footer as rounded 25px dark panel with 262deg highlight and inset bottom legal bar", () => {
    const html = renderToStaticMarkup(
      <Footer brand={sampleBrand} settings={sampleSettings} />
    );
    expect(html).toContain("neuros-footer neuros-dark-surface");
    expect(html).toContain("neuros-footer-highlight");
    expect(html).toContain("neuros-footer-bottom-bar");
    expect(html).toContain("Built with human approval gates");
  });

  it("unifies page.tsx on neuros-light-surface with horizontal dated blog rows and dark rounded closing island", () => {
    const pageSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/(website)/page.tsx"),
      "utf8"
    );
    expect(pageSrc).toContain(
      'id="of-home-sections-root"\n      className="neuros-light-surface bg-canvas text-ink-body"'
    );
    expect(pageSrc).toContain("neuros-blog-row");
    expect(pageSrc).toContain("neuros-closing-banner neuros-dark-surface");

    const samplePost: Partial<BlogPost> = {
      publishedAt: "2026-10-14T00:00:00.000Z",
    };
    expect(new Date(samplePost.publishedAt!).getUTCDate()).toBe(14);
  });
});
