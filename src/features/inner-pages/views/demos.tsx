import { ShieldCheck, Sparkles, Zap } from "lucide-react";
import { resolveInnerPageCopy } from "@/features/pages/inner-page-defaults";
import { Container } from "@/components/ui/Container";
import { MtCard } from "@/components/ui/mt";
import { LazyInteractiveDemosHub } from "@/components/sections/LazyClientIslands";
import { resolvePageLabels } from "@/features/pages/page-labels";
import type { InnerPageContext, InnerPageParts } from "@/features/inner-pages/inner-page-types";

/**
 * Phase 37 — the Demos page (moved from app/(website)/demos/page.tsx):
 * header, page content and closing banner. Rendered by the public route
 * through <InnerPageView> and by the page builder canvas.
 */

export function renderDemosPage({ settings, pageDoc }: InnerPageContext): InnerPageParts {
  const copy = resolveInnerPageCopy(pageDoc, "demos", settings);
  const L = resolvePageLabels(pageDoc, "demos", settings);
  const demoIcons = [Sparkles, ShieldCheck, Zap] as const;

  return {
    className: "mt-secondary-inner mt-demos-page mt-light-surface bg-canvas text-ink-body",
    header: {
      variant: "image",
      pageSlug: "demos",
      breadcrumbs: [{ label: L.pageBreadcrumbLabel }],
      badge: "5 Live Interactive Sandboxes",
      title: "See How Montolab Workflows Run Before You Book a Call",
      description: "Try sample enquiries inside our live lead scorer, approved-FAQ support responder, workflow simulator, time-saved calculator, and readiness check.",
      buttons: [
        { label: settings.primaryCtaLabel, href: settings.primaryCtaHref, variant: "surface" },
        { label: "View Services", href: "/services", variant: "outline" },
      ],
    },
    body: (
      <>
        {copy.showBodySection && (
        <div className="border-b border-line bg-canvas-tertiary/45 py-6">
          <Container className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {copy.innerCards.map((item, idx) => {
              const Icon = demoIcons[idx % demoIcons.length] ?? Sparkles;
              return (
                <MtCard motionId={"app-(website)-demos-page.tsx:1:" + String(item.title)}
                  key={item.id || item.title}
                  className="flex items-start gap-3.5 p-4 sm:p-5"
                >
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-accent-subtle text-primary">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-ink-heading sm:text-sm">
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-body">
                      {item.description}
                    </p>
                  </div>
                </MtCard>
              );
            })}
          </Container>
        </div>
        )}

        <section className="py-14 sm:py-20">
          <Container>
            <LazyInteractiveDemosHub />
          </Container>
        </section>
      </>
    ),
    banner: {
      pageSlug: "demos",
      eyebrow: "Custom System Architecture",
      title: "Want a workflow like these tailored to your own CRM and SOPs?",
      description: "Tell us which process you tested above and what tools your team currently uses. We will map out a production implementation plan.",
      primaryLabel: settings.primaryCtaLabel,
      primaryHref: `${settings.primaryCtaHref}${
          settings.primaryCtaHref.includes("?") ? "&" : "?"
        }source=demos_footer`,
      secondaryLabel: "Compare Pricing Scopes",
      secondaryHref: "/pricing",
    },
  };
}
