import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import "@/styles/mt-contact-simple.css";
import {
  getCachedPageBySlug,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import {
  resolveContactPageContent,
  SOCIAL_PLATFORMS,
} from "@/features/pages/inner-page-extras";
import { Container } from "@/components/ui/Container";
import { PageHeader, PageHeaderFallbackTitle } from "@/components/ui/PageHeader";
import { SocialIcon } from "@/components/ui/SocialIcon";
import { SimpleContactForm } from "@/components/sections/SimpleContactForm";
import { PageConversionBanner } from "@/components/sections/PageConversionBanner";
import { WaveText } from "@/components/animations/WaveText";
import { resolvePageLabels } from "@/features/pages/page-labels";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("contact");
}

export default async function ContactPage() {
  const [settings, pageDoc] = await Promise.all([
    getCachedSiteSettings(),
    getCachedPageBySlug("contact"),
  ]);
  const content = resolveContactPageContent(pageDoc, settings);
  const labels = resolvePageLabels(pageDoc, "contact");

  return (
    <div className="mt-contact-page mt-light-surface bg-canvas text-ink-body">
      <PageHeaderFallbackTitle pageSlug="contact" />
      <PageHeader
        pageSlug="contact"
        variant="image"
        breadcrumbs={[{ label: labels.contactBreadcrumbLabel }]}
        badge="Free 25-Minute Workflow Review"
        title="Book a Free Workflow Review or Share Your Bottleneck"
        description="Tell us where slow lead follow-ups, repeat inbox questions, or disconnected tools cost your team hours. You get a clear, plain-English recommendation within one business day."
      />

      <section className="mt-contact-content py-16 sm:py-24">
        <Container className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start lg:gap-10">
          <div className="lg:col-span-6 lg:pr-8 xl:pl-6">
            <p className="mt-contact-eyebrow">{content.eyebrow}</p>
            <h2 data-reveal="heading" className="mt-contact-heading">
              <WaveText text={content.heading} />
            </h2>
            {content.text && <p className="mt-contact-text">{content.text}</p>}

            <div className="mt-contact-details">
              {content.phoneLines.length > 0 && (
                <div>
                  <h3 className="mt-contact-detail-title">{content.phoneHeading}</h3>
                  <ul className="mt-contact-detail-lines">
                    {content.phoneLines.map((line) => (
                      <li key={line}>
                        <a href={`tel:${line.replace(/[^\d+]/g, "")}`}>{line}</a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {content.locationLines.length > 0 && (
                <div>
                  <h3 className="mt-contact-detail-title">{content.locationHeading}</h3>
                  <ul className="mt-contact-detail-lines">
                    {content.locationLines.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              )}
              {content.emailLines.length > 0 && (
                <div>
                  <h3 className="mt-contact-detail-title">{content.emailHeading}</h3>
                  <ul className="mt-contact-detail-lines">
                    {content.emailLines.map((line) => (
                      <li key={line}>
                        {line.includes("@") ? <a href={`mailto:${line}`}>{line}</a> : line}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {content.socialLinks.length > 0 && (
                <div>
                  <h3 className="mt-contact-detail-title">{content.socialHeading}</h3>
                  <ul className="mt-contact-social">
                    {content.socialLinks.map((item) => (
                      <li key={item.id}>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={SOCIAL_PLATFORMS.find((p) => p.id === item.platform)?.label ?? item.platform}
                        >
                          <SocialIcon platform={item.platform} />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-6">
            <SimpleContactForm
              title={content.formTitle}
              subtitle={content.formSubtitle}
              buttonLabel={content.formButtonLabel}
              successMessage={content.formSuccessMessage}
              consentNote={content.formConsentNote}
              labels={{
                name: labels.formNamePlaceholder,
                email: labels.formEmailPlaceholder,
                subject: labels.formSubjectPlaceholder,
                message: labels.formMessagePlaceholder,
                privacy: labels.formPrivacyLabel,
                again: labels.formAgainLabel,
              }}
            />
          </div>
        </Container>
      </section>

      <PageConversionBanner
        pageSlug="contact"
        onlyExplicitCta
        title="Contact us"
        description="Tell us what you would like to automate."
        primaryLabel={settings.primaryCtaLabel}
        primaryHref={settings.primaryCtaHref}
      />
    </div>
  );
}
