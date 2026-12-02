import React from "react";
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AnimatedStrokeCounter } from "@/components/animations/AnimatedStrokeCounter";
import { SoaleWorkShowcase } from "@/components/sections/soale/SoaleWorkShowcase";
import { HomeTeamPreview } from "@/components/sections/HomeTeamPreview";
import { PinnedHero } from "@/components/sections/PinnedHero";
import { SoaleSectionHeader } from "@/components/ui/soale";
import type { CaseStudyItem, TeamMember } from "@/types/content";

const read = (rel: string) =>
  fs.readFileSync(path.join(process.cwd(), rel), "utf8");

describe("Phase 1 — Reference Motion, Sticky Header, Drawers & Counters", () => {
  it("applies progressive heading reveal [data-reveal='heading'] with SSR/focus-visible safety", () => {
    const css = read("src/styles/globals.css");
    expect(css).toContain('html[data-motion="ready"] [data-reveal="heading"]:not(.in)');
    expect(css).toContain("clip-path: inset(0 -4% 100% -4%)");
    expect(css).toContain("[data-reveal=\"heading\"].in");
    expect(css).toContain("html[data-motion=\"ready\"] [data-reveal]:not(.in):focus-within");

    const heroHtml = renderToStaticMarkup(
      <PinnedHero headlineOverride="Progressive headline" />
    );
    expect(heroHtml).toContain('data-reveal="heading"');

    const sectionHeaderHtml = renderToStaticMarkup(
      <SoaleSectionHeader eyebrow="Eyebrow" title="Section heading" />
    );
    expect(sectionHeaderHtml).toContain('data-reveal="heading"');
  });

  it("renders outlined stroke counters with exact published CMS counts and zero fabricated claims", () => {
    const counterHtml = renderToStaticMarkup(
      <AnimatedStrokeCounter value={3} label="Published blueprints" />
    );
    expect(counterHtml).toContain('data-counter-target="3"');
    expect(counterHtml).toContain("3 Published blueprints");
    expect(counterHtml).toContain(">03<");

    const study = {
      id: "cs-1",
      slug: "study-1",
      title: "Workflow Study",
      workType: "concept_demo",
      industry: "Services",
      businessType: "Agency",
      problemSummary: "Problem",
      proposedAutomation: "Automation",
      automatedWorkflowAfter: ["Step 1", "Step 2"],
      relatedServiceSlugs: ["lead-management"],
      technologiesUsed: ["HubSpot"],
      projectDuration: null,
    } as CaseStudyItem;

    const workHtml = renderToStaticMarkup(
      <SoaleWorkShowcase caseStudies={[study, { ...study, id: "cs-2", slug: "study-2" }]} />
    );
    expect(workHtml).toContain('data-counter-target="2"');
    expect(workHtml).toContain("Published blueprints");
    expect(workHtml).not.toContain("Completed projects");

    const member: TeamMember = {
      id: "m1",
      name: "Alex",
      role: "Architect",
      isFounder: true,
      bio: "Bio",
      focusAreas: [],
      regionsServed: [],
      avatarUrl: null,
      linkedinUrl: null,
      order: 1,
      isPublished: true,
    };
    const teamHtml = renderToStaticMarkup(
      <HomeTeamPreview
        members={[member, { ...member, id: "m2", isPublished: false }]}
      />
    );
    expect(teamHtml).toContain('data-counter-target="1"');
    expect(teamHtml).toContain("Published specialist");
  });

  it("wires sticky header scroll transition, active dark nav pill, dark dropdown, and animated drawers", () => {
    const navSrc = read("src/components/layout/Navbar.tsx");
    expect(navSrc).toContain("data-scrolled={scrolled ? \"true\" : \"false\"}");
    expect(navSrc).toContain("data-active={groupActive ? \"true\" : undefined}");

    const navCss = read("src/styles/neuros-nav-drawers.css");
    expect(navCss).toContain('.of-floating-header.neuros-reference-header[data-scrolled="true"] .of-floating-bar');
    expect(navCss).toContain("0 5px 23px 4px rgba(0, 0, 0, 0.101)");
    expect(navCss).toContain('.of-floating-header.neuros-reference-header .of-nav-item[data-active="true"]');
    expect(navCss).toContain("neuros-drawer-from-right");
    expect(navCss).toContain("neuros-drawer-from-left");
    expect(navCss).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("renders Neuros vertical pill back-to-top button with reduced-motion and theme-scale respect", () => {
    const barSrc = read("src/components/animations/ScrollProgressBar.tsx");
    expect(barSrc).toContain("neuros-back-to-top");
    expect(barSrc).toContain("Scroll back to top");
    expect(barSrc).toContain('prefersReduced || motionDisabled ? "auto" : "smooth"');
  });
});
