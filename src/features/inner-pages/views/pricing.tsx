import { FileCheck2, Layers, ShieldCheck } from "lucide-react";
import { resolveInnerPageCopy } from "@/features/pages/inner-page-defaults";
import { Container } from "@/components/ui/Container";
import {
  MtCard,
  MtSectionHeader,
} from "@/components/ui/mt";
import { MtPricingSection } from "@/components/sections/mt/MtPricingSection";
import { LazyMtFaqAccordion } from "@/components/sections/LazyClientIslands";
import { resolvePricingConfig } from "@/features/pricing/default-pricing";
import { resolvePageLabels } from "@/features/pages/page-labels";
import type { InnerPageContext, InnerPageParts } from "@/features/inner-pages/inner-page-types";

/**
 * Phase 37 — the Pricing page (moved from app/(website)/pricing/page.tsx):
 * header, page content and closing banner. Rendered by the public route
 * through <InnerPageView> and by the page builder canvas.
 */

export function renderPricingPage({ settings, pageDoc, data }: InnerPageContext): InnerPageParts {
  const faqs = data.faqs ?? [];
  const pricing = resolvePricingConfig(settings);
  const copy = resolveInnerPageCopy(pageDoc, "pricing", settings);
  const L = resolvePageLabels(pageDoc, "pricing", settings);
  const factorIcons = [Layers, ShieldCheck, FileCheck2] as const;

  return {
    faqsShown: copy.showSecondarySection ? faqs.slice(0, 6) : [],
    className: "mt-secondary-inner mt-pricing-page mt-light-surface bg-canvas text-ink-body",
    header: {
      variant: "image",
      pageSlug: "pricing",
      breadcrumbs: [{ label: L.pageBreadcrumbLabel }],
      badge: pricing.sectionEyebrow,
      title: "Clear Written Scopes Before Any Work Begins",
      description: "Every engagement starts with a free 25-minute workflow review and a fixed written scope — zero surprise agency retainers and 100% client ownership.",
      buttons: [
        { label: settings.primaryCtaLabel, href: settings.primaryCtaHref, variant: "surface" },
        { label: "Estimate Time Saved", href: "/demos?tab=savings-calculator", variant: "outline" },
      ],
    },
    body: (
      <>
        <section className="border-b border-line py-20 sm:py-28">
          <Container>
            <MtPricingSection
              pricing={pricing}
              labels={{
                prCustomQuote: L.prCustomQuote,
                prEstimatorText: L.prEstimatorText,
                prEstimatorLabel: L.prEstimatorLabel,
                prEstimatorHref: L.prEstimatorHref,
              }}
            />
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
              labels={{
                prFaqEyebrow: L.prFaqEyebrow,
                prFaqTitle: L.prFaqTitle,
                prFaqText: L.prFaqText,
                prFaqBtn1Label: L.prFaqBtn1Label,
                prFaqBtn1Href: L.prFaqBtn1Href,
                prFaqBtn2Label: L.prFaqBtn2Label,
                prFaqBtn2Href: L.prFaqBtn2Href,
                prFaqEmailLead: L.prFaqEmailLead,
                prFaqNoEmailLead: L.prFaqNoEmailLead,
                prFaqNoEmailLink: L.prFaqNoEmailLink,
              }}
            />
          </Container>
        </section>
        )}
      </>
    ),
    banner: {
      pageSlug: "pricing",
      eyebrow: "Free 25-Minute Scope Call",
      title: "Get a written milestone scope tailored to your exact stack",
      description: "Share your current bottleneck on a 25-minute call and receive a straightforward written scope within one business day.",
      primaryLabel: settings.primaryCtaLabel,
      primaryHref: settings.primaryCtaHref,
    },
  };
}
