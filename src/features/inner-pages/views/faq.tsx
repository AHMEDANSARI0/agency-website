import { Plus } from "lucide-react";
import { resolveFaqListHeading } from "@/features/pages/inner-page-extras";
import { hasConfiguredContactEmail } from "@/lib/placeholders";
import { Container } from "@/components/ui/Container";
import {
  MtCard,
  MtEyebrow,
} from "@/components/ui/mt";
import { WaveText } from "@/components/animations/WaveText";
import { resolvePageLabels } from "@/features/pages/page-labels";
import type { InnerPageContext, InnerPageParts } from "@/features/inner-pages/inner-page-types";

/**
 * Phase 37 — the FAQ page (moved from app/(website)/faq/page.tsx):
 * header, page content and closing banner. Rendered by the public route
 * through <InnerPageView> and by the page builder canvas.
 */

export function renderFaqPage({ settings, pageDoc, data }: InnerPageContext): InnerPageParts {
  const faqs = data.faqs ?? [];
  const listHeading = resolveFaqListHeading(pageDoc);
  const L = resolvePageLabels(pageDoc, "faq", settings);

  const categories = Array.from(new Set(faqs.map((f) => f.category)));

  return {
    faqsShown: faqs,
    className: "mt-secondary-inner mt-faq-page mt-light-surface bg-canvas text-ink-body",
    header: {
      variant: "image",
      pageSlug: "faq",
      breadcrumbs: [{ label: L.pageBreadcrumbLabel }],
      badge: "Answers & Transparency",
      title: "Frequently Asked Questions",
      description: "Straightforward answers on how we scope, secure, price, and hand over business automation systems.",
      buttons: [{ label: "Ask a Direct Question", href: settings.primaryCtaHref, variant: "surface" }],
    },
    body: (
      <>
        <section className="py-16 sm:py-24">
          <Container className="max-w-4xl space-y-12">
            <div className="text-center">
              {listHeading.eyebrow && (
                <p className="font-mono text-xs font-medium tracking-[0.08em] text-ink-muted">
                  {listHeading.eyebrow}
                </p>
              )}
              <h2
                data-reveal="heading"
                className="mt-3 font-heading text-3xl font-normal leading-[1.12] tracking-[-0.035em] text-ink-heading sm:text-4xl lg:text-5xl"
              >
                <WaveText text={listHeading.heading} />
              </h2>
              {listHeading.subtitle && (
                <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-ink-body sm:text-base">
                  {listHeading.subtitle}
                </p>
              )}
            </div>
            {categories.map((category) => {
              const group = faqs.filter((f) => f.category === category);
              return (
                <div key={category} className="space-y-4">
                  <MtEyebrow>{category}</MtEyebrow>
                  <div className="space-y-3.5">
                    {group.map((faq, idx) => (
                      <MtCard motionId={"app-(website)-faq-page.tsx:1" + ":" + String(faq.id)} key={faq.id} className="px-6 py-5">
                        <details open={idx === 0} className="more">
                          <summary className="flex items-center justify-between gap-4 text-left text-base font-semibold text-ink-heading sm:text-lg">
                            <span>{faq.question}</span>
                            <span className="more-icon grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-surface-muted text-primary">
                              <Plus className="h-4 w-4" />
                            </span>
                          </summary>
                          <p className="mt-3.5 border-t border-line pt-3.5 text-sm leading-relaxed text-ink-body sm:text-base">
                            {faq.answer}
                          </p>
                        </details>
                      </MtCard>
                    ))}
                  </div>
                </div>
              );
            })}
          </Container>
        </section>
      </>
    ),
    banner: {
      pageSlug: "faq",
      eyebrow: "Still Have a Question?",
      title: "Ask us about your specific tools, compliance rules, or timeline",
      description: hasConfiguredContactEmail(settings.contactEmail)
        ? `Write to us at ${settings.contactEmail} or submit your question through our private enquiry form for a direct answer within one business day.`
        : "Submit your question through our private enquiry form and receive a direct answer within one business day.",
      primaryLabel: "Contact Montolab",
      primaryHref: settings.primaryCtaHref,
    },
  };
}
