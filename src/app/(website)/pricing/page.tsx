import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import { FileCheck2, Layers, ShieldCheck } from "lucide-react";
import {
  getCachedPageBySlug,
  getCachedPublishedFaqs,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { resolveInnerPageCopy } from "@/features/pages/inner-page-defaults";
import { Container } from "@/components/ui/Container";
import { PageHeader, PageHeaderFallbackTitle } from "@/components/ui/PageHeader";
import {
  MtArrowButton,
  MtCard,
  MtSectionHeader,
} from "@/components/ui/mt";
import { MtPricingSection } from "@/components/sections/mt/MtPricingSection";
import { LazyMtFaqAccordion } from "@/components/sections/LazyClientIslands";
import { resolvePricingConfig } from "@/features/pricing/default-pricing";
import { PageConversionBanner } from "@/components/sections/PageConversionBanner";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("pricing");
}

export default async function PricingPage() {
  const [settings, faqs, pageDoc] = await Promise.all([
    getCachedSiteSettings(),
    getCachedPublishedFaqs(),
    getCachedPageBySlug("pricing"),
  ]);

  const pricing = resolvePricingConfig(settings);
  const copy = resolveInnerPageCopy(pageDoc, "pricing", settings);
  const factorIcons = [Layers, ShieldCheck, FileCheck2] as const;

  return (
    <div className="mt-secondary-inner mt-pricing-page mt-light-surface bg-canvas text-ink-body">
      <PageHeaderFallbackTitle pageSlug="pricing" />
      <PageHeader
        variant="image"
        pageSlug="pricing"
        breadcrumbs={[{ label: "Pricing & Scopes" }]}
        badge={pricing.sectionEyebrow}
        title="Clear Written Scopes Before Any Work Begins"
        description="Every engagement starts with a free 25-minute workflow review and a fixed written scope — zero surprise agency retainers and 100% client ownership."
        actions={
          <>
            <MtArrowButton href={settings.primaryCtaHref} variant="surface">
              {settings.primaryCtaLabel}
            </MtArrowButton>
            <MtArrowButton
              href="/demos?tab=savings-calculator"
              variant="outline"
            >
              Estimate Time Saved
            </MtArrowButton>
          </>
        }
      />

      <section className="border-b border-line py-20 sm:py-28">
        <Container>
          <MtPricingSection pricing={pricing} />
        </Container>
      </section>

      {copy.showBodySection && (
      <section className="border-b border-line bg-canvas-tertiary/40 py-20 sm:py-24">
        <Container>
          <MtSectionHeader
            align="center"
            eyebrow={copy.sectionEyebrow}
            title={copy.sectionHeading}
            description={copy.bodyParagraph1}
          />

          <div className="mt-12 grid grid-cols-1 gap-7 lg:grid-cols-3">
            {copy.innerCards.map((item, idx) => {
              const Icon = factorIcons[idx % factorIcons.length] ?? Layers;
              return (
                <MtCard motionId={"app-(website)-pricing-page.tsx:1:" + String(item.title)} key={item.id || item.title} className="p-6 sm:p-7">
                  <span className="grid h-11 w-11 place-items-center rounded-[15px] bg-accent-subtle text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-h4 mt-5 text-ink-heading">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink-body">
                    {item.description}
                  </p>
                </MtCard>
              );
            })}
          </div>
        </Container>
      </section>
      )}

      {copy.showSecondarySection && (
      <section className="py-20 sm:py-28">
        <Container>
          <LazyMtFaqAccordion
            faqs={faqs.slice(0, 6)}
            contactEmail={settings.contactEmail}
          />
        </Container>
      </section>
      )}

      <PageConversionBanner
        pageSlug="pricing"
        eyebrow="Free 25-Minute Scope Call"
        title="Get a written milestone scope tailored to your exact stack"
        description="Share your current bottleneck on a 25-minute call and receive a straightforward written scope within one business day."
        primaryLabel={settings.primaryCtaLabel}
        primaryHref={settings.primaryCtaHref}
      />
    </div>
  );
}
