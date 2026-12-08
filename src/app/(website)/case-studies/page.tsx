import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import {
  getCachedPageBySlug,
  getCachedPublishedCaseStudies,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { resolveInnerPageCopy } from "@/features/pages/inner-page-defaults";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import { Container } from "@/components/ui/Container";
import { PageHeader, PageHeaderFallbackTitle } from "@/components/ui/PageHeader";
import { MtArrowButton, MtCard } from "@/components/ui/mt";
import { WorkFilterGrid } from "@/components/sections/WorkFilterGrid";
import { PageConversionBanner } from "@/components/sections/PageConversionBanner";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("case-studies");
}

export default async function CaseStudiesPage() {
  const [items, settings, pageDoc] = await Promise.all([
    getCachedPublishedCaseStudies(),
    getCachedSiteSettings(),
    getCachedPageBySlug("case-studies"),
  ]);
  const copy = resolveInnerPageCopy(pageDoc, "case-studies", settings);

  return (
    <div className="mt-secondary-inner mt-case-studies-page mt-light-surface bg-canvas text-ink-body">
      <PageHeaderFallbackTitle pageSlug="case-studies" />
      <PageHeader
        variant="image"
        pageSlug="case-studies"
        breadcrumbs={[{ label: "Case Studies & Blueprints" }]}
        badge="Verified Systems & Reference Architectures"
        title="Case Studies, Prototypes & Workflow Blueprints"
        description="In-depth operational breakdowns covering the business bottleneck, system architecture, technologies used, and verified checkpoints — explicitly labeled to distinguish authorized client builds from internal prototypes."
        actions={
          <>
            <MtArrowButton href={settings.primaryCtaHref} variant="surface">
              {settings.primaryCtaLabel}
            </MtArrowButton>
            <MtArrowButton href="/demos" variant="outline">
              Test Live Simulators
            </MtArrowButton>
          </>
        }
      />

      <section className="py-14 sm:py-20">
        <Container>
          {copy.showBodySection && (
            <MtCard motionId="app-(website)-case-studies-page.tsx:1" className="mb-10 flex items-start gap-3 border-primary/25 bg-accent-subtle/60 p-4 text-xs text-ink-body sm:items-center sm:px-6 sm:text-sm">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary sm:mt-0" />
              <span>
                <strong className="text-ink-heading">{copy.sectionEyebrow}</strong>{" "}
                {copy.sectionHeading}
              </span>
            </MtCard>
          )}

          <WorkFilterGrid items={items} />
        </Container>
      </section>

      <PageConversionBanner
        pageSlug="case-studies"
        title="Have a Similar Operational Bottleneck?"
        description="Book a free 25-minute workflow review and we will map a written automation scope tailored to your stack."
        primaryLabel={settings.primaryCtaLabel}
        primaryHref={settings.primaryCtaHref}
      />
    </div>
  );
}
