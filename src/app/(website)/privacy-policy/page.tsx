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
  return buildStaticRouteMetadata("privacy-policy");
}

export default async function PrivacyPolicyPage() {
  const [settings, pageDoc] = await Promise.all([
    getCachedSiteSettings(),
    getCachedPageBySlug("privacy-policy"),
  ]);
  const copy = resolveInnerPageCopy(pageDoc, "privacy-policy", settings);

  return (
    <div className="mt-secondary-inner mt-light-surface bg-canvas text-ink-body">
      <PageHeaderFallbackTitle pageSlug="privacy-policy" />
      <PageHeader
        variant="editorial"
        pageSlug="privacy-policy"
        breadcrumbs={[{ label: "Privacy Policy" }]}
        badge="Legal & Data Governance"
        title="Privacy Policy"
        description={`${copy.sectionEyebrow} · ${settings.companyName}`}
      />

      <section className="py-16 sm:py-24">
        <Container className="max-w-3xl">
          <MtCard
            motionId="app-(website)-privacy-policy-page.tsx:1"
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
                      Direct privacy requests to{" "}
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
                      Submit a privacy request via our contact page →
                    </Link>
                  )}
                </p>
                {copy.bodyParagraph2 && (
                  <p className="mt-2.5">{copy.bodyParagraph2}</p>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-4 border-t border-line pt-6 text-xs font-semibold text-primary">
              <Link href="/terms-of-service" className="hover:underline">
                Terms of Service →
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
        pageSlug="privacy-policy"
        onlyExplicitCta
        title="Questions about data governance?"
        description="Speak directly with our team regarding security boundaries and workflow ownership."
        primaryLabel={settings.primaryCtaLabel}
        primaryHref={settings.primaryCtaHref}
      />
    </div>
  );
}
