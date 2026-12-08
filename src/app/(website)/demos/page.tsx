import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import { ShieldCheck, Sparkles, Zap } from "lucide-react";
import {
  getCachedPageBySlug,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { resolveInnerPageCopy } from "@/features/pages/inner-page-defaults";
import { Container } from "@/components/ui/Container";
import { PageHeader, PageHeaderFallbackTitle } from "@/components/ui/PageHeader";
import { MtArrowButton, MtCard } from "@/components/ui/mt";
import { LazyInteractiveDemosHub } from "@/components/sections/LazyClientIslands";
import { PageConversionBanner } from "@/components/sections/PageConversionBanner";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import {
  buildBreadcrumbJsonLd,
  buildInteractiveDemosJsonLd,
} from "@/features/seo/json-ld";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("demos");
}

export default async function DemosPage() {
  const [settings, pageDoc] = await Promise.all([
    getCachedSiteSettings(),
    getCachedPageBySlug("demos"),
  ]);
  const copy = resolveInnerPageCopy(pageDoc, "demos", settings);
  const demoIcons = [Sparkles, ShieldCheck, Zap] as const;
  const demosSchema = buildInteractiveDemosJsonLd(settings);
  const breadcrumbSchema = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Interactive Demos", path: "/demos" },
  ]);

  return (
    <div className="mt-secondary-inner mt-demos-page mt-light-surface bg-canvas text-ink-body">
      <JsonLdScript data={[demosSchema, breadcrumbSchema]} />
      <PageHeaderFallbackTitle pageSlug="demos" />
      <PageHeader
        variant="image"
        pageSlug="demos"
        breadcrumbs={[{ label: "Interactive Demos" }]}
        badge="5 Live Interactive Sandboxes"
        title="See How Montolab Workflows Run Before You Book a Call"
        description="Try sample enquiries inside our live lead scorer, approved-FAQ support responder, workflow simulator, time-saved calculator, and readiness check."
        actions={
          <>
            <MtArrowButton href={settings.primaryCtaHref} variant="surface">
              {settings.primaryCtaLabel}
            </MtArrowButton>
            <MtArrowButton href="/services" variant="outline">
              View Services
            </MtArrowButton>
          </>
        }
      />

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

      <PageConversionBanner
        pageSlug="demos"
        eyebrow="Custom System Architecture"
        title="Want a workflow like these tailored to your own CRM and SOPs?"
        description="Tell us which process you tested above and what tools your team currently uses. We will map out a production implementation plan."
        primaryLabel={settings.primaryCtaLabel}
        primaryHref={`${settings.primaryCtaHref}${
          settings.primaryCtaHref.includes("?") ? "&" : "?"
        }source=demos_footer`}
        secondaryLabel="Compare Pricing Scopes"
        secondaryHref="/pricing"
      />
    </div>
  );
}
