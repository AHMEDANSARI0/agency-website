import React from "react";
import Link from "next/link";
import "@/styles/neuros-home-intro.css";
import "@/styles/neuros-home-blog.css";
import {
  ArrowUpRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  Layers,
  Lock,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import {
  getCachedPageBySlug,
  getCachedPublishedBlogPosts,
  getCachedPublishedCaseStudies,
  getCachedPublishedFaqs,
  getCachedPublishedServices,
  getCachedPublishedTeamMembers,
  getCachedPublishedTestimonials,
  getCachedServicePillars,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { Container } from "@/components/ui/Container";
import {
  SoaleArrowButton,
  SoaleCard,
  SoaleChip,
  SoaleEyebrow,
  SoaleSectionHeader,
} from "@/components/ui/soale";
import { PinnedHero } from "@/components/sections/PinnedHero";
import { HomeTeamPreview } from "@/components/sections/HomeTeamPreview";
import {
  LazyBeforeAfterWorkflowCompare,
  LazyHomeAutomationLabPreview,
  LazyIntegrationEcosystemVisualizer,
  LazySoaleFaqAccordion,
  LazySoalePricingSection,
  LazySoaleProcessSection,
} from "@/components/sections/LazyClientIslands";
import { SoaleEditorialProof } from "@/components/sections/soale/SoaleEditorialProof";
import { SoaleServicesShowcase } from "@/components/sections/soale/SoaleServicesShowcase";
import { SoaleWorkShowcase } from "@/components/sections/soale/SoaleWorkShowcase";
import {
  NeurosAboutSplitSection,
  NeurosFeatureBannerSection,
  NeurosHomeBlogSection,
  NeurosPartnerAndShowcase,
} from "@/components/sections/neuros/NeurosHomeSections";
import {
  NEUROS_HOME_SECTION_DEFAULTS,
  resolveCapabilityColumns,
  resolveHomeTitle,
  resolvePartnerItems,
} from "@/features/home/neuros-home-defaults";
import { resolvePricingConfig } from "@/features/pricing/default-pricing";
import { parseSafeMarkdown } from "@/features/blog/markdown";
import { getCanonicalSiteUrl } from "@/features/seo/json-ld";
import { buildHomeAbsoluteTitle } from "@/lib/seo/title";
import type { PageSectionBlock, PageSectionType } from "@/types/content";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  const [homePage, settings] = await Promise.all([
    getCachedPageBySlug("home"),
    getCachedSiteSettings(),
  ]);
  const baseUrl = getCanonicalSiteUrl();
  const homeTitle = buildHomeAbsoluteTitle(
    homePage?.seo?.seoTitle,
    settings.companyName,
    settings.positioning
  );

  const homeDescription =
    homePage?.seo?.seoDescription ||
    "AI workflows that answer every lead, update your CRM, and support US, UK, and Canadian service teams with human approval gates.";
  const ogTitle = homePage?.seo?.ogTitle?.trim() || homeTitle;
  const ogDescription = homePage?.seo?.ogDescription?.trim() || homeDescription;
  const ogImage =
    homePage?.seo?.ogImageUrl?.trim() || `${baseUrl}/opengraph-image`;

  return {
    title: {
      absolute: homeTitle,
    },
    description: homeDescription,
    alternates: {
      canonical: homePage?.seo?.canonicalUrl || baseUrl,
    },
    openGraph: {
      title: ogTitle,
      description: ogDescription,
      url: homePage?.seo?.canonicalUrl || baseUrl,
      type: "website",
      images: [{ url: ogImage, width: 1200, height: 630, alt: ogTitle }],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description: ogDescription,
      images: [ogImage],
    },
    robots: homePage?.seo?.noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true },
  };
}

const OUTCOME_BENTO_CARDS = [
  {
    code: "Outcome 01",
    tag: "Faster Replies",
    title: "Every new lead answered & added to your CRM in minutes",
    href: "/services/lead-management",
  },
  {
    code: "Outcome 02",
    tag: "Safe AI Replies",
    title: "Helpful answers from your own policies — human sign-off on the rest",
    href: "/services/ai-customer-support",
  },
  {
    code: "Outcome 03",
    tag: "Less Busywork",
    title: "Stop copy-pasting the same client details across five tools",
    href: "/services/workflow-automation",
  },
];

const CLIENT_PROFILES = [
  {
    id: "service-businesses",
    badge: "Segment 01",
    title: "Service Businesses & Clinics",
    summary:
      "Capture urgent enquiries 24/7, qualify job or appointment scope automatically, and eliminate missed after-hours calls.",
    outcomes: [
      "Instant enquiry response & booking handoff",
      "Structured job/intake details before staff call back",
      "Automated follow-up reminders so warm leads never stall",
    ],
    icon: Briefcase,
    href: "/solutions#service-businesses",
  },
  {
    id: "consultants",
    badge: "Segment 02",
    title: "Consultants & Advisory Practices",
    summary:
      "Protect senior billable hours by automating discovery qualification, pre-call research briefs, and client onboarding checklists.",
    outcomes: [
      "Pre-call context brief delivered to Slack/WhatsApp",
      "Policy-grounded answers to routine scope questions",
      "1-click client folder & kickoff task provisioning",
    ],
    icon: Users,
    href: "/solutions#consultants",
  },
  {
    id: "agencies",
    badge: "Segment 03",
    title: "Boutique & Growing Agencies",
    summary:
      "Standardize client intake, CRM pipeline hygiene, workspace setup, and recurring operational status digests without hiring extra admin.",
    outcomes: [
      "Zero manual re-entry between CRM, Notion & Slack",
      "Consistent onboarding experience on every new retainer",
      "Clear operational visibility across active accounts",
    ],
    icon: Layers,
    href: "/solutions#agencies",
  },
];

