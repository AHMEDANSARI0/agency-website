import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import Link from "next/link";
import { getCachedPageBySlug, getCachedSiteSettings } from "@/lib/cache/public-cache";
import { hasConfiguredContactEmail } from "@/lib/placeholders";
import { Container } from "@/components/ui/Container";
import { PageHeader, PageHeaderFallbackTitle } from "@/components/ui/PageHeader";
import { MtCard } from "@/components/ui/mt";
import { PageConversionBanner } from "@/components/sections/PageConversionBanner";
import { resolveInnerPageCopy } from "@/features/pages/inner-page-defaults";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("terms-of-service");
}

export default async function TermsOfServicePage() {
  const [settings, pageDoc] = await Promise.all([
    getCachedSiteSettings(),
    getCachedPageBySlug("terms-of-service"),
  ]);
  const copy = resolveInnerPageCopy(pageDoc, "terms-of-service", settings);

  return (
    <div className="mt-secondary-inner mt-light-surface bg-canvas text-ink-body">
      <PageHeaderFallbackTitle pageSlug="terms-of-service" />
      <PageHeader
        variant="editorial"
        pageSlug="terms-of-service"
        breadcrumbs={[{ label: "Terms of Service" }]}
        badge="Legal & Engagement Terms"
        title="Terms of Service"
        description={`${copy.sectionEyebrow} · ${settings.companyName}`}
      />

      <section className="py-16 sm:py-24">
        <Container className="max-w-3xl">
          <MtCard
            motionId="app-(website)-terms-of-service-page.tsx:1"
            className="space-y-8 p-6 text-sm leading-relaxed text-ink-body sm:p-10 sm:text-base"
          >
            {copy.innerCards.map((clause) => (
              <div key={clause.id}>
                <h2 className="mt-h4 text-ink-heading">{clause.title}</h2>
                <p className="mt-2.5">{clause.description}</p>
              </div>
            ))}

            {copy.showBodySection && (
              <div>
                <h2 className="mt-h4 text-ink-heading">{copy.cardTitle}</h2>
                <p className="mt-2.5">
                  {copy.bodyParagraph1}{" "}
                  {hasConfiguredContactEmail(settings.contactEmail) ? (
                    <>
                      Email{" "}
                      <a
                        href={`mailto:${settings.contactEmail}`}
                        className="font-semibold text-primary hover:underline"
                      >
                        {settings.contactEmail}
                      </a>
                      .
                    </>
                  ) : (
                    <Link
                      href="/contact"
                      className="font-semibold text-primary hover:underline"
                    >
                      Reach us through our contact page →
                    </Link>
                  )}
                </p>
                {copy.bodyParagraph2 && (
                  <p className="mt-2.5">{copy.bodyParagraph2}</p>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-4 border-t border-line pt-6 text-xs font-semibold text-primary">
              <Link href="/privacy-policy" className="hover:underline">
                Privacy Policy →
              </Link>
              <Link href="/cookie-policy" className="hover:underline">
                Cookie &amp; Storage Policy →
              </Link>
              <Link href="/contact" className="hover:underline">
                Contact {settings.companyName} →
              </Link>
            </div>
          </MtCard>
        </Container>
      </section>

      <PageConversionBanner
        pageSlug="terms-of-service"
        onlyExplicitCta
        title="Need a written Statement of Work?"
        description="Every production build starts with a fixed, written scope and clear IP ownership."
        primaryLabel={settings.primaryCtaLabel}
        primaryHref={settings.primaryCtaHref}
      />
    </div>
  );
}
