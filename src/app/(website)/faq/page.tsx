import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import { Plus } from "lucide-react";
import {
  getCachedPublishedFaqs,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { hasConfiguredContactEmail } from "@/lib/placeholders";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  SoaleArrowButton,
  SoaleCard,
  SoaleEyebrow,
} from "@/components/ui/soale";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import {
  buildBreadcrumbJsonLd,
  buildFaqPageJsonLd,
} from "@/features/seo/json-ld";
import { PageConversionBanner } from "@/components/sections/PageConversionBanner";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("faq");
}

export default async function FaqPage() {
  const [faqs, settings] = await Promise.all([
    getCachedPublishedFaqs(),
    getCachedSiteSettings(),
  ]);

  const categories = Array.from(new Set(faqs.map((f) => f.category)));

  const structuredData = [
    buildFaqPageJsonLd(faqs),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "FAQ", path: "/faq" },
    ]),
  ];

  return (
    <div className="neuros-secondary-inner neuros-faq-page neuros-light-surface bg-canvas text-ink-body">
      <JsonLdScript data={structuredData} />
      <PageHeader
        variant="image"
        pageSlug="faq"
        breadcrumbs={[{ label: "FAQ" }]}
        badge="Answers & Transparency"
        title="Frequently Asked Questions"
        description="Straightforward answers on how we scope, secure, price, and hand over business automation systems."
        actions={
          <SoaleArrowButton href={settings.primaryCtaHref} variant="surface">
            Ask a Direct Question
          </SoaleArrowButton>
        }
      />

      <section className="py-16 sm:py-24">
        <Container className="max-w-4xl space-y-12">
          {categories.map((category) => {
            const group = faqs.filter((f) => f.category === category);
            return (
              <div key={category} className="space-y-4">
                <SoaleEyebrow>{category}</SoaleEyebrow>
                <div className="space-y-3.5">
                  {group.map((faq, idx) => (
                    <SoaleCard motionId={"app-(website)-faq-page.tsx:1" + ":" + String(faq.id)} key={faq.id} className="px-6 py-5">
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
                    </SoaleCard>
                  ))}
                </div>
              </div>
            );
          })}
        </Container>
      </section>

      <PageConversionBanner
        pageSlug="faq"
        eyebrow="Still Have a Question?"
        title="Ask us about your specific tools, compliance rules, or timeline"
        description={
          hasConfiguredContactEmail(settings.contactEmail)
            ? `Write to us at ${settings.contactEmail} or submit your question through our private enquiry form for a direct answer within one business day.`
            : "Submit your question through our private enquiry form and receive a direct answer within one business day."
        }
        primaryLabel="Contact OmniFlow"
        primaryHref={settings.primaryCtaHref}
      />
    </div>
  );
}
