import React from "react";
import Link from "next/link";
import "@/styles/neuros-footer.css";
import { Globe2, Mail, ShieldCheck } from "lucide-react";
import type { BrandAssetConfig } from "@/types/brand";
import type { SiteSettings } from "@/types/content";
import { BrandMark } from "@/components/ui/BrandMark";
import { Container } from "@/components/ui/Container";
import { SoaleArrowButton } from "@/components/ui/soale";
import { NeurosWaveText } from "@/components/animations/NeurosWaveText";
import { FooterLinkGroup } from "@/components/layout/FooterLinkGroup";
import { FooterSubscribeForm } from "@/components/layout/FooterSubscribeForm";
import { CookiePreferencesButton } from "@/components/analytics/CookiePreferencesButton";
import { hasConfiguredContactEmail } from "@/lib/placeholders";
import { resolveFooterConfig } from "@/features/admin/footer-style-defaults";

interface FooterProps {
  brand: BrandAssetConfig;
  settings: SiteSettings;
}

export function Footer({ brand, settings }: FooterProps) {
  const year = new Date().getFullYear();
  const fc = resolveFooterConfig(settings);
  const subscribeHeading =
    fc.subscribeHeading || "Subscribe for latest\nupdates & insights";
  const customSubtitle = fc.subscribeSubtitle?.trim() || "";

  return (
    <footer
      data-ve-global-element="footer"
      className="px-3 pb-3 pt-6 sm:px-6 sm:pb-6 sm:pt-10"
    >
      <div className="neuros-footer neuros-dark-surface border border-[var(--of-color-border)] bg-[var(--of-surface-footer)] text-[var(--of-text-footer)]">
        <div className="border-b border-[var(--of-color-border)]">
          <Container className="py-12 sm:py-16">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-6">
                <h2
                  data-reveal="heading"
                  className="neuros-footer-statement max-w-xl"
                >
                  <NeurosWaveText text={subscribeHeading} />
                </h2>
                <p className="mt-4 max-w-lg text-sm leading-relaxed text-[var(--of-color-body)]">
                  {customSubtitle ? (
                    <span>{customSubtitle}</span>
                  ) : (
                    <>
                      <span>{settings.positioning}</span>{" "}
                      <span aria-hidden="true">—</span>{" "}
                      <span className="neuros-footer-highlight font-medium">
                        {settings.tagline}
                      </span>
                    </>
                  )}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--of-color-body)]">
                  {settings.targetMarkets.length > 0 && (
                    <span className="inline-flex items-center gap-2">
                      <Globe2 className="h-3.5 w-3.5 text-[var(--of-color-muted)]" />
                      {settings.targetMarkets.join(" · ")}
                    </span>
                  )}
                  {fc.trustBadgeText && (
                    <span className="inline-flex items-center gap-2">
                      <ShieldCheck className="h-3.5 w-3.5 text-[var(--of-color-muted)]" />
                      {fc.trustBadgeText}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-col items-stretch gap-4 lg:col-span-6">
                {fc.showSubscribeBox !== false && (
                  <FooterSubscribeForm
                    fallbackAction={settings.primaryCtaHref}
                    placeholder={fc.subscribePlaceholder || "Email"}
                    buttonLabel={fc.subscribeButtonLabel || "Subscribe"}
                  />
                )}

                {fc.showTopCtaButtons !== false && (
                  <div className="flex flex-wrap items-center justify-end gap-2.5">
                    <SoaleArrowButton
                      href={settings.secondaryCtaHref}
                      variant="outline"
                      size="sm"
                    >
                      {settings.secondaryCtaLabel}
                    </SoaleArrowButton>
                    <SoaleArrowButton
                      href={settings.primaryCtaHref}
                      variant="primary"
                      size="sm"
                    >
                      {settings.primaryCtaLabel}
                    </SoaleArrowButton>
                  </div>
                )}
              </div>
            </div>
          </Container>
        </div>

        <Container className="pt-10 pb-0 sm:pt-14">
          <div className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2 sm:gap-y-9 lg:grid-cols-12 lg:items-start">
            <div data-reveal="" className="lg:col-span-3 lg:pr-6">
              <div className="mb-5">
                <BrandMark brand={brand} tone="inverse" />
              </div>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--of-color-muted)]">
                {fc.contactHeading}
              </p>
              <div className="mt-4 space-y-3 text-sm text-[var(--of-color-body)]">
                <p className="inline-flex items-center gap-2 font-medium text-[var(--of-color-heading)]">
                  <Mail className="h-4 w-4 text-[var(--of-color-accent)]" />
                  {hasConfiguredContactEmail(settings.contactEmail) ? (
                    <a
                      href={`mailto:${settings.contactEmail}`}
                      className="transition-colors hover:underline"
                    >
                      {settings.contactEmail}
                    </a>
                  ) : (
                    <Link
                      href="/contact"
                      className="transition-colors hover:underline"
                    >
                      Send an enquiry →
                    </Link>
                  )}
                </p>
                <p className="font-mono text-xs uppercase tracking-[0.12em] text-[var(--of-color-muted)]">
                  {fc.founderPrefix} {settings.founderName}
                </p>
              </div>
            </div>

            <div
              data-reveal=""
              className="lg:col-span-3 lg:border-l lg:border-[var(--of-color-border)] lg:pl-6"
            >
              <FooterLinkGroup id="footer-core-systems" title={fc.servicesHeading}>
                <ul className="space-y-2.5 text-sm leading-5">
                  {settings.footerLinks.services
                    .filter((i) => i.isVisible)
                    .sort((a, b) => a.order - b.order)
                    .map((item) => (
                      <li key={item.id}>
                        <Link
                          href={item.href}
                          className="neuros-footer-slash-link text-[var(--of-color-body)]"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                </ul>
              </FooterLinkGroup>
            </div>

            <div
              data-reveal=""
              className="lg:col-span-3 lg:border-l lg:border-[var(--of-color-border)] lg:pl-6"
            >
              <FooterLinkGroup id="footer-solutions" title={fc.solutionsHeading}>
                <ul className="space-y-2.5 text-sm leading-5">
                  {fc.solutionsLinks
                    .filter((i) => i.isVisible)
                    .sort((a, b) => a.order - b.order)
                    .map((item) => (
                      <li key={item.id}>
                        <Link
                          href={item.href}
                          className="neuros-footer-slash-link text-[var(--of-color-body)]"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                </ul>
              </FooterLinkGroup>
            </div>

            <div
              data-reveal=""
              className="grid gap-3 border-t border-[var(--of-color-border)] pt-4 sm:col-span-2 sm:grid-cols-2 sm:gap-8 sm:pt-8 lg:col-span-3 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0"
            >
              <FooterLinkGroup id="footer-company" title={fc.companyHeading}>
                <ul className="space-y-2.5 text-sm leading-5">
                  {settings.footerLinks.company
                    .filter((i) => i.isVisible)
                    .sort((a, b) => a.order - b.order)
                    .map((item) => (
                      <li key={item.id}>
                        <Link
                          href={item.href}
                          className="neuros-footer-slash-link text-[var(--of-color-body)]"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                </ul>
              </FooterLinkGroup>

              <FooterLinkGroup
                id="footer-governance"
                title={fc.legalHeading}
                className="sm:border-l sm:border-[var(--of-color-border)] sm:pl-6"
              >
                <ul className="space-y-2.5 text-sm leading-5">
                  {settings.footerLinks.legal
                    .filter((i) => i.isVisible)
                    .sort((a, b) => a.order - b.order)
                    .map((item) => (
                      <li key={item.id}>
                        <Link
                          href={item.href}
                          className="neuros-footer-slash-link text-[var(--of-color-body)]"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  {fc.showCookieLink && (
                    <li>
                      <CookiePreferencesButton variant="footer-link" />
                    </li>
                  )}
                  {fc.showRssLink && (
                    <li>
                      <a
                        href="/feed.xml"
                        className="neuros-footer-slash-link text-[var(--of-color-body)]"
                      >
                        {fc.rssLabel}
                      </a>
                    </li>
                  )}
                </ul>
              </FooterLinkGroup>
            </div>
          </div>

          <div
            data-reveal=""
            className="neuros-footer-bottom-bar mt-14 flex flex-col items-start justify-between gap-3 text-xs sm:flex-row sm:items-center"
          >
            <p className="font-medium text-[#1b1d22]">
              {fc.copyrightOverride ||
                `© ${settings.companyName} ${year}. All rights reserved.`}
            </p>
            <p className="max-w-2xl text-[#4a4e58] underline decoration-black/25 underline-offset-4 sm:text-right">
              {fc.bottomNote}
            </p>
          </div>
        </Container>
      </div>
    </footer>
  );
}