const GOVERNANCE_CARDS = [
  {
    code: "Guardrail 01",
    title: "Deterministic Validation First",
    summary:
      "Every payload passes strict schema validation, spam filtering, and idempotency checks before touching your CRM or triggering AI.",
    chip: "Zod + Atomic SQL Persistence",
    icon: Database,
  },
  {
    code: "Guardrail 02",
    title: "Bounded AI + Human Approval",
    summary:
      "AI never invents discounts, legal commitments, or unapproved policies. High-judgment decisions pause cleanly for one-click team approval.",
    chip: "Human-in-the-Loop Gates",
    icon: Lock,
  },
  {
    code: "Guardrail 03",
    title: "100% Client IP & Repo Handover",
    summary:
      "You retain complete ownership of your workflows, code, prompts, and plain-English runbooks — zero black-box vendor lock-in.",
    chip: "Full Admin Ownership",
    icon: Cpu,
  },
];

const CANONICAL_HOME_TYPES: PageSectionType[] = [
  "hero",
  "trust_strip",
  "problems_outcomes",
  "flagship_systems",
  "interactive_demos_preview",
  "case_studies_highlight",
  "how_it_works",
  "faq_section",
  "cta_banner",
];

const LEGACY_SIX_SECTION_TYPES = [
  "hero",
  "flagship_systems",
  "interactive_demos_preview",
  "case_studies_highlight",
  "how_it_works",
  "cta_banner",
];

function normalizeHomeSections(
  rawSections?: PageSectionBlock[]
): PageSectionBlock[] {
  if (!rawSections || rawSections.length === 0) {
    return CANONICAL_HOME_TYPES.map((type, idx) => ({
      id: `default_${type}`,
      type,
      title: type,
      isVisible: true,
      order: idx + 1,
      config: {},
    }));
  }

  const sortedRaw = [...rawSections].sort((a, b) => a.order - b.order);
  const isLegacySixSeed =
    sortedRaw.length === 6 &&
    sortedRaw.every((sec, idx) => sec.type === LEGACY_SIX_SECTION_TYPES[idx]);

  if (isLegacySixSeed) {
    const byType = new Map(sortedRaw.map((sec) => [sec.type, sec]));
    return CANONICAL_HOME_TYPES.map((type, idx) => {
      const existing = byType.get(type);
      if (existing) {
        return { ...existing, order: idx + 1 };
      }
      return {
        id: `default_${type}`,
        type,
        title: type,
        isVisible: true,
        order: idx + 1,
        config: {},
      };
    }).filter((s) => s.isVisible);
  }

  return sortedRaw.filter((s) => s.isVisible);
}

