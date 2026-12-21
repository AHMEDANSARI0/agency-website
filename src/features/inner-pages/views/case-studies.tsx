import { ShieldCheck } from "lucide-react";
import { resolveInnerPageCopy } from "@/features/pages/inner-page-defaults";
import { Container } from "@/components/ui/Container";
import { MtCard } from "@/components/ui/mt";
import { WorkFilterGrid } from "@/components/sections/WorkFilterGrid";
import { resolvePageLabels } from "@/features/pages/page-labels";
import type { InnerPageContext, InnerPageParts } from "@/features/inner-pages/inner-page-types";

/**
 * Phase 37 — the Case studies page (moved from app/(website)/case-studies/page.tsx):
 * header, page content and closing banner. Rendered by the public route
 * through <InnerPageView> and by the page builder canvas.
 */

export function renderCaseStudiesPage({ settings, pageDoc, data }: InnerPageContext): InnerPageParts {
  const items = data.caseStudies ?? [];
  const copy = resolveInnerPageCopy(pageDoc, "case-studies", settings);
  const L = resolvePageLabels(pageDoc, "case-studies", settings);

  return {
    className: "mt-secondary-inner mt-case-studies-page mt-light-surface bg-canvas text-ink-body",
    header: {
      variant: "image",
      pageSlug: "case-studies",
      breadcrumbs: [{ label: L.pageBreadcrumbLabel }],
      badge: "Verified Systems & Reference Architectures",
      title: "Case Studies, Prototypes & Workflow Blueprints",
      description: "In-depth operational breakdowns covering the business bottleneck, system architecture, technologies used, and verified checkpoints — explicitly labeled to distinguish authorized client builds from internal prototypes.",
      buttons: [
        { label: settings.primaryCtaLabel, href: settings.primaryCtaHref, variant: "surface" },
        { label: "Test Live Simulators", href: "/demos", variant: "outline" },
      ],
    },
    body: (
      <>
        <section className="py-14 sm:py-20">
          <Container>
            {copy.showBodySection && (
              <MtCard motionId="app-(website)-case-studies-page.tsx:1" className="mb-10 flex items-start gap-3 border-primary/25 bg-accent-subtle/60 p-4 text-xs text-ink-body sm:items-center sm:px-6 sm:text-sm">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary sm:mt-0" />
                <span>
                  <strong className="text-ink-heading">{copy.sectionEyebrow}</strong>{" "}
                  {copy.sectionHeading}
                </span>
              </MtCard>
            )}

            <WorkFilterGrid items={items} labels={L} />
          </Container>
        </section>
      </>
    ),
    banner: {
      pageSlug: "case-studies",
      title: "Have a Similar Operational Bottleneck?",
      description: "Book a free 25-minute workflow review and we will map a written automation scope tailored to your stack.",
      primaryLabel: settings.primaryCtaLabel,
      primaryHref: settings.primaryCtaHref,
    },
  };
}
