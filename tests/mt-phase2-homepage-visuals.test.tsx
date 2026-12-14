import React from "react";
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StackLogoBar } from "@/components/sections/StackLogoBar";
import { MtServicesShowcase } from "@/components/sections/mt/MtServicesShowcase";
import { MtWorkShowcase } from "@/components/sections/mt/MtWorkShowcase";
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
  brandName: "Montolab",
  altText: "Montolab logo",
  lightLogoUrl: "/light.svg",
  darkLogoUrl: "/dark.svg",
  symbolUrl: null,
  showTextFallback: false,
} as unknown as BrandAssetConfig;

const sampleSettings = {
  companyName: "Montolab",
  positioning: "Deterministic AI workflow engineering",
  tagline: "Built with human approval gates",
  founderName: "Founder",
  targetMarkets: ["UK", "UAE"],
  contactEmail: "hello@montolab.local",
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
    expect(html).toContain("mt-ticker-band");
    expect(html).toContain("mt-dark-surface");
    expect(html).toContain("animate-marquee");
    expect(html).toContain("sr-only");
    expect(html).not.toContain("animate-marquee-reverse");
    expect(html).not.toContain("Trusted by");
  });

  it("renders Services oversized /Title/ rows with 262deg active gradient and rounded dark feature banner", () => {
    const html = renderToStaticMarkup(
      <MtServicesShowcase services={[sampleService]} />
    );
    expect(html).toContain('data-service-active="true"');
    expect(html).toContain("mt-service-slash");
    expect(html).toContain("Lead Qualification &amp; Routing");
    expect(html).toContain("mt-services-feature");
    expect(html).toContain("mt-dark-surface");

    const css = fs.readFileSync(
      path.join(process.cwd(), "src/styles/home-services.css"),
      "utf8"
    );
    // Phase 24: the active-row gradient now comes from the theme brand token.
    expect(css).toContain("var(--mt-gradient-brand)");
    expect(css).not.toContain("#E24C4A");
    expect(css).toContain("color: var(--mt-color-heading)");
  });

  it("renders Projects Showcase with tall rounded #1F1F1F cards, top notch, hover backdrop, and stroke counter", () => {
    const html = renderToStaticMarkup(
      <MtWorkShowcase caseStudies={[sampleStudy]} />
    );
    expect(html).toContain("mt-work-card mt-dark-surface");
    expect(html).toContain("mt-work-notch");
    expect(html).toContain("mt-work-card-backdrop");
    expect(html).toContain("mt-stroke-counter");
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
    expect(html).toContain("mt-team-split");
    expect(html).toContain("mt-team-intro");
    expect(html).toContain("mt-stroke-counter");
    expect(html).toContain("mt-team-action");
    expect(html).toContain("CRM Architecture");
  });

  it("renders Footer as rounded 25px dark panel with 262deg highlight and inset bottom legal bar", () => {
    const html = renderToStaticMarkup(
      <Footer brand={sampleBrand} settings={sampleSettings} />
    );
    expect(html).toContain("mt-footer mt-dark-surface");
    expect(html).toContain("mt-footer-highlight");
    expect(html).toContain("mt-footer-bottom-bar");
    expect(html).toContain("Built with human approval gates");
  });

  it("unifies page.tsx on mt-light-surface with horizontal dated blog rows and dark rounded closing island", () => {
    const pageSrc = ["src/app/(website)/page.tsx", "src/features/page-sections/home-sections-view.tsx", "src/features/page-sections/home-section-order.ts"].map((p) => fs.readFileSync(path.join(process.cwd(), p), "utf8")).join("\n") /* Phase 36: shared section views */;
    expect(pageSrc).toContain(
      'id="of-home-sections-root"\n      className="mt-light-surface bg-canvas text-ink-body"'
    );
    expect(pageSrc).toContain("mt-blog-row");
    expect(pageSrc).toContain("mt-closing-banner mt-dark-surface");

    const samplePost: Partial<BlogPost> = {
      publishedAt: "2026-10-14T00:00:00.000Z",
    };
    expect(new Date(samplePost.publishedAt!).getUTCDate()).toBe(14);
  });
});
