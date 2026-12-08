import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import Link from "next/link";
import { getCachedPageBySlug, getCachedSiteSettings } from "@/lib/cache/public-cache";
import { Container } from "@/components/ui/Container";
import { PageHeader, PageHeaderFallbackTitle } from "@/components/ui/PageHeader";
import { MtCard } from "@/components/ui/mt";
import { CookiePreferencesButton } from "@/components/analytics/CookiePreferencesButton";
import { PageConversionBanner } from "@/components/sections/PageConversionBanner";
import { resolveInnerPageCopy } from "@/features/pages/inner-page-defaults";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("cookie-policy");
}

export default async function CookiePolicyPage() {
  const [settings, pageDoc] = await Promise.all([
    getCachedSiteSettings(),
    getCachedPageBySlug("cookie-policy"),
  ]);
  const copy = resolveInnerPageCopy(pageDoc, "cookie-policy", settings);

  return (
    <div className="mt-secondary-inner mt-light-surface bg-canvas text-ink-body">
      <PageHeaderFallbackTitle pageSlug="cookie-policy" />
      <PageHeader
        variant="editorial"
        pageSlug="cookie-policy"
        breadcrumbs={[{ label: "Cookie Policy" }]}
        badge="Privacy & Storage Controls"
        title="Cookie & Local Storage Policy"
        description={`${copy.sectionEyebrow} · ${settings.companyName}`}
      />

      <section className="py-16 sm:py-24">
        <Container className="max-w-3xl">
          <MtCard
            motionId="app-(website)-cookie-policy-page.tsx:1"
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
                <p className="mt-2.5">{copy.bodyParagraph1}</p>
                {copy.bodyParagraph2 && (
                  <p className="mt-2.5">{copy.bodyParagraph2}</p>
                )}
                <div className="mt-5">
                  <CookiePreferencesButton variant="button" />
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-4 border-t border-line pt-6 text-xs font-semibold text-primary">
              <Link href="/privacy-policy" className="hover:underline">
                Privacy Policy →
              </Link>
              <Link href="/terms-of-service" className="hover:underline">
                Terms of Service →
              </Link>
              <Link href="/contact" className="hover:underline">
                Contact {settings.companyName} →
              </Link>
            </div>
          </MtCard>
        </Container>
      </section>

      <PageConversionBanner
        pageSlug="cookie-policy"
        onlyExplicitCta
        title="Privacy-first architecture by default"
        description="Optional analytics stay disabled until explicit consent."
        primaryLabel={settings.primaryCtaLabel}
        primaryHref={settings.primaryCtaHref}
      />
    </div>
  );
}
