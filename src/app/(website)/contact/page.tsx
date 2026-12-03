import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import {
  Clock,
  FileCheck2,
  Globe2,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  getCachedPageBySlug,
  getCachedPublishedServices,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { resolveInnerPageCopy } from "@/features/pages/inner-page-defaults";
import { hasConfiguredContactEmail } from "@/lib/placeholders";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { SoaleArrowButton, SoaleCard } from "@/components/ui/soale";
import { ContactForm } from "@/components/sections/ContactForm";
import { PageConversionBanner } from "@/components/sections/PageConversionBanner";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("contact");
}

export default async function ContactPage() {
  const [settings, services, pageDoc] = await Promise.all([
    getCachedSiteSettings(),
    getCachedPublishedServices(),
    getCachedPageBySlug("contact"),
  ]);
  const copy = resolveInnerPageCopy(pageDoc, "contact", settings);

  const serviceOptions = services.map((s) => ({
    slug: s.slug,
    title: s.title,
  }));

  return (
    <div className="neuros-contact-page neuros-light-surface bg-canvas text-ink-body">
      <PageHeader
        pageSlug="contact"
        variant="image"
        breadcrumbs={[{ label: "Contact" }]}
        badge="Free 25-Minute Workflow Review"
        title="Book a Free Workflow Review or Share Your Bottleneck"
        description="Tell us where slow lead follow-ups, repeat inbox questions, or disconnected tools cost your team hours. You get a clear, plain-English recommendation within one business day."
      />

      <section className="neuros-contact-content py-16 sm:py-24">
        <Container className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
          <aside className="space-y-8 lg:col-span-5">
            <div>
              <p className="font-mono text-xs font-medium tracking-[0.08em] text-ink-muted">
                {copy.sectionEyebrow}
              </p>
              <h2
                data-reveal="heading"
                className="mt-3 font-heading text-3xl font-normal leading-[1.12] tracking-[-0.035em] text-ink-heading sm:text-4xl"
              >
                {copy.sectionHeading}{" "}
                {copy.accentPhrase && (
                  <span className="neuros-gradient-phrase">
                    {copy.accentPhrase}
                  </span>
                )}{" "}
                {copy.sectionHeadingSuffix}
              </h2>
              {copy.bodyParagraph1 && (
                <p className="mt-4 text-sm leading-relaxed text-ink-body sm:text-base">
                  {copy.bodyParagraph1}
                </p>
              )}
            </div>

            <div className="neuros-contact-info-grid">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Direct Email
                </p>
                <p className="mt-2 flex items-center gap-2 text-sm font-medium text-ink-heading">
                  <Mail className="h-4 w-4 shrink-0 text-ink-heading" />
                  {hasConfiguredContactEmail(settings.contactEmail) ? (
                    <a
                      href={`mailto:${settings.contactEmail}`}
                      className="hover:underline"
                    >
                      {settings.contactEmail}
                    </a>
                  ) : (
                    <span className="text-xs text-ink-body">
                      Use the enquiry form for a 1-business-day reply
                    </span>
                  )}
                </p>
              </div>

              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Regions Served
                </p>
                <p className="mt-2 flex items-center gap-2 text-sm font-medium text-ink-heading">
                  <Globe2 className="h-4 w-4 shrink-0 text-ink-heading" />
                  <span>{settings.targetMarkets.join(" · ")}</span>
                </p>
              </div>

              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Response Window
                </p>
                <p className="mt-2 flex items-center gap-2 text-sm font-medium text-ink-heading">
                  <Clock className="h-4 w-4 shrink-0 text-ink-heading" />
                  <span>Within 1 Business Day</span>
                </p>
              </div>

              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Ownership Standard
                </p>
                <p className="mt-2 flex items-center gap-2 text-sm font-medium text-ink-heading">
                  <FileCheck2 className="h-4 w-4 shrink-0 text-ink-heading" />
                  <span>100% Client-Owned Systems</span>
                </p>
              </div>
            </div>

            <SoaleCard
              motionId="app-(website)-contact-page.tsx:1"
              className="p-6 sm:p-7"
            >
              <h3 className="text-base font-semibold text-ink-heading">
                What to Expect When You Reach Out
              </h3>
              <ul className="mt-4 space-y-3 text-sm text-ink-body">
                <li className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ink-heading" />
                  <span>
                    <strong className="text-ink-heading">
                      Honest Advice First:
                    </strong>{" "}
                    If a simple native integration solves your problem without
                    custom engineering, we tell you upfront.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <Globe2 className="mt-0.5 h-4 w-4 shrink-0 text-ink-heading" />
                  <span>
                    <strong className="text-ink-heading">
                      US, UK &amp; Canada Schedule:
                    </strong>{" "}
                    Calls and async walkthroughs run across overlapping EST and
                    GMT business hours.
                  </span>
                </li>
              </ul>
            </SoaleCard>

            <SoaleCard
              motionId="app-(website)-contact-page.tsx:2"
              className="neuros-dark-surface !border-white/10 !bg-[#1F1F1F] p-6 sm:p-7"
            >
              <div className="flex items-center gap-2 text-slate-200">
                <Sparkles className="h-4 w-4 text-[#ff856d]" />
                <span className="font-mono text-xs font-semibold uppercase tracking-wider">
                  Prefer to Test First?
                </span>
              </div>
              <h3 className="mt-2.5 text-base font-semibold text-white">
                Explore All 5 Live Interactive Demos
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                Test lead qualification, policy-grounded support replies,
                workflow resilience, and USD/GBP/CAD time savings before booking
                a call.
              </p>
              <div className="mt-5">
                <SoaleArrowButton href="/demos" variant="surface" size="sm">
                  Explore Live Demos
                </SoaleArrowButton>
              </div>
            </SoaleCard>
          </aside>

          {/* Right Column: Neuros rounded pale-gray Contact Form shell */}
          <div className="neuros-contact-form-shell p-3 sm:p-5 lg:col-span-7">
            <ContactForm
              externalBookingUrl={settings.bookingUrl}
              serviceOptions={serviceOptions}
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
