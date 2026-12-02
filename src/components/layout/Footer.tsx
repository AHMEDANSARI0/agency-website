import React from "react";
import Link from "next/link";
import "@/styles/neuros-footer.css";
import { Globe2, Mail, ShieldCheck } from "lucide-react";
import type { BrandAssetConfig } from "@/types/brand";
import type { SiteSettings } from "@/types/content";
import { BrandMark } from "@/components/ui/BrandMark";
import { Container } from "@/components/ui/Container";
import { SoaleArrowButton } from "@/components/ui/soale";
import { FooterLinkGroup } from "@/components/layout/FooterLinkGroup";
import { CookiePreferencesButton } from "@/components/analytics/CookiePreferencesButton";
import { hasConfiguredContactEmail } from "@/lib/placeholders";

interface FooterProps {
  brand: BrandAssetConfig;
  settings: SiteSettings;
}

export function Footer({ brand, settings }: FooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer
      data-ve-global-element="footer"
      className="px-3 pb-3 pt-6 sm:px-6 sm:pb-6 sm:pt-10"
    >
      <div className="neuros-footer neuros-dark-surface border border-[var(--of-color-border)] bg-[var(--of-surface-footer)] text-[var(--of-text-footer)]">
        <div className="border-b border-[var(--of-color-border)]">
          <Container className="py-8 sm:py-11">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-7">
                <BrandMark brand={brand} tone="inverse" />
                <p
                  data-reveal="heading"
                  className="neuros-footer-statement mt-6 max-w-2xl"
                >
                  <span>{settings.positioning}</span>{" "}
                  <span aria-hidden="true">—</span>{" "}
                  <span className="neuros-footer-highlight">
                    {settings.tagline}
                  </span>
                </p>
              </div>

              <div className="flex flex-col items-start gap-4 lg:col-span-5 lg:items-end">
                <div className="flex flex-wrap items-center gap-2.5">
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

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--of-color-body)] lg:justify-end">
                  <span className="inline-flex items-center gap-2">
                    <Globe2 className="h-3.5 w-3.5 text-[var(--of-color-muted)]" />
                    {settings.targetMarkets.join(" · ")}
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-[var(--of-color-muted)]" />
                    Human Approval Gates · 100% Client-Owned Systems
                  </span>
                </div>
              </div>
            </div>
          </Container>
        </div>

        <Container className="pt-10 pb-0 sm:pt-12">
          <div className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 sm:gap-y-9 lg:grid-cols-12 lg:items-start">
            <div data-reveal="" className="lg:col-span-3 lg:pr-6">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--of-color-muted)]">
                Direct Contact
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
                  Founder: {settings.founderName}
                </p>
              </div>
            </div>

            <div
              data-reveal=""
              className="lg:col-span-3 lg:border-l lg:border-[var(--of-color-border)] lg:pl-6"
            >
              <FooterLinkGroup id="footer-core-systems" title="Core Systems">
                <ul className="space-y-2.5 text-sm leading-5">
                  {settings.footerLinks.services
                    .filter((i) => i.isVisible)
                    .sort((a, b) => a.order - b.order)
                    .map((item) => (
                      <li key={item.id}>
                        <Link
                          href={item.href}
                          className="text-[var(--of-color-body)] transition-colors hover:text-[var(--of-color-heading)]"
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
              <FooterLinkGroup id="footer-solutions" title="Solutions & Lab">
                <ul className="space-y-2.5 text-sm leading-5">
                  <li>
                    <Link
                      href="/solutions"
                      className="text-[var(--of-color-body)] transition-colors hover:text-[var(--of-color-heading)]"
                    >
                      Industry Playbooks
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/how-it-works"
                      className="text-[var(--of-color-body)] transition-colors hover:text-[var(--of-color-heading)]"
                    >
                      Delivery Methodology
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/pricing"
                      className="text-[var(--of-color-body)] transition-colors hover:text-[var(--of-color-heading)]"
                    >
                      Scopes &amp; Pricing
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/demos"
                      className="text-[var(--of-color-body)] transition-colors hover:text-[var(--of-color-heading)]"
                    >
                      Interactive Demos Hub
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/demos?tab=savings-calculator"
                      className="text-[var(--of-color-body)] transition-colors hover:text-[var(--of-color-heading)]"
                    >
                      Savings Calculator
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/demos?tab=readiness-assessment"
                      className="text-[var(--of-color-body)] transition-colors hover:text-[var(--of-color-heading)]"
                    >
                      Readiness Assessment
                    </Link>
                  </li>
                </ul>
              </FooterLinkGroup>
            </div>

            <div
              data-reveal=""
              className="grid gap-3 border-t border-[var(--of-color-border)] pt-4 sm:col-span-2 sm:grid-cols-2 sm:gap-8 sm:pt-8 lg:col-span-3 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0"
            >
              <FooterLinkGroup id="footer-company" title="Company & proof">
                <ul className="space-y-2.5 text-sm leading-5">
                  {settings.footerLinks.company
                    .filter((i) => i.isVisible)
                    .sort((a, b) => a.order - b.order)
                    .map((item) => (
                      <li key={item.id}>
                        <Link
                          href={item.href}
                          className="text-[var(--of-color-body)] transition-colors hover:text-[var(--of-color-heading)]"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                </ul>
              </FooterLinkGroup>

              <FooterLinkGroup
                id="footer-governance"
                title="Governance"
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
                          className="text-[var(--of-color-body)] transition-colors hover:text-[var(--of-color-heading)]"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  <li>
                    <CookiePreferencesButton variant="footer-link" />
                  </li>
                  <li>
                    <a
                      href="/feed.xml"
                      className="text-[var(--of-color-body)] transition-colors hover:text-[var(--of-color-heading)]"
                    >
                      Insights RSS Feed
                    </a>
                  </li>
                </ul>
              </FooterLinkGroup>
            </div>
          </div>

          <div
            data-reveal=""
            className="neuros-footer-bottom-bar mt-12 flex flex-col items-start justify-between gap-3 text-xs sm:flex-row sm:items-center"
          >
            <p className="font-medium text-[#1b1d22]">
              © {settings.companyName} {year}. All rights reserved.
            </p>
            <p className="max-w-2xl text-[#4a4e58] sm:text-right">
              Engineered for service businesses, consultants &amp; boutique
              agencies · Zero fabricated claims.
            </p>
          </div>
        </Container>
      </div>
    </footer>
  );
}
