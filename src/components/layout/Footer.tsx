import React from "react";
import Link from "next/link";
import "@/styles/mt-footer.css";
import { Globe2, Mail, ShieldCheck } from "lucide-react";
import type { BrandAssetConfig } from "@/types/brand";
import type { NavItem, SiteSettings } from "@/types/content";
import { BrandMark } from "@/components/ui/BrandMark";
import { Container } from "@/components/ui/Container";
import { MtArrowButton } from "@/components/ui/mt";
import { WaveText } from "@/components/animations/WaveText";
import { FooterLinkGroup } from "@/components/layout/FooterLinkGroup";
import { FooterSubscribeForm } from "@/components/layout/FooterSubscribeForm";
import { FooterSocialLinks } from "@/components/layout/FooterSocialLinks";
import { CookiePreferencesButton } from "@/components/analytics/CookiePreferencesButton";
import { hasConfiguredContactEmail } from "@/lib/placeholders";
import { resolveFooterConfig, resolveFooterIntro } from "@/features/admin/footer-style-defaults";
import { resolveLocationLine } from "@/lib/site/location-line";

/** Visible footer links in admin order; "open in new tab" honoured. */
function FooterLinkItems({ items }: { items: NavItem[] }) {
  return (
    <>
      {items
        .filter((i) => i.isVisible)
        .sort((a, b) => a.order - b.order)
        .map((item) => (
          <li key={item.id}>
            <Link
              href={item.href}
              {...(item.openInNewTab
                ? { target: "_blank", rel: "noopener noreferrer" }
                : {})}
              className="mt-footer-slash-link text-[var(--mt-color-body)]"
            >
              {item.label}
            </Link>
          </li>
        ))}
    </>
  );
}

interface FooterProps {
  brand: BrandAssetConfig;
  settings: SiteSettings;
}

