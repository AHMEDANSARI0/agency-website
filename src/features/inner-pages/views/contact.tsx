// Phase 38.2: the Contact page design. Phase 37 moved this page out of
// app/(website)/contact/page.tsx and the stylesheet import was lost (contact
// details + form showed unstyled). It lives here now, next to the markup it
// styles, so the public page and the page builder canvas both get it.
import "@/styles/mt-contact-simple.css";
import {
  resolveContactPageContent,
  SOCIAL_PLATFORMS,
} from "@/features/pages/inner-page-extras";
import { Container } from "@/components/ui/Container";
import { SocialIcon } from "@/components/ui/SocialIcon";
import { SimpleContactForm } from "@/components/sections/SimpleContactForm";
import { WaveText } from "@/components/animations/WaveText";
import { resolvePageLabels } from "@/features/pages/page-labels";
import type { InnerPageContext, InnerPageParts } from "@/features/inner-pages/inner-page-types";

/**
 * Phase 37 — the Contact page (moved from app/(website)/contact/page.tsx):
 * header, page content and closing banner. Rendered by the public route
 * through <InnerPageView> and by the page builder canvas.
 */

export function renderContactPage({ settings, pageDoc }: InnerPageContext): InnerPageParts {
  const content = resolveContactPageContent(pageDoc, settings);
  const labels = resolvePageLabels(pageDoc, "contact");

  return {
    className: "mt-contact-page mt-light-surface bg-canvas text-ink-body",
    header: {
      pageSlug: "contact",
      variant: "image",
      breadcrumbs: [{ label: labels.contactBreadcrumbLabel }],
      badge: "Free 25-Minute Workflow Review",
      title: "Book a Free Workflow Review or Share Your Bottleneck",
      description: "Tell us where slow lead follow-ups, repeat inbox questions, or disconnected tools cost your team hours. You get a clear, plain-English recommendation within one business day.",
    },
    body: (
      <>
        <section className="mt-contact-content py-16 sm:py-24">
          <Container className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start lg:gap-10">
            <div className="lg:col-span-6 lg:pr-8 xl:pl-6">
              {content.eyebrow && <p className="mt-contact-eyebrow">{content.eyebrow}</p>}
              {content.heading && (
              <h2 data-reveal="heading" className="mt-contact-heading">
                <WaveText text={content.heading} />
              </h2>
              )}
              {content.text && <p className="mt-contact-text">{content.text}</p>}

              <div className="mt-contact-details">
                {content.phoneLines.length > 0 && (
                  <div>
                    {content.phoneHeading && <h3 className="mt-contact-detail-title">{content.phoneHeading}</h3>}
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
                    {content.locationHeading && <h3 className="mt-contact-detail-title">{content.locationHeading}</h3>}
                    <ul className="mt-contact-detail-lines">
                      {content.locationLines.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {content.emailLines.length > 0 && (
                  <div>
                    {content.emailHeading && <h3 className="mt-contact-detail-title">{content.emailHeading}</h3>}
                    <ul className="mt-contact-detail-lines">
                      {content.emailLines.map((line) => (
                        <li key={line}>
                          {line.includes("@") ? <a href={`mailto:${line}`}>{line}</a> : line}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {content.hoursLines.length > 0 && (
                  <div>
                    {content.hoursHeading && <h3 className="mt-contact-detail-title">{content.hoursHeading}</h3>}
                    <ul className="mt-contact-detail-lines">
                      {content.hoursLines.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {content.socialLinks.length > 0 && (
                  <div>
                    {content.socialHeading && <h3 className="mt-contact-detail-title">{content.socialHeading}</h3>}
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
      </>
    ),
    banner: {
      pageSlug: "contact",
      onlyExplicitCta: true,
      title: "Contact us",
      description: "Tell us what you would like to automate.",
      primaryLabel: settings.primaryCtaLabel,
      primaryHref: settings.primaryCtaHref,
    },
  };
}