export default async function HomePage() {
  const [settings, homePage] = await Promise.all([
    getCachedSiteSettings(),
    getCachedPageBySlug("home"),
  ]);

  const orderedSections = normalizeHomeSections(homePage?.sections);
  const allDefinedTypes = new Set(
    (homePage?.sections ?? []).map((s) => s.type)
  );
  const visibleTypes = new Set(orderedSections.map((s) => s.type));

  const [
    pillars,
    services,
    caseStudies,
    blogPosts,
    faqs,
    testimonials,
    team,
  ] = await Promise.all([
    getCachedServicePillars(),
    getCachedPublishedServices(),
    visibleTypes.has("case_studies_highlight")
      ? getCachedPublishedCaseStudies()
      : Promise.resolve([]),
    visibleTypes.has("insights_preview") || visibleTypes.has("faq_section")
      ? getCachedPublishedBlogPosts()
      : Promise.resolve([]),
    visibleTypes.has("faq_section")
      ? getCachedPublishedFaqs()
      : Promise.resolve([]),
    visibleTypes.has("testimonials") || visibleTypes.has("founder_intro")
      ? getCachedPublishedTestimonials()
      : Promise.resolve([]),
    visibleTypes.has("case_studies_highlight") ||
    visibleTypes.has("founder_intro") ||
    visibleTypes.has("testimonials") ||
    visibleTypes.has("team_preview") ||
    visibleTypes.has("how_it_works")
      ? getCachedPublishedTeamMembers()
      : Promise.resolve([]),
  ]);

  const founder = team.find((m) => m.isFounder) ?? team[0];
  const pricingConfig = resolvePricingConfig(settings);
  const hasFounderIntroVisible = visibleTypes.has("founder_intro");
  const hasStandaloneCtaVisible = visibleTypes.has("cta_banner");

  return (
    <div
      id="of-home-sections-root"
      className="neuros-light-surface bg-canvas text-ink-body"
    >
      {orderedSections.map((section) => {
        const rendered = (() => {
          switch (section.type) {
            /* 1. NEUROS HOME 3 HERO */
            case "hero": {
              const heroTitle = resolveHomeTitle(
                section,
                "hero",
                NEUROS_HOME_SECTION_DEFAULTS.hero.title
              );
              const legacySub =
                "AI workflows that answer every lead, update your CRM and alert your team, with a person approving the important steps.";
              const heroSub =
                !section.subtitle?.trim() ||
                section.subtitle.trim() === legacySub
                  ? NEUROS_HOME_SECTION_DEFAULTS.hero.subtitle
                  : section.subtitle;
              const rawCtaLabel =
                typeof section.config?.ctaLabel === "string"
                  ? section.config.ctaLabel.trim()
                  : "";
              const secCtaLabel =
                !rawCtaLabel || rawCtaLabel === "Book a free workflow review"
                  ? NEUROS_HOME_SECTION_DEFAULTS.hero.ctaLabel
                  : rawCtaLabel;
              const rawCtaHref =
                typeof section.config?.ctaHref === "string"
                  ? section.config.ctaHref.trim()
                  : "";
              const secCtaHref =
                !rawCtaHref || rawCtaHref === "/contact?intent=call"
                  ? NEUROS_HOME_SECTION_DEFAULTS.hero.ctaHref
                  : rawCtaHref;
              const rawSecLabel =
                typeof section.config?.secondaryCtaLabel === "string" &&
                section.config.secondaryCtaLabel.trim()
                  ? section.config.secondaryCtaLabel.trim()
                  : settings.secondaryCtaLabel === "See live demo"
                    ? NEUROS_HOME_SECTION_DEFAULTS.hero.videoPillLabel
                    : settings.secondaryCtaLabel;

              const trustSec = orderedSections.find(
                (s) => s.type === "trust_strip"
              );
              const heroPartners = trustSec
                ? resolvePartnerItems(trustSec.config ?? {})
                : undefined;

              return (
                <div className="mx-auto max-w-[1840px] px-3 pb-2 pt-2 sm:px-6 sm:pt-3">
                  <PinnedHero
                    companyName={settings.companyName}
                    tagline={settings.tagline}
                    primaryCtaLabel={secCtaLabel}
                    primaryCtaHref={secCtaHref}
                    secondaryCtaLabel={rawSecLabel}
                    secondaryCtaHref={settings.secondaryCtaHref}
                    headlineOverride={heroTitle}
                    subtitleOverride={heroSub}
                    partnerItems={heroPartners}
                    heroCanvas={
                      section.config?.heroCanvas as
                        | Record<string, unknown>
                        | undefined
                    }
                  />
                </div>
              );
            }

            /* 2. FULL-BLEED MARQUEE RIBBON + 3-COL BENTO */
            case "trust_strip": {
              const cfg = section.config ?? {};
              const marqueeTitle = resolveHomeTitle(
                section,
                "trust_strip",
                NEUROS_HOME_SECTION_DEFAULTS.trust_strip.title
              );
              return (
                <section
                  key={section.id}
                  className="neuros-light-surface pb-8 pt-2 sm:pb-12 sm:pt-4"
                >
                  <div className="mx-auto max-w-[1380px] px-4 sm:px-6">
                    <NeurosPartnerAndShowcase
                      partners={resolvePartnerItems(cfg)}
                      showPartnerRow={!visibleTypes.has("hero")}
                      marqueeText={marqueeTitle}
                      marqueeImageUrl={
                        typeof cfg.marqueeImageUrl === "string"
                          ? cfg.marqueeImageUrl
                          : undefined
                      }
                      showBentoGrid={cfg.showBentoGrid !== false}
                      bentoLeftImageUrl={
                        typeof cfg.bentoLeftImageUrl === "string"
                          ? cfg.bentoLeftImageUrl
                          : undefined
                      }
                      bentoCenterImageUrl={
                        typeof cfg.bentoCenterImageUrl === "string"
                          ? cfg.bentoCenterImageUrl
                          : undefined
                      }
                      centerBrandLabel={
                        typeof cfg.centerBrandLabel === "string"
                          ? cfg.centerBrandLabel
                          : undefined
                      }
                      videoCtaLabel={
                        typeof cfg.videoCtaLabel === "string" &&
                        cfg.videoCtaLabel.trim()
                          ? cfg.videoCtaLabel
                          : NEUROS_HOME_SECTION_DEFAULTS.trust_strip
                              .videoCtaLabel
                      }
                      videoCtaHref={
                        typeof cfg.videoCtaHref === "string" &&
                        cfg.videoCtaHref.trim()
                          ? cfg.videoCtaHref
                          : NEUROS_HOME_SECTION_DEFAULTS.trust_strip.videoCtaHref
                      }
                      stat1Value={
                        typeof cfg.stat1Value === "string" &&
                        cfg.stat1Value.trim()
                          ? cfg.stat1Value
                          : NEUROS_HOME_SECTION_DEFAULTS.trust_strip.stat1Value
                      }
                      stat1Label={
                        typeof cfg.stat1Label === "string" &&
                        cfg.stat1Label.trim()
                          ? cfg.stat1Label
                          : NEUROS_HOME_SECTION_DEFAULTS.trust_strip.stat1Label
                      }
                      stat2Value={
                        typeof cfg.stat2Value === "string" &&
                        cfg.stat2Value.trim()
                          ? cfg.stat2Value
                          : NEUROS_HOME_SECTION_DEFAULTS.trust_strip.stat2Value
                      }
                      stat2Label={
                        typeof cfg.stat2Label === "string" &&
                        cfg.stat2Label.trim()
                          ? cfg.stat2Label
                          : NEUROS_HOME_SECTION_DEFAULTS.trust_strip.stat2Label
                      }
                      watermarkLabel={
                        typeof cfg.watermarkLabel === "string"
                          ? cfg.watermarkLabel
                          : undefined
                      }
                      settings={settings}
                    />
                  </div>
                </section>
              );
            }

            /* 3. / ABOUT / EDITORIAL SPLIT + 4-COL CAPABILITIES */
            case "problems_outcomes": {
              const cfg = section.config ?? {};
              const rawProbTitle = section.title?.trim() || "";
              const aboutTitle =
                !rawProbTitle ||
                rawProbTitle === "problems_outcomes" ||
                rawProbTitle ===
                  "Replace repetitive work with measurable outcomes" ||
                rawProbTitle.startsWith("Why Teams Switch") ||
                rawProbTitle.includes("Common Bottlenecks")
                  ? NEUROS_HOME_SECTION_DEFAULTS.about.title
                  : section.title;
              const legacyProbSub =
                "See how everyday lead response, follow-up, and client intake bottlenecks become clear, reliable systems.";
              const p1 =
                !section.subtitle?.trim() ||
                section.subtitle.trim() === legacyProbSub ||
                section.subtitle.includes("manual work")
                  ? NEUROS_HOME_SECTION_DEFAULTS.about.paragraph1
                  : section.subtitle;
              const p2 =
                typeof cfg.secondParagraph === "string"
                  ? cfg.secondParagraph
                  : NEUROS_HOME_SECTION_DEFAULTS.about.paragraph2;
              return (
                <section
                  key={section.id}
                  id="outcomes"
                  className="neuros-intro-area neuros-light-surface py-16 sm:py-24"
                >
                  <Container>
                    <NeurosAboutSplitSection
                      badgeLabel={
                        typeof cfg.badgeLabel === "string" &&
                        cfg.badgeLabel.trim()
                          ? cfg.badgeLabel
                          : NEUROS_HOME_SECTION_DEFAULTS.about.badgeLabel
                      }
                      title={aboutTitle}
                      paragraph1={p1}
                      paragraph2={p2}
                      ctaLabel={
                        typeof cfg.ctaLabel === "string" && cfg.ctaLabel.trim()
                          ? cfg.ctaLabel
                          : NEUROS_HOME_SECTION_DEFAULTS.about.ctaLabel ||
                            settings.primaryCtaLabel
                      }
                      ctaHref={
                        typeof cfg.ctaHref === "string" && cfg.ctaHref.trim()
                          ? cfg.ctaHref
                          : NEUROS_HOME_SECTION_DEFAULTS.about.ctaHref ||
                            settings.primaryCtaHref
                      }
                      integrationsHeading={
                        typeof cfg.integrationsHeading === "string"
                          ? cfg.integrationsHeading
                          : undefined
                      }
                      companyName={settings.companyName}
                      capabilities={resolveCapabilityColumns(
                        cfg,
                        pillars,
                        services,
                        settings
                      )}
                    />
                    {cfg.showOutcomeCards === true && (
                      <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-3">
                        {OUTCOME_BENTO_CARDS.map((card) => (
                          <Link
                            key={card.code}
                            href={card.href}
                            className="rounded-2xl border border-line bg-surface-card p-5 text-sm font-medium text-ink-heading"
                          >
                            {card.title}
                          </Link>
                        ))}
                      </div>
                    )}
                    {cfg.showWorkflowCompare === true && (
                      <LazyBeforeAfterWorkflowCompare className="mt-14" />
                    )}
                  </Container>
                </section>
              );
            }

            /* 6. / PROJECTS / ROUNDED #1F1F1F DARK ISLAND */
            case "case_studies_highlight": {
              const cfg = section.config ?? {};
              const workTitle = resolveHomeTitle(
                section,
                "case_studies_highlight",
                NEUROS_HOME_SECTION_DEFAULTS.projects.title
              );
              const legacyWorkSub =
                "Explore honest concept architectures and direct founder-led delivery standards.";
              const workSub =
                !section.subtitle?.trim() ||
                section.subtitle.trim() === legacyWorkSub
                  ? NEUROS_HOME_SECTION_DEFAULTS.projects.subtitle
                  : section.subtitle;
              return (
                <section
                  key={section.id}
                  id="work"
                  className="py-6 sm:py-10"
                >
                  <div className="mx-auto max-w-[1840px] px-3 sm:px-6">
                    <SoaleWorkShowcase
                      variant="neuros-home"
                      caseStudies={caseStudies}
                      title={workTitle}
                      description={workSub}
                      eyebrow={
                        typeof cfg.badgeLabel === "string"
                          ? cfg.badgeLabel
                          : undefined
                      }
                      ctaLabel={
                        typeof cfg.ctaLabel === "string"
                          ? cfg.ctaLabel
                          : undefined
                      }
                      ctaHref={
                        typeof cfg.ctaHref === "string" ? cfg.ctaHref : undefined
                      }
                      counterValueOverride={
                        typeof cfg.counterValue === "number"
                          ? cfg.counterValue
                          : NEUROS_HOME_SECTION_DEFAULTS.projects.counterValue
                      }
                      counterLabelOverride={
                        typeof cfg.counterLabel === "string"
                          ? cfg.counterLabel
                          : NEUROS_HOME_SECTION_DEFAULTS.projects.counterLabel
                      }
                      hoverImageUrl={
                        typeof cfg.hoverImageUrl === "string"
                          ? cfg.hoverImageUrl
                          : undefined
                      }
                    />
                  </div>
                </section>
              );
            }

            /* 4. / SERVICES / LIGHT ROUNDED ISLAND + 01 /TITLE/ GRADIENT SLASH LIST */
            case "flagship_systems": {
              const cfg = section.config ?? {};
              const srvTitle = resolveHomeTitle(
                section,
                "flagship_systems",
                NEUROS_HOME_SECTION_DEFAULTS.services.title
              );
              const legacySrvSub =
                "Start with the workflow bottleneck costing your team the most time, or explore all 8 specialized systems.";
              const srvSub =
                !section.subtitle?.trim() ||
                section.subtitle.trim() === legacySrvSub
                  ? ""
                  : section.subtitle;
              return (
                <section
                  key={section.id}
                  id="capabilities"
                  className="py-6 sm:py-10"
                >
                  <div className="mx-auto max-w-[1840px] px-3 sm:px-6">
                    <SoaleServicesShowcase
                      variant="neuros-home"
                      services={services}
                      title={srvTitle}
                      description={srvSub}
                      eyebrow={
                        typeof cfg.badgeLabel === "string"
                          ? cfg.badgeLabel
                          : NEUROS_HOME_SECTION_DEFAULTS.services.badgeLabel
                      }
                      ctaLabel={
                        typeof cfg.ctaLabel === "string"
                          ? cfg.ctaLabel
                          : NEUROS_HOME_SECTION_DEFAULTS.services.ctaLabel
                      }
                      ctaHref={
                        typeof cfg.ctaHref === "string"
                          ? cfg.ctaHref
                          : NEUROS_HOME_SECTION_DEFAULTS.services.ctaHref
                      }
                      showFeatureCallout={
                        !visibleTypes.has("interactive_demos_preview")
                      }
                    />
                  </div>
                </section>
              );
            }

          /* 6. COMPLEMENTARY 5 PRACTICE PILLARS ARCHITECTURAL MATRIX */
          case "services_overview":
            return (
              <section
                key={section.id}
                id="pillars"
                className="bg-canvas-tertiary/35 py-20 sm:py-24"
              >
                <Container>
                  <SoaleSectionHeader
                    align="split"
                    eyebrow="5 Architectural Pillars"
                    title={section.title?.trim() && section.title !== section.type ? section.title : "Modular capabilities designed to compound as your operations grow."}
                    description={section.subtitle?.trim() || "Adopt a single workflow first or connect sales intelligence, customer experience, operations, analytics, and custom AI systems over time."}
                    action={
                      <SoaleArrowButton href="/services#pillars" variant="surface">
                        Full Capabilities Matrix
                      </SoaleArrowButton>
                    }
                  />

                  <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-5">
                    {pillars.map((pillar, idx) => (
                      <div
                        key={pillar.id}
                        style={{ "--d": idx } as React.CSSProperties}
                      >
                        <SoaleCard motionId={"app-(website)-page.tsx:2" + ":" + String(pillar.id)}
                          interactive
                          className="flex h-full flex-col justify-between p-5"
                        >
                          <div>
                            <span className="font-mono text-xs font-semibold text-primary">
                              Pillar 0{pillar.number}
                            </span>
                            <h3 className="mt-2 text-base font-semibold leading-snug text-ink-heading">
                              {pillar.name}
                            </h3>
                            <p className="mt-2 text-xs leading-relaxed text-ink-body">
                              {pillar.shortSummary}
                            </p>
                          </div>

                          <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-3.5">
                            {pillar.capabilities.slice(0, 2).map((cap) => (
                              <span
                                key={cap}
                                className="rounded-lg bg-surface-muted px-2.5 py-1 text-[0.7rem] font-medium text-ink-heading"
                              >
                                {cap}
                              </span>
                            ))}
                          </div>
                        </SoaleCard>
                      </div>
                    ))}
                  </div>
                </Container>
              </section>
            );

          /* 5. FULL-WIDTH 3D NEURAL BANNER (+ OPTIONAL SANDBOX WIDGET) */
          case "interactive_demos_preview": {
            const cfg = section.config ?? {};
            const bannerHeading = resolveHomeTitle(
              section,
              "interactive_demos_preview",
              NEUROS_HOME_SECTION_DEFAULTS.featureBanner.title
            );
            const legacyDemoSub =
              "Test deterministic scoring and edge-case escalation right in your browser before booking a review.";
            const bannerCaption =
              !section.subtitle?.trim() ||
              section.subtitle.trim() === legacyDemoSub
                ? NEUROS_HOME_SECTION_DEFAULTS.featureBanner.subtitle
                : section.subtitle;
            return (
              <section
                key={section.id}
                id="live-sandbox"
                className="py-6 sm:py-10"
              >
                <div className="mx-auto max-w-[1840px] px-3 sm:px-6">
                  <NeurosFeatureBannerSection
                    title={bannerHeading}
                    subtitle={bannerCaption}
                    bannerImageUrl={
                      typeof cfg.bannerImageUrl === "string"
                        ? cfg.bannerImageUrl
                        : undefined
                    }
                    ctaLabel={
                      typeof cfg.ctaLabel === "string"
                        ? cfg.ctaLabel
                        : NEUROS_HOME_SECTION_DEFAULTS.featureBanner.ctaLabel
                    }
                    ctaHref={
                      typeof cfg.ctaHref === "string"
                        ? cfg.ctaHref
                        : NEUROS_HOME_SECTION_DEFAULTS.featureBanner.ctaHref
                    }
                  />
                </div>
                {cfg.showSandboxWidget === true && (
                  <Container className="mt-12">
                    <LazyHomeAutomationLabPreview />
                  </Container>
                )}
              </section>
            );
          }

          /* 8. CONNECTED INTEGRATION ECOSYSTEM VISUALIZER */
          case "workflow_demo":
            return (
              <section
                key={section.id}
                id="ecosystem"
                className="bg-canvas-tertiary/45 py-20 sm:py-28"
              >
                <Container>
                  <SoaleSectionHeader
                    align="split"
                    eyebrow="Connected Orchestration"
                    title={section.title?.trim() && section.title !== section.type ? section.title : "One reliable operational core across your CRM, inbox, and databases."}
                    description={section.subtitle?.trim() || "Click any operational domain below to inspect how Montolab synchronizes events with signed webhooks, duplicate locks, and audit logs."}
                    action={
                      <SoaleArrowButton href="/solutions" variant="surface">
                        Industry Playbooks
                      </SoaleArrowButton>
                    }
                  />
                  <LazyIntegrationEcosystemVisualizer className="mt-12" />
                </Container>
              </section>
            );

          /* 7. TEAM SHOWCASE (OR 4-PHASE PROCESS WHEN CONFIGURED) */
          case "how_it_works": {
            const cfg = section.config ?? {};
            const useTeamShowcase =
              !allDefinedTypes.has("team_preview") &&
              cfg.displayMode !== "process";
            if (useTeamShowcase) {
              if (!team.length) return null;
              const rawTeamTitle = section.title?.trim() || "";
              const teamHeading =
                !rawTeamTitle ||
                rawTeamTitle === "how_it_works" ||
                rawTeamTitle === "4-Phase Delivery Process" ||
                rawTeamTitle === "Four-Phase Delivery Process" ||
                rawTeamTitle === "How We Scope, Build, and Hand Over"
                  ? NEUROS_HOME_SECTION_DEFAULTS.team.title
                  : section.title;
              return (
                <section
                  key={section.id}
                  id="team-preview"
                  className="neuros-light-surface bg-canvas py-16 sm:py-24"
                >
                  <Container>
                    <HomeTeamPreview
                      variant="neuros-home"
                      members={team}
                      title={teamHeading}
                      eyebrow={
                        typeof cfg.badgeLabel === "string"
                          ? cfg.badgeLabel
                          : NEUROS_HOME_SECTION_DEFAULTS.team.badgeLabel
                      }
                      ctaLabel={
                        typeof cfg.ctaLabel === "string"
                          ? cfg.ctaLabel
                          : NEUROS_HOME_SECTION_DEFAULTS.team.ctaLabel
                      }
                      ctaHref={
                        typeof cfg.ctaHref === "string"
                          ? cfg.ctaHref
                          : NEUROS_HOME_SECTION_DEFAULTS.team.ctaHref
                      }
                      counterValueOverride={
                        typeof cfg.counterValue === "number"
                          ? cfg.counterValue
                          : NEUROS_HOME_SECTION_DEFAULTS.team.counterValue
                      }
                      counterLabelOverride={
                        typeof cfg.counterLabel === "string"
                          ? cfg.counterLabel
                          : NEUROS_HOME_SECTION_DEFAULTS.team.counterLabel
                      }
                      description={
                        !section.subtitle?.trim() ||
                        section.subtitle.includes("Written scope before kickoff") ||
                        section.subtitle.includes("Every system is scoped")
                          ? undefined
                          : section.subtitle
                      }
                    />
                  </Container>
                </section>
              );
            }
            return (
              <section
                key={section.id}
                id="process"
                className="py-16 sm:py-24 lg:py-28"
              >
                <Container>
                  <LazySoaleProcessSection
                    title={section.title === section.type ? undefined : section.title}
                    description={section.subtitle}
                  />

                  {!visibleTypes.has("roi_framing") && (
                    <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border border-line-subtle bg-surface-card/75 px-6 py-5 backdrop-blur-md sm:flex-row sm:items-center">
                      <div>
                        <p className="font-mono text-[11px] uppercase tracking-wider text-primary">
                          Transparent Fixed-Scope Engagement
                        </p>
                        <p className="mt-1 text-sm text-ink-body">
                          {pricingConfig.statusBannerText} — written deliverables, human approval gates, and 100% client code ownership.
                        </p>
                      </div>
                      <SoaleArrowButton href="/pricing" variant="surface" size="sm">
                        View Pricing &amp; Scopes
                      </SoaleArrowButton>
                    </div>
                  )}
                </Container>
              </section>
            );
          }

          /* 10. WHO WE HELP — 3-COLUMN SOALE BENTO CARDS */
          case "industry_use_cases":
            return (
              <section
                key={section.id}
                id="solutions-fit"
                className="bg-canvas-tertiary/40 py-20 sm:py-28"
              >
                <Container>
                  <SoaleSectionHeader
                    align="split"
                    eyebrow="Who We Partner With"
                    title={section.title?.trim() && section.title !== section.type ? section.title : "Tailored for high-touch teams where responsiveness drives revenue."}
                    description={section.subtitle?.trim() || "Whether you run a multi-location service business, an advisory practice, or a boutique agency, we design around your exact daily workflow."}
                    action={
                      <SoaleArrowButton href="/solutions" variant="outline">
                        Explore Solutions
                      </SoaleArrowButton>
                    }
                  />

                  <div className="mt-12 grid grid-cols-1 gap-7 lg:grid-cols-3">
                    {CLIENT_PROFILES.map((profile, idx) => {
                      const Icon = profile.icon;
                      return (
                        <div
                          key={profile.id}
                          style={{ "--d": idx } as React.CSSProperties}
                        >
                          <SoaleCard motionId={"app-(website)-page.tsx:3" + ":" + String(profile.id)}
                            interactive
                            className="flex h-full flex-col justify-between p-6 sm:p-7"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-3">
                                <span className="grid h-11 w-11 place-items-center rounded-[15px] bg-accent-subtle text-primary">
                                  <Icon className="h-5 w-5" />
                                </span>
                                <SoaleChip>{profile.badge}</SoaleChip>
                              </div>

                              <h3 className="soale-h3 mt-5 text-ink-heading">
                                {profile.title}
                              </h3>
                              <p className="mt-2.5 text-sm leading-relaxed text-ink-body">
                                {profile.summary}
                              </p>

                              <ul className="mt-5 space-y-2 border-t border-line pt-4">
                                {profile.outcomes.map((item) => (
                                  <li
                                    key={item}
                                    className="flex items-start gap-2 text-xs leading-relaxed text-ink-body"
                                  >
                                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                                    <span>{item}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>

                            <div className="mt-6 border-t border-line pt-4">
                              <SoaleArrowButton
                                href={profile.href}
                                variant="surface"
                                size="sm"
                              >
                                View Playbook
                              </SoaleArrowButton>
                            </div>
                          </SoaleCard>
                        </div>
                      );
                    })}
                  </div>
                </Container>
              </section>
            );

          /* 11. ARCHITECTURE & GOVERNANCE GUARDRAILS BENTO */
          case "architecture_governance":
            return (
              <section
                key={section.id}
                id="architecture_governance"
                className="py-20 sm:py-28"
              >
                <Container>
                  <SoaleSectionHeader
                    align="center"
                    eyebrow="Safety, Governance & Ownership"
                    title={section.title?.trim() && section.title !== section.type ? section.title : "Reliability engineered in — never bolted on after launch."}
                    description={section.subtitle?.trim() || "Fragile no-code chains and unconstrained prompts create risk. Every Montolab system enforces deterministic schemas, human approval gates, and complete client ownership."}
                  />

                  <div className="mt-12 grid grid-cols-1 gap-7 lg:grid-cols-3">
                    {GOVERNANCE_CARDS.map((card, idx) => {
                      const Icon = card.icon;
                      return (
                        <div
                          key={card.code}
                          style={{ "--d": idx } as React.CSSProperties}
                        >
                          <SoaleCard motionId={"app-(website)-page.tsx:4" + ":" + String(card.code)} className="flex h-full flex-col justify-between p-6 sm:p-7">
                            <div>
                              <div className="flex items-center justify-between gap-3">
                                <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                                  {card.code}
                                </span>
                                <Icon className="h-5 w-5 text-primary" />
                              </div>
                              <h3 className="soale-h3 mt-4 text-ink-heading">
                                {card.title}
                              </h3>
                              <p className="mt-3 text-sm leading-relaxed text-ink-body">
                                {card.summary}
                              </p>
                            </div>

                            <div className="mt-6 border-t border-line pt-4">
                              <SoaleChip>
                                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                                {card.chip}
                              </SoaleChip>
                            </div>
                          </SoaleCard>
                        </div>
                      );
                    })}
                  </div>
                </Container>
              </section>
            );

          /* 12. SOALE 4-TIER CUSTOM-SCOPED / COMING SOON PRICING ARCHITECTURE */
          case "roi_framing":
            return (
              <section
                key={section.id}
                id="roi_framing"
                className="bg-canvas-tertiary/45 py-20 sm:py-28 lg:py-32"
              >
                <Container>
                  <LazySoalePricingSection pricing={pricingConfig} />
                </Container>
              </section>
            );

          /* 13. EDITORIAL PROOF / PRINCIPAL ARCHITECTURE SHOWCASE */
          case "founder_intro":
            return (
              <section
                key={section.id}
                id="leadership"
                className="py-20 sm:py-28"
              >
                <Container>
                  <SoaleEditorialProof
                    testimonials={testimonials}
                    founder={founder}
                    companyName={settings.companyName}
                  />
                </Container>
              </section>
            );

          case "testimonials":
            if (hasFounderIntroVisible || testimonials.length === 0) {
              return null;
            }
            return (
              <section
                key={section.id}
                id="testimonials"
                className="py-20 sm:py-28"
              >
                <Container>
                  <SoaleEditorialProof
                    testimonials={testimonials}
                    founder={founder}
                    companyName={settings.companyName}
                  />
                </Container>
              </section>
            );

          case "team_preview":
            return team.length > 0 ? (
              <section key={section.id} id="team-preview" className="neuros-light-surface bg-canvas py-20 sm:py-28">
                <Container><HomeTeamPreview members={team} title={section.title === section.type ? undefined : section.title} description={section.subtitle} /></Container>
              </section>
            ) : null;

          /* 14. EDITORIAL INSIGHTS & ENGINEERING GUIDES */
          case "insights_preview":
            return (
              <section
                key={section.id}
                id="insights"
                className="neuros-blog-area neuros-light-surface py-20 sm:py-28"
              >
                <Container>
                  <SoaleSectionHeader
                    align="split"
                    eyebrow="Engineering Insights & Guides"
                    title={section.title?.trim() && section.title !== section.type ? section.title : "Practical playbooks on deterministic workflows, CRM hygiene, and AI safety."}
                    description={section.subtitle?.trim() || "Actionable architecture notes written for founders, operations leads, and technical decision-makers."}
                    action={
                      <SoaleArrowButton href="/blog" variant="outline">
                        Read All Articles
                      </SoaleArrowButton>
                    }
                  />

                  <div className="neuros-blog-list">
                    {blogPosts.slice(0, 3).map((post, idx) => {
                      const parsedDate = post.publishedAt
                        ? new Date(post.publishedAt)
                        : null;
                      const validDate =
                        parsedDate && !Number.isNaN(parsedDate.getTime())
                          ? parsedDate
                          : null;
                      const dayLabel = validDate
                        ? String(validDate.getUTCDate()).padStart(2, "0")
                        : `0${idx + 1}`;
                      const monthYearLabel = validDate
                        ? validDate.toLocaleDateString("en-US", {
                            month: "short",
                            year: "numeric",
                            timeZone: "UTC",
                          })
                        : "Guide";

                      return (
                        <article
                          key={post.id}
                          className="neuros-blog-row"
                          data-reveal="card"
                          data-stagger-index={idx}
                          data-card-motion-id={
                            "app-(website)-page.tsx:5:" + String(post.id)
                          }
                        >
                          <div className="neuros-blog-date">
                            <span className="neuros-blog-day">{dayLabel}</span>
                            <span className="neuros-blog-month">
                              {monthYearLabel}
                            </span>
                          </div>

                          <div>
                            <div className="neuros-blog-meta">
                              <span className="neuros-blog-category">
                                / {post.category} /
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock
                                  aria-hidden="true"
                                  className="h-3 w-3 text-primary"
                                />
                                {post.readingTimeMinutes} min read
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <BookOpen
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5 text-primary"
                                />
                                {post.authorName}
                              </span>
                            </div>

                            <h3 className="neuros-blog-title">
                              <Link href={`/blog/${post.slug}`}>
                                {post.title}
                              </Link>
                            </h3>
                            <p className="neuros-blog-excerpt">
                              {post.excerpt}
                            </p>
                          </div>

                          <div>
                            <Link
                              href={`/blog/${post.slug}`}
                              className="neuros-blog-cta"
                            >
                              <span>Read guide</span>
                              <span
                                className="neuros-blog-cta-circle"
                                aria-hidden="true"
                              >
                                <ArrowUpRight />
                              </span>
                            </Link>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </Container>
              </section>
            );

          /* 9. 5 PLAIN-ENGLISH FAQS + FINAL REVIEW CTA */
          /* 8. / BLOG / DATED EDITORIAL ROWS (OR FAQ ACCORDION WHEN CONFIGURED) */
          case "faq_section": {
            const cfg = section.config ?? {};
            const useBlogShowcase =
              !allDefinedTypes.has("insights_preview") &&
              cfg.displayMode !== "faq";
            if (useBlogShowcase) {
              const rawBlogTitle = section.title?.trim() || "";
              const blogHeading =
                !rawBlogTitle ||
                rawBlogTitle === "faq_section" ||
                rawBlogTitle === "Common Questions" ||
                rawBlogTitle === "Frequently Asked Questions" ||
                rawBlogTitle ===
                  "Insights on practical AI systems & intelligent operations"
                  ? NEUROS_HOME_SECTION_DEFAULTS.blog.title
                  : section.title;
              return (
                <section
                  key={section.id}
                  id="insights"
                  className="neuros-light-surface py-6 sm:py-10"
                >
                  <div className="mx-auto max-w-[1840px] px-3 sm:px-6">
                    <NeurosHomeBlogSection
                      posts={blogPosts}
                      badgeLabel={
                        typeof cfg.badgeLabel === "string" &&
                        cfg.badgeLabel.trim()
                          ? cfg.badgeLabel
                          : NEUROS_HOME_SECTION_DEFAULTS.blog.badgeLabel
                      }
                      title={blogHeading}
                      ctaLabel={
                        typeof cfg.ctaLabel === "string" && cfg.ctaLabel.trim()
                          ? cfg.ctaLabel
                          : NEUROS_HOME_SECTION_DEFAULTS.blog.ctaLabel
                      }
                      ctaHref={
                        typeof cfg.ctaHref === "string" && cfg.ctaHref.trim()
                          ? cfg.ctaHref
                          : NEUROS_HOME_SECTION_DEFAULTS.blog.ctaHref
                      }
                    />
                  </div>
                </section>
              );
            }
            return (
              <section
                key={section.id}
                id="faq"
                className="bg-canvas-tertiary/40 py-20 sm:py-24 lg:py-28"
              >
                <Container>
                  <LazySoaleFaqAccordion
                    faqs={faqs.slice(0, 5)}
                    contactEmail={settings.contactEmail}
                    title={section.title === section.type ? undefined : section.title}
                    description={section.subtitle}
                  />

                  {!hasStandaloneCtaVisible && (
                    <div
                      data-card-motion-id="home-faq-cta"
                      data-scroll-card=""
                      className="soale-horizon-card neuros-closing-banner neuros-dark-surface mt-14 rounded-[25px] px-5 py-12 text-center sm:mt-16 sm:px-12 sm:py-18"
                    >
                      <div className="relative z-10 mx-auto max-w-2xl">
                        <SoaleEyebrow className="mb-4">
                          Free 25-Minute Workflow Review
                        </SoaleEyebrow>
                        <h2 className="soale-h2 text-ink-heading">
                          Start with one bottleneck. Leave with a written plan.
                        </h2>
                        <p className="mx-auto mt-4 max-w-[54ch] text-sm leading-relaxed text-ink-body sm:text-base">
                          Show us where leads, inbox replies, or handoffs slow
                          your team down. You get a plain-English scope — zero
                          obligation.
                        </p>

                        <div className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row sm:flex-wrap">
                          <SoaleArrowButton
                            href={settings.primaryCtaHref}
                            variant="secondary"
                          >
                            {settings.primaryCtaLabel}
                          </SoaleArrowButton>
                          <SoaleArrowButton
                            href={settings.secondaryCtaHref}
                            variant="outline"
                          >
                            {settings.secondaryCtaLabel}
                          </SoaleArrowButton>
                        </div>

                        <p className="mt-4 text-xs text-ink-muted">
                          {settings.supportHours} · 100% Client-Owned Systems
                        </p>
                      </div>

                      <div aria-hidden="true" className="soale-horizon-beam" />
                    </div>
                  )}
                </Container>
              </section>
            );
          }

          /* 9. OPTIONAL STANDALONE CLOSING BANNER (toggleable in Admin; Neuros Home 3 uses Footer CTA) */
          case "cta_banner": {
            if (section.config?.showStandaloneCta !== true) {
              return null;
            }
            const bannerTitle =
              section.title?.trim() ||
              "Start with one bottleneck. Leave with a clear, written automation plan.";
            const bannerSub =
              section.subtitle?.trim() ||
              "Walk us through where enquiries, support threads, or handoffs slow your team down. You will receive honest architectural guidance — whether we build together or not.";
            const bannerCtaLabel =
              typeof section.config?.ctaLabel === "string" &&
              section.config.ctaLabel.trim()
                ? section.config.ctaLabel.trim()
                : settings.primaryCtaLabel;
            const bannerCtaHref =
              typeof section.config?.ctaHref === "string" &&
              section.config.ctaHref.trim()
                ? section.config.ctaHref.trim()
                : settings.primaryCtaHref;

            return (
              <section
                key={section.id}
                aria-label="Schedule a discovery call"
                className="py-14 sm:py-22"
              >
                <Container>
                  <div
                    data-card-motion-id="home-standalone-cta"
                    data-scroll-card=""
                    className="soale-horizon-card neuros-closing-banner neuros-dark-surface rounded-[25px] px-5 py-12 text-center sm:px-12 sm:py-20"
                  >
                    <div className="relative z-10 mx-auto max-w-3xl">
                      <SoaleEyebrow className="mb-5">
                        Ready When Your Team Is
                      </SoaleEyebrow>
                      <h2
                        data-ve-title=""
                        className="soale-h1 text-ink-heading"
                      >
                        {bannerTitle}
                      </h2>
                      <p
                        data-ve-subtitle=""
                        className="soale-lead mx-auto mt-5 text-ink-body"
                      >
                        {bannerSub}
                      </p>

                      <div className="mt-9 flex flex-col items-center justify-center gap-3.5 sm:flex-row sm:flex-wrap sm:gap-4">
                        <SoaleArrowButton
                          href={bannerCtaHref}
                          variant="secondary"
                        >
                          {bannerCtaLabel}
                        </SoaleArrowButton>
                        <SoaleArrowButton
                          href={settings.secondaryCtaHref}
                          variant="outline"
                        >
                          {settings.secondaryCtaLabel}
                        </SoaleArrowButton>
                      </div>

                      <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 font-mono text-xs text-ink-muted">
                        <span>{settings.supportHours}</span>
                        <span>·</span>
                        <span>100% Client-Owned Systems</span>
                        <span>·</span>
                        <Link
                          href="/faq"
                          className="text-primary underline-offset-4 hover:underline"
                        >
                          Read Buyer FAQs
                        </Link>
                      </div>
                    </div>

                    <div aria-hidden="true" className="soale-horizon-beam" />
                  </div>
                </Container>
              </section>
            );
          }

          /* 17. CUSTOM ADMIN RICH TEXT BLOCK */
          case "rich_text": {
            const markdown =
              typeof section.config?.markdown === "string"
                ? section.config.markdown
                : "";
            const blocks = parseSafeMarkdown(markdown);
            return (
              <section key={section.id} className="py-14 sm:py-18">
                <Container>
                  <SoaleCard motionId="app-(website)-page.tsx:6" className="mx-auto max-w-4xl p-7 sm:p-10">
                    {section.title && (
                      <h2
                        data-ve-title=""
                        className="soale-h2 text-ink-heading"
                      >
                        {section.title}
                      </h2>
                    )}
                    {section.subtitle && (
                      <p data-ve-subtitle="" className="soale-lead mt-3">
                        {section.subtitle}
                      </p>
                    )}
                    <div className="mt-6 space-y-4 text-sm leading-relaxed text-ink-body">
                      {blocks.map((blk, i) =>
                        blk.type === "p" ? (
                          <p key={i}>{blk.text}</p>
                        ) : blk.type === "h2" || blk.type === "h3" ? (
                          <h3
                            key={i}
                            className="soale-h3 pt-2 text-ink-heading"
                          >
                            {blk.text}
                          </h3>
                        ) : blk.type === "ul" ? (
                          <ul
                            key={i}
                            className="list-disc space-y-1.5 pl-5 text-ink-body"
                          >
                            {blk.items.map((item, j) => (
                              <li key={j}>{item}</li>
                            ))}
                          </ul>
                        ) : blk.type === "blockquote" ? (
                          <blockquote
                            key={i}
                            className="border-l-2 border-primary/50 pl-4 italic text-ink-muted"
                          >
                            {blk.text}
                          </blockquote>
                        ) : null
                      )}
                    </div>
                  </SoaleCard>
                </Container>
              </section>
            );
          }

          default:
            return null;
        }
        })();

        if (!rendered) return null;
        return (
          <div
            key={section.id}
            data-ve-section-id={section.id}
            data-ve-section-type={section.type}
            data-of-theme-spacing={section.type === "hero" ? undefined : "true"}
          >
            {rendered}
          </div>
        );
      })}
    </div>
  );
}
