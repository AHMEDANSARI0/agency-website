import React from "react";
import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import Link from "next/link";
import {
  CheckCircle2,
  Database,
  FileCheck2,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";
import {
  getCachedPageBySlug,
  getCachedPublishedServices,
  getCachedServicePillars,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { resolveInnerPageCopy } from "@/features/pages/inner-page-defaults";
import { resolvePageLabels } from "@/features/pages/page-labels";
import { Container } from "@/components/ui/Container";
import { PageHeader, PageHeaderFallbackTitle } from "@/components/ui/PageHeader";
import {
  MtArrowButton,
  MtCard,
  MtChip,
  MtSectionHeader,
} from "@/components/ui/mt";
import { PageConversionBanner } from "@/components/sections/PageConversionBanner";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("services");
}

export default async function ServicesIndexPage() {
  const [services, pillars, settings, pageDoc] = await Promise.all([
    getCachedPublishedServices(),
    getCachedServicePillars(),
    getCachedSiteSettings(),
    getCachedPageBySlug("services"),
  ]);

  const orderedServices = [...services].sort((a, b) => a.order - b.order);
  const copy = resolveInnerPageCopy(pageDoc, "services", settings);
  const L = resolvePageLabels(pageDoc, "services");
  const deliverableIcons = [FileCheck2, ShieldCheck, Workflow, Database] as const;

  return (
    <div className="mt-services-page mt-light-surface bg-canvas text-ink-body">
      <PageHeaderFallbackTitle pageSlug="services" />
      <PageHeader
        pageSlug="services"
        variant="image"
        breadcrumbs={[{ label: L.svcBreadcrumbLabel }]}
        badge="AI & Workflow Services"
        title="Practical AI Workflows With Human Approval Built In"
        description="Start with one daily bottleneck or connect your wider stack. Every workflow includes strict validation rules, human sign-off on important steps, and 100% client ownership."
        actions={
          <>
            <MtArrowButton href={settings.primaryCtaHref} variant="surface">
              {settings.primaryCtaLabel}
            </MtArrowButton>
            <MtArrowButton href={L.svcDemoHref} variant="outline">
              {L.svcDemoLabel}
            </MtArrowButton>
          </>
        }
      />

      {copy.showBodySection && (
      <section className="mt-services-detail-list border-b border-line py-20 sm:py-28">
        <Container>
          <MtSectionHeader
            align="split"
            eyebrow={copy.sectionEyebrow}
            title={copy.sectionHeading}
            description={copy.bodyParagraph1}
            action={
              <MtArrowButton href={L.svcScopesHref} variant="outline" size="sm">
                {L.svcScopesLabel}
              </MtArrowButton>
            }
          />

          <div className="mt-14 space-y-8">
            {orderedServices.map((service, idx) => {
              const matchingPillar = pillars.find(
                (p) => p.slug === service.slug
              );
              const stickyTopPx = 128 + Math.min(idx, 5) * 14;

              return (
                <div
                  key={service.id}
                  id={service.slug === "ai-sales-intelligence" ? "pillars" : undefined}
                  style={
                    { "--service-sticky-top": `${stickyTopPx}px` } as React.CSSProperties
                  }
                  className="lg:sticky lg:[top:var(--service-sticky-top)]"
                >
                  <MtCard
                    motionId={
                      "app-(website)-services-page.tsx:1:" + String(service.id)
                    }
                    as="article"
                    elevated={service.isFlagshipPriority}
                    className="mt-service-index-card grid grid-cols-1 gap-8 p-6 sm:p-8 lg:grid-cols-[0.75fr_1fr] lg:gap-10 lg:p-10"
                  >
                    <div className="flex flex-col justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="rounded-full bg-[var(--mt-dark-island-surface)] px-3 py-1 font-mono text-xs font-semibold text-white">
                            0{idx + 1}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-muted px-3 py-1 font-mono text-[0.68rem] font-semibold uppercase tracking-wider text-ink-heading">
                            {service.isFlagshipPriority && (
                              <Sparkles className="h-3 w-3 text-accent" />
                            )}
                            {matchingPillar
                              ? `${L.svcPillarPrefix} 0${matchingPillar.number} · ${service.badgeLabel}`
                              : service.badgeLabel}
                          </span>
                        </div>

                        <h2 className="mt-h3 mt-5 text-ink-heading">
                          <Link
                            href={`/services/${service.slug}`}
                            className="mt-service-index-title transition-colors"
                          >
                            <span aria-hidden="true">/</span>
                            {service.title}
                            <span aria-hidden="true">/</span>
                          </Link>
                        </h2>

                        <p className="mt-3 text-sm leading-relaxed text-ink-body sm:text-base">
                          {service.shortSummary}
                        </p>
                      </div>

                      <div className="mt-7 flex flex-wrap items-center gap-3 border-t border-line pt-5">
                        <MtArrowButton
                          href={`/services/${service.slug}`}
                          variant={
                            service.isFlagshipPriority ? "primary" : "surface"
                          }
                          size="sm"
                        >
                          {L.svcSpecLabel}
                        </MtArrowButton>
                        <Link
                          href={`/contact?service=${encodeURIComponent(
                            service.slug
                          )}&intent=call&source=services_deck_${encodeURIComponent(
                            service.slug
                          )}`}
                          className="px-2 font-mono text-xs font-semibold text-ink-heading hover:underline"
                        >
                          {L.svcScopeLinkLabel}
                        </Link>
                      </div>
                    </div>

                    <div className="mt-media-frame flex flex-col justify-between border border-line bg-surface-muted/60 p-5 sm:p-7">
                      <div>
                        <p className="font-mono text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                          {L.svcOutcomesLabel}
                        </p>

                        <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {service.benefits.slice(0, 4).map((benefit) => (
                            <li
                              key={benefit}
                              className="flex items-start gap-2 rounded-2xl border border-line bg-surface p-3.5 text-xs leading-relaxed text-ink-heading"
                            >
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ink-heading" />
                              <span>{benefit}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-4">
                        {service.processSteps.slice(0, 4).map((step, sIdx) => (
                          <MtChip key={step.title} className="!bg-surface">
                            <span className="font-mono text-[0.68rem] text-ink-muted">
                              0{sIdx + 1}
                            </span>
                            <span>{step.title}</span>
                          </MtChip>
                        ))}
                      </div>
                    </div>
                  </MtCard>
                </div>
              );
            })}
          </div>
        </Container>
      </section>
      )}

      {copy.showSecondarySection && (
      <section className="py-20 sm:py-24">
        <Container>
          <MtSectionHeader
            eyebrow={copy.secondaryEyebrow}
            title={copy.secondaryHeading}
            description={copy.secondaryDescription}
          />

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {copy.innerCards.map((item, idx) => {
              const Icon = deliverableIcons[idx % deliverableIcons.length] ?? FileCheck2;
              return (
                <div
                  key={item.id || item.title}
                  style={{ "--d": idx } as React.CSSProperties}
                >
                  <MtCard
                    motionId={
                      "app-(website)-services-page.tsx:2:" + String(item.title)
                    }
                    className="h-full p-6"
                  >
                    <span className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface-muted text-ink-heading">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 text-base font-semibold text-ink-heading">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-ink-body sm:text-sm">
                      {item.description}
                    </p>
                  </MtCard>
                </div>
              );
            })}
          </div>
        </Container>
      </section>
      )}

      <PageConversionBanner
        pageSlug="services"
        eyebrow="Not Sure Where to Start?"
        title="Begin with one high-friction bottleneck"
        description="Most clients start by automating inbound lead qualification or routine customer support triage, then expand once the time savings are proven."
        primaryLabel={settings.primaryCtaLabel}
        primaryHref={settings.primaryCtaHref}
      />
    </div>
  );
}