export function Footer({ brand, settings }: FooterProps) {
  const year = new Date().getFullYear();
  const fc = resolveFooterConfig(settings);
  const subscribeHeading =
    fc.subscribeHeading || "Subscribe for latest\nupdates & insights";
  const { intro, highlight } = resolveFooterIntro(fc, settings);
  const marketsText = resolveLocationLine(settings);
  const primaryLabel = fc.primaryCtaLabel || settings.primaryCtaLabel;
  const secondaryLabel = fc.secondaryCtaLabel || settings.secondaryCtaLabel;
  const hasEmail = hasConfiguredContactEmail(settings.contactEmail);
  const contactHref = fc.contactLinkHref || (hasEmail ? `mailto:${settings.contactEmail}` : "/contact");
  const contactLabel = fc.contactLinkLabel || (hasEmail ? settings.contactEmail : "Send an enquiry →");
  const founderName = fc.founderNameOverride || settings.founderName;
  const socialLinks = fc.showSocialLinks !== false ? (fc.socialLinks ?? []) : [];
  const showContactLink = Boolean(fc.showContactLink && contactLabel && contactHref);
  const showFounderLine = Boolean(fc.showFounder && founderName);
  // The contact block (heading + list) renders only when it has something to show.
  const hasContactContent = showContactLink || showFounderLine || socialLinks.length > 0;
  const showContactColumn = fc.showContactColumn !== false && (Boolean(fc.showLogo) || hasContactContent);
  const socialInContactColumn = showContactColumn;
  // Phase 40 (A9): a column with no visible link is not rendered (no empty headings).
  const anyVisible = (items: NavItem[] | undefined) => Array.isArray(items) && items.some((i) => i.isVisible);
  const showServices = fc.showServicesColumn !== false && anyVisible(settings.footerLinks.services);
  const showSolutions = fc.showSolutionsColumn !== false && anyVisible(fc.solutionsLinks);
  const showCompany = fc.showCompanyColumn !== false && anyVisible(settings.footerLinks.company);
  // Phase 47: optional fifth column (only when it has visible links).
  const showResources = fc.showResourcesColumn !== false && anyVisible(fc.resourcesLinks);
  const showLegal = fc.showLegalColumn !== false;

  return (
    <footer
      data-ve-global-element="footer"
      className="px-3 pb-3 pt-6 sm:px-6 sm:pb-6 sm:pt-10"
    >
      <div className="mt-footer mt-dark-surface border border-[var(--mt-color-border)] bg-[var(--mt-surface-footer)] text-[var(--mt-text-footer)]">
        <div className="border-b border-[var(--mt-color-border)]">
          <Container className="py-12 sm:py-16">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-6">
                <h2
                  data-reveal="heading"
                  className="mt-footer-statement max-w-xl"
                >
                  <WaveText text={subscribeHeading} />
                </h2>
                {(intro || highlight) && (
                  <p className="mt-4 max-w-lg text-sm leading-relaxed text-[var(--mt-color-body)]">
                    {intro && <span>{intro}</span>}
                    {intro && highlight && (
                      <>
                        {" "}
                        <span aria-hidden="true">—</span>{" "}
                      </>
                    )}
                    {highlight && (
                      <span className="mt-footer-highlight font-medium">{highlight}</span>
                    )}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--mt-color-body)]">
                  {fc.showMarkets && marketsText && (
                    <span className="inline-flex items-center gap-2">
                      <Globe2 className="h-3.5 w-3.5 text-[var(--mt-color-muted)]" />
                      {marketsText}
                    </span>
                  )}
                  {fc.showTrustBadge && fc.trustBadgeText && (
                    <span className="inline-flex items-center gap-2">
                      <ShieldCheck className="h-3.5 w-3.5 text-[var(--mt-color-muted)]" />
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
                    successMessage={fc.subscribeSuccessMessage}
                  />
                )}

                {fc.showTopCtaButtons !== false && (
                  <div className="mt-footer-ctas flex flex-wrap items-center gap-2.5 lg:justify-end">
                    {secondaryLabel && (
                      <MtArrowButton href={fc.secondaryCtaHref || settings.secondaryCtaHref} variant="outline" size="sm">
                        {secondaryLabel}
                      </MtArrowButton>
                    )}
                    {primaryLabel && (
                      <MtArrowButton href={fc.primaryCtaHref || settings.primaryCtaHref} variant="primary" size="sm">
                        {primaryLabel}
                      </MtArrowButton>
                    )}
                  </div>
                )}
              </div>
            </div>
          </Container>
        </div>

        <Container className="pt-10 pb-0 sm:pt-14">
          <div className="mt-footer-cols grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2 sm:gap-y-9 lg:items-start">
            {showContactColumn && (
            <div data-reveal="" className="mt-footer-col-brand">
              {fc.showLogo && (
                <div className="mb-5">
                  <BrandMark brand={brand} tone="inverse" />
                </div>
              )}
              {hasContactContent && (
              <>
              {fc.contactHeading && (
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--mt-color-muted)]">
                  {fc.contactHeading}
                </p>
              )}
              <div className="mt-4 space-y-3 text-sm text-[var(--mt-color-body)]">
                {showContactLink && (
                  <p className="inline-flex items-center gap-2 font-medium text-[var(--mt-color-heading)]">
                    <Mail className="h-4 w-4 shrink-0 text-[var(--mt-color-accent)]" />
                    {contactHref.startsWith("/") ? (
                      <Link href={contactHref} className="break-all transition-colors hover:underline">
                        {contactLabel}
                      </Link>
                    ) : (
                      <a href={contactHref} className="break-all transition-colors hover:underline">
                        {contactLabel}
                      </a>
                    )}
                  </p>
                )}
                {showFounderLine && (
                  <p className="font-mono text-xs uppercase tracking-[0.12em] text-[var(--mt-color-muted)]">
                    {fc.founderPrefix} {founderName}
                  </p>
                )}
                <FooterSocialLinks
                  links={socialLinks}
                  companyName={settings.companyName}
                  heading={fc.socialHeading}
                  className="pt-2"
                />
              </div>
              </>
              )}
            </div>
            )}

            {showServices && (
            <div
              data-reveal=""
              className="mt-footer-col"
            >
              <FooterLinkGroup id="footer-core-systems" title={fc.servicesHeading}>
                <ul className="space-y-2.5 text-sm leading-5">
                  <FooterLinkItems items={settings.footerLinks.services} />
                </ul>
              </FooterLinkGroup>
            </div>
            )}

            {showSolutions && (
            <div
              data-reveal=""
              className="mt-footer-col"
            >
              <FooterLinkGroup id="footer-solutions" title={fc.solutionsHeading}>
                <ul className="space-y-2.5 text-sm leading-5">
                  <FooterLinkItems items={fc.solutionsLinks} />
                </ul>
              </FooterLinkGroup>
            </div>
            )}

            {showResources && (
            <div
              data-reveal=""
              className="mt-footer-col"
            >
              <FooterLinkGroup id="footer-resources" title={fc.resourcesHeading || "Resources"}>
                <ul className="space-y-2.5 text-sm leading-5">
                  <FooterLinkItems items={fc.resourcesLinks ?? []} />
                </ul>
              </FooterLinkGroup>
            </div>
            )}

            {(showCompany || showLegal) && (
            <div
              data-reveal=""
              className="mt-footer-pair grid gap-3 border-t border-[var(--mt-color-border)] pt-4 sm:col-span-2 sm:grid-cols-2 sm:gap-8 sm:pt-8"
            >
              {showCompany && (
              <FooterLinkGroup id="footer-company" title={fc.companyHeading} className="mt-footer-col">
                <ul className="space-y-2.5 text-sm leading-5">
                  <FooterLinkItems items={settings.footerLinks.company} />
                </ul>
              </FooterLinkGroup>
              )}

              {showLegal && (
              <FooterLinkGroup
                id="footer-governance"
                title={fc.legalHeading}
                className="mt-footer-col sm:border-l sm:border-[var(--mt-color-border)] sm:pl-6"
              >
                <ul className="space-y-2.5 text-sm leading-5">
                  <FooterLinkItems items={settings.footerLinks.legal} />
                  {fc.showCookieLink && (
                    <li>
                      <CookiePreferencesButton variant="footer-link" label={fc.cookieLabel} />
                    </li>
                  )}
                  {fc.showRssLink && (
                    <li>
                      <a
                        href="/feed.xml"
                        className="mt-footer-slash-link text-[var(--mt-color-body)]"
                      >
                        {fc.rssLabel}
                      </a>
                    </li>
                  )}
                </ul>
              </FooterLinkGroup>
              )}
            </div>
            )}
          </div>

          {fc.showBottomBar ? (
            <div
              data-reveal=""
              className="mt-footer-bottom-bar mt-light-surface mt-14 flex flex-col items-start justify-between gap-3 text-xs sm:flex-row sm:items-center"
            >
              <p className="font-medium text-ink-heading">
                {fc.copyrightOverride ||
                  `© ${settings.companyName} ${year}. All rights reserved.`}
              </p>
              {!socialInContactColumn && (
                <FooterSocialLinks links={socialLinks} companyName={settings.companyName} heading={fc.socialHeading} />
              )}
              {fc.bottomNote && (
                <p className="mt-footer-bottom-note max-w-2xl text-ink-body sm:text-right">
                  {fc.bottomNoteHref ? (
                    <a href={fc.bottomNoteHref} className="underline decoration-black/25 underline-offset-4 hover:decoration-black/60">
                      {fc.bottomNote}
                    </a>
                  ) : (
                    fc.bottomNote
                  )}
                </p>
              )}
            </div>
          ) : (
            <div className="pb-10" />
          )}
        </Container>
      </div>
    </footer>
  );
}
