import React from "react";
import "@/styles/home-blog.css";
import type { PageSectionBlock, SiteSettings } from "@/types/content";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { MtArrowButton } from "@/components/ui/mt";
import { PageConversionBanner } from "@/components/sections/PageConversionBanner";
import { HomeTeamPreview } from "@/components/sections/HomeTeamPreview";
import { LazyMtFaqAccordion } from "@/components/sections/LazyClientIslands";
import { MtEditorialProof } from "@/components/sections/mt/MtEditorialProof";
import { MtServicesShowcase } from "@/components/sections/mt/MtServicesShowcase";
import { MtWorkShowcase } from "@/components/sections/mt/MtWorkShowcase";
import { HomeBlogSection } from "@/components/sections/home/HomeSections";
import { HomeRichTextSection } from "@/components/sections/home/HomeEditorialBlocks";
import { loadHomeCollections } from "@/features/home/home-content";
import {
  resolveBlogShowcaseProps,
  resolveFaqHeadingProps,
  resolveServicesShowcaseProps,
  resolveWorkShowcaseProps,
} from "@/features/home/home-section-props";
import { CUSTOM_PAGE_SECTION_TYPES } from "@/features/pages/custom-pages";
import { toShowcaseCaseStudies, toShowcaseServices } from "@/features/home/showcase-props";

interface CustomPageSectionsProps {
  sections: PageSectionBlock[];
  settings: SiteSettings;
  pageTitle: string;
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** Renders an owner-created page (live or draft preview) from its sections. */
export async function CustomPageSections({ sections, settings, pageTitle }: CustomPageSectionsProps) {
  const visible = [...sections]
    .filter((s) => s.isVisible && s.config?.removed !== true)
    .filter((s) => CUSTOM_PAGE_SECTION_TYPES.includes(s.type))
    .sort((a, b) => a.order - b.order);
  const types = new Set(visible.map((s) => s.type));
  const { services, caseStudies, blogPosts, faqs, testimonials, team } = await loadHomeCollections({
    caseStudies: types.has("case_studies_highlight"),
    blogPosts: types.has("insights_preview"),
    faqs: types.has("faq_section"),
    testimonials: types.has("testimonials"),
    team: types.has("team_preview") || types.has("testimonials"),
  });
  const founder = team.find((m) => m.isFounder) ?? team[0];

  const render = (section: PageSectionBlock): React.ReactNode => {
    const cfg = section.config ?? {};
    switch (section.type) {
      case "hero":
        return (
          <PageHeader
            block={section}
            variant="editorial"
            breadcrumbs={[{ label: pageTitle }]}
            title={section.title || pageTitle}
            description={section.subtitle ?? ""}
            actions={
              <MtArrowButton href={settings.primaryCtaHref} variant="primary">
                {settings.primaryCtaLabel}
              </MtArrowButton>
            }
          />
        );
      case "rich_text":
        return <HomeRichTextSection section={section} />;
      case "case_studies_highlight":
        return (
          <section className="py-6 sm:py-10">
            <div className="mx-auto max-w-[1840px] px-3 sm:px-6">
              <MtWorkShowcase variant="editorial-home" caseStudies={toShowcaseCaseStudies(caseStudies)} {...resolveWorkShowcaseProps(section)} />
            </div>
          </section>
        );
      case "flagship_systems":
        return (
          <section className="py-6 sm:py-10">
            <div className="mx-auto max-w-[1840px] px-3 sm:px-6">
              <MtServicesShowcase
                variant="editorial-home"
                services={toShowcaseServices(services)}
                {...resolveServicesShowcaseProps(section)}
                showFeatureCallout={false}
              />
            </div>
          </section>
        );
      case "insights_preview":
        return (
          <section className="mt-light-surface py-6 sm:py-10">
            <div className="mx-auto max-w-[1840px] px-3 sm:px-6">
              <HomeBlogSection posts={blogPosts} {...resolveBlogShowcaseProps(section)} />
            </div>
          </section>
        );
      case "faq_section":
        return faqs.length > 0 ? (
          <section className="bg-canvas-tertiary/40 py-20 sm:py-24">
            <Container>
              <LazyMtFaqAccordion faqs={faqs.slice(0, 8)} contactEmail={settings.contactEmail} {...resolveFaqHeadingProps(section)} />
            </Container>
          </section>
        ) : null;
      case "team_preview":
        return team.length > 0 ? (
          <section className="mt-light-surface bg-canvas py-20 sm:py-28">
            <Container>
              <HomeTeamPreview members={team} title={section.title || undefined} description={section.subtitle} />
            </Container>
          </section>
        ) : null;
      case "testimonials":
        return testimonials.length > 0 ? (
          <section className="py-20 sm:py-28">
            <Container>
              <MtEditorialProof testimonials={testimonials} founder={founder} companyName={settings.companyName} />
            </Container>
          </section>
        ) : null;
      case "cta_banner":
        return (
          <PageConversionBanner
            title={section.title || "Ready to start?"}
            description={section.subtitle || ""}
            primaryLabel={text(cfg.ctaLabel) || settings.primaryCtaLabel}
            primaryHref={text(cfg.ctaHref) || settings.primaryCtaHref}
            secondaryLabel={text(cfg.secondaryCtaLabel) || undefined}
            secondaryHref={text(cfg.secondaryCtaHref) || undefined}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="mt-light-surface bg-canvas text-ink-body" data-custom-page="">
      {visible.map((section) => {
        const rendered = render(section);
        if (!rendered) return null;
        return (
          <div key={section.id} data-ve-section-id={section.id} data-ve-section-type={section.type}>
            {rendered}
          </div>
        );
      })}
    </div>
  );
}
