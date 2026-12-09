import React from "react";
import Link from "next/link";
import "@/styles/home-intro.css";
import "@/styles/home-blog.css";
import { ArrowUpRight, BookOpen, Clock } from "lucide-react";
import type { Metadata } from "next";
import {
  getCachedPageBySlug,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { Container } from "@/components/ui/Container";
import {
  MtArrowButton,
  MtEyebrow,
  MtSectionHeader,
} from "@/components/ui/mt";
import { PinnedHero } from "@/components/sections/PinnedHero";
import { HomeTeamPreview } from "@/components/sections/HomeTeamPreview";
import {
  LazyBeforeAfterWorkflowCompare,
  LazyHomeAutomationLabPreview,
  LazyIntegrationEcosystemVisualizer,
  LazyMtFaqAccordion,
  LazyMtPricingSection,
  LazyMtProcessSection,
} from "@/components/sections/LazyClientIslands";
import { MtEditorialProof } from "@/components/sections/mt/MtEditorialProof";
import { MtServicesShowcase } from "@/components/sections/mt/MtServicesShowcase";
import { MtWorkShowcase } from "@/components/sections/mt/MtWorkShowcase";
import {
  HomeAboutSplitSection,
  HomeFeatureBannerSection,
  HomeBlogSection,
  HomePartnerAndShowcase,
} from "@/components/sections/home/HomeSections";
import {
  HomeClientProfilesSection,
  HomeFaqClosingBanner,
  HomeGovernanceSection,
  HomePillarsMatrixSection,
  HomeProcessPricingNote,
  HomeRichTextSection,
} from "@/components/sections/home/HomeEditorialBlocks";
import {
  HOME_SECTION_DEFAULTS,
  resolveCapabilityColumns,
} from "@/features/home/home-defaults";
import { loadHomeCollections } from "@/features/home/home-content";
import { buildHomeMetadata } from "@/features/home/home-metadata";
import {
  customSubtitleOr,
  customTitleOr,
  formatBlogRowDate,
  resolveBlogShowcaseProps,
  resolveFeatureBannerProps,
  resolveHeroProps,
  resolveServicesShowcaseProps,
  resolveStandaloneCtaContent,
  resolveTeamShowcaseProps,
  resolveTrustStripProps,
  resolveWorkShowcaseProps,
  resolveFaqHeadingProps,
} from "@/features/home/home-section-props";
import { OUTCOME_BENTO_CARDS } from "@/features/home/home-static-content";
import { resolvePricingConfig } from "@/features/pricing/default-pricing";
import type { PageSectionBlock, PageSectionType } from "@/types/content";
import { NeuralHomePage, shouldRenderNeuralHome } from "@/features/home-neural/home-variant-request";
import { toShowcaseCaseStudies, toShowcaseServices } from "@/features/home/showcase-props";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  return buildHomeMetadata();
}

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
  if (shouldRenderNeuralHome(settings)) return <NeuralHomePage settings={settings} />;

  const orderedSections = normalizeHomeSections(homePage?.sections);
  const allDefinedTypes = new Set(
    (homePage?.sections ?? []).map((s) => s.type)
  );
  const visibleTypes = new Set(orderedSections.map((s) => s.type));

  const { pillars, services, caseStudies, blogPosts, faqs, testimonials, team } =
    await loadHomeCollections({
      caseStudies: visibleTypes.has("case_studies_highlight"),
      blogPosts:
        visibleTypes.has("insights_preview") || visibleTypes.has("faq_section"),
      faqs: visibleTypes.has("faq_section"),
      testimonials:
        visibleTypes.has("testimonials") || visibleTypes.has("founder_intro"),
      team:
        visibleTypes.has("case_studies_highlight") ||
        visibleTypes.has("founder_intro") ||
        visibleTypes.has("testimonials") ||
        visibleTypes.has("team_preview") ||
        visibleTypes.has("how_it_works"),
    });

  const founder = team.find((m) => m.isFounder) ?? team[0];
  const pricingConfig = resolvePricingConfig(settings);
  const hasFounderIntroVisible = visibleTypes.has("founder_intro");
  const hasStandaloneCtaVisible = visibleTypes.has("cta_banner");

  return (
    <div
      id="of-home-sections-root"
      className="mt-light-surface bg-canvas text-ink-body"
    >
      {orderedSections.map((section) => {
        const rendered = (() => {
          switch (section.type) {
            /* 1. Montolab Editorial HERO */
            case "hero":
              return (
                <div className="mx-auto max-w-[1840px] px-3 pb-2 pt-2 sm:px-6 sm:pt-3">
                  <PinnedHero
                    {...resolveHeroProps(section, settings, orderedSections)}
                  />
                </div>
              );

            /* 2. FULL-BLEED MARQUEE RIBBON + 3-COL BENTO */
            case "trust_strip":
              return (
                <section
                  key={section.id}
                  className="mt-light-surface pb-8 pt-2 sm:pb-12 sm:pt-4"
                >
                  <div className="mx-auto max-w-[1380px] px-4 sm:px-6">
                    <HomePartnerAndShowcase
                      {...resolveTrustStripProps(section)}
                      showPartnerRow={!visibleTypes.has("hero")}
                      settings={settings}
                    />
                  </div>
                </section>
              );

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
                  ? HOME_SECTION_DEFAULTS.about.title
                  : section.title;
              const legacyProbSub =
                "See how everyday lead response, follow-up, and client intake bottlenecks become clear, reliable systems.";
              const p1 =
                !section.subtitle?.trim() ||
                section.subtitle.trim() === legacyProbSub ||
                section.subtitle.includes("manual work")
                  ? HOME_SECTION_DEFAULTS.about.paragraph1
                  : section.subtitle;
              const p2 =
                typeof cfg.secondParagraph === "string"
                  ? cfg.secondParagraph
                  : HOME_SECTION_DEFAULTS.about.paragraph2;
              return (
                <section
                  key={section.id}
                  id="outcomes"
                  className="mt-intro-area mt-light-surface py-16 sm:py-24"
                >
                  <Container>
                    <HomeAboutSplitSection
                      badgeLabel={
                        typeof cfg.badgeLabel === "string" &&
                        cfg.badgeLabel.trim()
                          ? cfg.badgeLabel
                          : HOME_SECTION_DEFAULTS.about.badgeLabel
                      }
                      title={aboutTitle}
                      paragraph1={p1}
                      paragraph2={p2}
                      ctaLabel={
                        typeof cfg.ctaLabel === "string" && cfg.ctaLabel.trim()
                          ? cfg.ctaLabel
                          : HOME_SECTION_DEFAULTS.about.ctaLabel ||
                            settings.primaryCtaLabel
                      }
                      ctaHref={
                        typeof cfg.ctaHref === "string" && cfg.ctaHref.trim()
                          ? cfg.ctaHref
                          : HOME_SECTION_DEFAULTS.about.ctaHref ||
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
            case "case_studies_highlight":
              return (
                <section
                  key={section.id}
                  id="work"
                  className="py-6 sm:py-10"
                >
                  <div className="mx-auto max-w-[1840px] px-3 sm:px-6">
                    <MtWorkShowcase
                      variant="editorial-home"
                      caseStudies={toShowcaseCaseStudies(caseStudies)}
                      {...resolveWorkShowcaseProps(section)}
                    />
                  </div>
                </section>
              );

            /* 4. / SERVICES / LIGHT ROUNDED ISLAND + 01 /TITLE/ GRADIENT SLASH LIST */
            case "flagship_systems":
              return (
                <section
                  key={section.id}
                  id="capabilities"
                  className="py-6 sm:py-10"
                >
                  <div className="mx-auto max-w-[1840px] px-3 sm:px-6">
                    <MtServicesShowcase
                      variant="editorial-home"
                      services={toShowcaseServices(services)}
                      {...resolveServicesShowcaseProps(section)}
                      showFeatureCallout={
                        !visibleTypes.has("interactive_demos_preview")
                      }
                    />
                  </div>
                </section>
              );

          /* 6. COMPLEMENTARY 5 PRACTICE PILLARS ARCHITECTURAL MATRIX */
          case "services_overview":
            return (
              <HomePillarsMatrixSection
                key={section.id}
                section={section}
                pillars={pillars}
              />
            );

          /* 5. FULL-WIDTH 3D NEURAL BANNER (+ OPTIONAL SANDBOX WIDGET) */
          case "interactive_demos_preview":
            return (
              <section
                key={section.id}
                id="live-sandbox"
                className="py-6 sm:py-10"
              >
                <div className="mx-auto max-w-[1840px] px-3 sm:px-6">
                  <HomeFeatureBannerSection
                    {...resolveFeatureBannerProps(section)}
                  />
                </div>
                {section.config?.showSandboxWidget === true && (
                  <Container className="mt-12">
                    <LazyHomeAutomationLabPreview />
                  </Container>
                )}
              </section>
            );

          /* 8. CONNECTED INTEGRATION ECOSYSTEM VISUALIZER */
          case "workflow_demo":
            return (
              <section
                key={section.id}
                id="ecosystem"
                className="bg-canvas-tertiary/45 py-20 sm:py-28"
              >
                <Container>
                  <MtSectionHeader
                    align="split"
                    eyebrow="Connected Orchestration"
                    title={customTitleOr(
                      section,
                      "One reliable operational core across your CRM, inbox, and databases."
                    )}
                    description={customSubtitleOr(
                      section,
                      "Click any operational domain below to inspect how Montolab synchronizes events with signed webhooks, duplicate locks, and audit logs."
                    )}
                    action={
                      <MtArrowButton href="/solutions" variant="surface">
                        Industry Playbooks
                      </MtArrowButton>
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
              return (
                <section
                  key={section.id}
                  id="team-preview"
                  className="mt-light-surface bg-canvas py-16 sm:py-24"
                >
                  <Container>
                    <HomeTeamPreview
                      variant="editorial-home"
                      members={team}
                      {...resolveTeamShowcaseProps(section)}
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
                  <LazyMtProcessSection
                    title={section.title === section.type ? undefined : section.title}
                    description={section.subtitle}
                  />

                  {!visibleTypes.has("roi_framing") && (
                    <HomeProcessPricingNote
                      statusBannerText={pricingConfig.statusBannerText}
                    />
                  )}
                </Container>
              </section>
            );
          }

          /* 10. WHO WE HELP — 3-COLUMN MONTOLAB BENTO CARDS */
          case "industry_use_cases":
            return <HomeClientProfilesSection key={section.id} section={section} />;

          /* 11. ARCHITECTURE & GOVERNANCE GUARDRAILS BENTO */
          case "architecture_governance":
            return <HomeGovernanceSection key={section.id} section={section} />;

          /* 12. MONTOLAB 4-TIER CUSTOM-SCOPED / COMING SOON PRICING ARCHITECTURE */
          case "roi_framing":
            return (
              <section
                key={section.id}
                id="roi_framing"
                className="bg-canvas-tertiary/45 py-20 sm:py-28 lg:py-32"
              >
                <Container>
                  <LazyMtPricingSection pricing={pricingConfig} />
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
                  <MtEditorialProof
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
                  <MtEditorialProof
                    testimonials={testimonials}
                    founder={founder}
                    companyName={settings.companyName}
                  />
                </Container>
              </section>
            );

          case "team_preview":
            return team.length > 0 ? (
              <section key={section.id} id="team-preview" className="mt-light-surface bg-canvas py-20 sm:py-28">
                <Container><HomeTeamPreview members={team} title={section.title === section.type ? undefined : section.title} description={section.subtitle} /></Container>
              </section>
            ) : null;

          /* 14. EDITORIAL INSIGHTS & ENGINEERING GUIDES */
          case "insights_preview":
            return (
              <section
                key={section.id}
                id="insights"
                className="mt-blog-area mt-light-surface py-20 sm:py-28"
              >
                <Container>
                  <MtSectionHeader
                    align="split"
                    eyebrow="Engineering Insights & Guides"
                    title={customTitleOr(
                      section,
                      "Practical playbooks on deterministic workflows, CRM hygiene, and AI safety."
                    )}
                    description={customSubtitleOr(
                      section,
                      "Actionable architecture notes written for founders, operations leads, and technical decision-makers."
                    )}
                    action={
                      <MtArrowButton href="/blog" variant="outline">
                        Read All Articles
                      </MtArrowButton>
                    }
                  />

                  <div className="mt-blog-list">
                    {blogPosts.slice(0, 3).map((post, idx) => {
                      const { dayLabel, monthYearLabel } = formatBlogRowDate(
                        post.publishedAt,
                        idx
                      );

                      return (
                        <article
                          key={post.id}
                          className="mt-blog-row"
                          data-reveal="card"
                          data-stagger-index={idx}
                          data-card-motion-id={
                            "app-(website)-page.tsx:5:" + String(post.id)
                          }
                        >
                          <div className="mt-blog-date">
                            <span className="mt-blog-day">{dayLabel}</span>
                            <span className="mt-blog-month">
                              {monthYearLabel}
                            </span>
                          </div>

                          <div>
                            <div className="mt-blog-meta">
                              <span className="mt-blog-category">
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

                            <h3 className="mt-blog-title">
                              <Link href={`/blog/${post.slug}`}>
                                {post.title}
                              </Link>
                            </h3>
                            <p className="mt-blog-excerpt">
                              {post.excerpt}
                            </p>
                          </div>

                          <div>
                            <Link
                              href={`/blog/${post.slug}`}
                              className="mt-blog-cta"
                            >
                              <span>Read guide</span>
                              <span
                                className="mt-blog-cta-circle mt-button mt-button-secondary mt-button-icon"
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
              return (
                <section
                  key={section.id}
                  id="insights"
                  className="mt-light-surface py-6 sm:py-10"
                >
                  <div className="mx-auto max-w-[1840px] px-3 sm:px-6">
                    <HomeBlogSection
                      posts={blogPosts}
                      {...resolveBlogShowcaseProps(section)}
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
                  <LazyMtFaqAccordion
                    faqs={faqs.slice(0, 5)}
                    contactEmail={settings.contactEmail}
                    {...resolveFaqHeadingProps(section)}
                  />

                  {!hasStandaloneCtaVisible && (
                    <HomeFaqClosingBanner settings={settings} />
                  )}
                </Container>
              </section>
            );
          }

          /* 9. OPTIONAL STANDALONE CLOSING BANNER (toggleable in Admin; Montolab Editorial uses Footer CTA) */
          case "cta_banner": {
            if (section.config?.showStandaloneCta !== true) {
              return null;
            }
            const {
              title: bannerTitle,
              subtitle: bannerSub,
              ctaLabel: bannerCtaLabel,
              ctaHref: bannerCtaHref,
            } = resolveStandaloneCtaContent(section, settings);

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
                    className="mt-horizon-card mt-closing-banner mt-dark-surface rounded-[25px] px-5 py-12 text-center sm:px-12 sm:py-20"
                  >
                    <div className="relative z-10 mx-auto max-w-3xl">
                      <MtEyebrow className="mb-5">
                        Ready When Your Team Is
                      </MtEyebrow>
                      <h2
                        data-ve-title=""
                        className="mt-h1 text-ink-heading"
                      >
                        {bannerTitle}
                      </h2>
                      <p
                        data-ve-subtitle=""
                        className="mt-lead mx-auto mt-5 text-ink-body"
                      >
                        {bannerSub}
                      </p>

                      <div className="mt-9 flex flex-col items-center justify-center gap-3.5 sm:flex-row sm:flex-wrap sm:gap-4">
                        <MtArrowButton
                          href={bannerCtaHref}
                          variant="secondary"
                        >
                          {bannerCtaLabel}
                        </MtArrowButton>
                        <MtArrowButton
                          href={settings.secondaryCtaHref}
                          variant="outline"
                        >
                          {settings.secondaryCtaLabel}
                        </MtArrowButton>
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

                    <div aria-hidden="true" className="mt-horizon-beam" />
                  </div>
                </Container>
              </section>
            );
          }

          /* 17. CUSTOM ADMIN RICH TEXT BLOCK */
          case "rich_text":
            return <HomeRichTextSection key={section.id} section={section} />;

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
