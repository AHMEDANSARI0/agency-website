import React from "react";
import "@/styles/home-blog.css";
import type { PageSectionBlock, SiteSettings } from "@/types/content";
import { Container } from "@/components/ui/Container";
import { PageHeaderView } from "@/components/ui/PageHeaderView";
import { MtArrowButton } from "@/components/ui/mt";
import { PageConversionBannerView } from "@/components/sections/PageConversionBannerView";
import { HomeTeamPreview } from "@/components/sections/HomeTeamPreview";
import { LazyMtFaqAccordion } from "@/components/sections/LazyClientIslands";
import { MtEditorialProof } from "@/components/sections/mt/MtEditorialProof";
import { MtServicesShowcase } from "@/components/sections/mt/MtServicesShowcase";
import { MtWorkShowcase } from "@/components/sections/mt/MtWorkShowcase";
import { HomeBlogSection } from "@/components/sections/home/HomeSections";
import { HomeRichTextSection } from "@/components/sections/home/HomeEditorialBlocks";
import {
  resolveBlogShowcaseProps,
  resolveFaqHeadingProps,
  resolveServicesShowcaseProps,
  resolveWorkShowcaseProps,
} from "@/features/home/home-section-props";
import { CUSTOM_PAGE_SECTION_TYPES } from "@/features/pages/custom-pages";
import { toShowcaseCaseStudies, toShowcaseServices } from "@/features/home/showcase-props";
import { contentBlockOrNull } from "@/components/sections/blocks/ContentBlockView";
import { CONTENT_BLOCK_TYPE, blockContactInfo, isEmptyRichTextSection } from "@/features/content-blocks/content-blocks";
import type { HomeCollections } from "@/features/home/home-content";

/**
 * Phase 36 — sections of an owner-created page, shared by the public
 * /[pageSlug] route (server) and the Puck page builder canvas (client).
 */

export interface CustomPageSectionsContext {
  settings: SiteSettings;
  pageTitle: string;
  collections: HomeCollections;
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** Visible sections of a custom page, in order. */
export function visibleCustomPageSections(sections: PageSectionBlock[]): PageSectionBlock[] {
  return [...sections]
    .filter((s) => s.isVisible && s.config?.removed !== true)
    .filter((s) => CUSTOM_PAGE_SECTION_TYPES.includes(s.type) || s.type === CONTENT_BLOCK_TYPE)
    .sort((a, b) => a.order - b.order);
}

/** One custom-page section's markup (null when it has nothing to show). */
export function renderCustomPageSection(
  section: PageSectionBlock,
  ctx: CustomPageSectionsContext
): React.ReactNode {
  const { settings, pageTitle } = ctx;
  const { services, caseStudies, blogPosts, faqs, testimonials, team } = ctx.collections;
  const founder = team.find((m) => m.isFounder) ?? team[0];
  const cfg = section.config ?? {};
  switch (section.type) {
    case "hero":
      return (
        <PageHeaderView
          headerBlock={section}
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
      // Phase 47: an empty (or sample-only) text block is skipped on the live site.
      return isEmptyRichTextSection(section) ? null : <HomeRichTextSection section={section} />;
    case "content_block":
      return contentBlockOrNull(section, blockContactInfo(settings));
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
        <PageConversionBannerView
          pageDoc={null}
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
}

export function CustomPageSectionsView({
  sections,
  ...ctx
}: CustomPageSectionsContext & { sections: PageSectionBlock[] }) {
  return (
    <div className="mt-light-surface bg-canvas text-ink-body" data-custom-page="">
      {visibleCustomPageSections(sections).map((section) => {
        const rendered = renderCustomPageSection(section, ctx);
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
