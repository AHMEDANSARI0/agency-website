import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { MtCard } from "@/components/ui/mt";
import { CookiePreferencesButton } from "@/components/analytics/CookiePreferencesButton";
import { resolveInnerPageCopy } from "@/features/pages/inner-page-defaults";
import { fillLabelParts, resolvePageLabels } from "@/features/pages/page-labels";
import type { InnerPageContext, InnerPageParts } from "@/features/inner-pages/inner-page-types";

/**
 * Phase 37 — the Cookie policy page (moved from app/(website)/cookie-policy/page.tsx):
 * header, page content and closing banner. Rendered by the public route
 * through <InnerPageView> and by the page builder canvas.
 */

export function renderCookiePolicyPage({ settings, pageDoc }: InnerPageContext): InnerPageParts {
  const copy = resolveInnerPageCopy(pageDoc, "cookie-policy", settings);
  const L = resolvePageLabels(pageDoc, "cookie-policy", settings);
  const bottomLinks = [1, 2, 3]
    .map((n) => ({ parts: fillLabelParts(L[`legalLink${n}Label`] ?? "", { company: settings.companyName }), href: L[`legalLink${n}Href`] ?? "/" }))
    .filter((l) => l.parts.join("").trim());

  return {
    className: "mt-secondary-inner mt-light-surface bg-canvas text-ink-body",
    header: {
      variant: "editorial",
      pageSlug: "cookie-policy",
      breadcrumbs: [{ label: L.pageBreadcrumbLabel }],
      badge: "Privacy & Storage Controls",
      title: "Cookie & Local Storage Policy",
      description: [copy.sectionEyebrow, settings.companyName].filter(Boolean).join(" · "),
    },
    body: (
      <>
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
                  {L.cookiePrefsLabel && (
                  <div className="mt-5">
                    <CookiePreferencesButton variant="button" label={L.cookiePrefsLabel} />
                  </div>
                  )}
                </div>
              )}

              {bottomLinks.length > 0 && (
              <div className="flex flex-wrap gap-4 border-t border-line pt-6 text-xs font-semibold text-primary">
                {bottomLinks.map((l) => (
                  <Link key={`${l.href}-${l.parts.join("")}`} href={l.href} className="hover:underline">
                    {l.parts}
                  </Link>
                ))}
              </div>
              )}
            </MtCard>
          </Container>
        </section>
      </>
    ),
    banner: {
      pageSlug: "cookie-policy",
      onlyExplicitCta: true,
      title: "Privacy-first architecture by default",
      description: "Optional analytics stay disabled until explicit consent.",
      primaryLabel: settings.primaryCtaLabel,
      primaryHref: settings.primaryCtaHref,
    },
  };
}
