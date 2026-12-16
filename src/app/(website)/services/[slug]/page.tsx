import type { Metadata } from "next";
import { buildEntryMetadata } from "@/lib/seo/entry-metadata";
import Link from "next/link";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import {
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  Layers,
  Plus,
  ShieldCheck,
  UserCheck,
  Workflow,
} from "lucide-react";
import {
  getCachedActiveRedirects,
  getCachedBrandAssets,
  getCachedPageBySlug,
  getCachedPublishedCaseStudies,
  getCachedPublishedServices,
  getCachedServiceBySlug,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  MtArrowButton,
  MtCard,
  MtChip,
  MtEyebrow,
} from "@/components/ui/mt";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import {
  buildBreadcrumbJsonLd,
  buildFaqPageJsonLd,
  buildServiceJsonLd,
} from "@/features/seo/json-ld";
import { faqsForSchema } from "@/features/seo/page-structured-data";
import { getServiceConversionBlueprint } from "@/features/services/blueprint";
import { isPublishedServiceHref } from "@/features/services/service-links";
import { PageConversionBanner } from "@/components/sections/PageConversionBanner";
import { fillLabel, resolvePageLabels } from "@/features/pages/page-labels";
import { isSafeRedirectRule, safeRedirectDestination } from "@/lib/security/redirect-safety";

export const revalidate = 86400;

export async function generateStaticParams() {
  const services = await getCachedPublishedServices();
  return services.map((s) => ({ slug: s.slug }));
}

const LEGACY_SERVICE_SLUG_REDIRECTS: Record<string, string> = {
  "ai-lead-generation": "/services/lead-management",
  "ai-lead-generation-qualification": "/services/lead-management",
  "ai-lead-qualification-routing": "/services/lead-management",
  "lead-qualification": "/services/lead-management",
  "customer-support-ai": "/services/ai-customer-support",
  "ai-customer-support-assistants": "/services/ai-customer-support",
  "ai-support": "/services/ai-customer-support",
  "business-process-automation": "/services/workflow-automation",
  "ai-workflow-automation": "/services/workflow-automation",
  "process-automation": "/services/workflow-automation",
  "sales-automation": "/services/ai-sales-intelligence",
  "crm-pipeline-automation": "/services/ai-sales-intelligence",
  "customer-experience": "/services/ai-customer-experience",
  "client-onboarding-automation": "/services/ai-customer-experience",
  "operations-automation": "/services/ai-operations",
  "ai-strategy-workflow-audits": "/services/ai-operations",
  "data-analytics": "/services/ai-analytics",
  "reporting-operations-dashboards": "/services/ai-analytics",
  "custom-ai": "/services/custom-ai-systems",
  "internal-ai-tools-custom-portals": "/services/custom-ai-systems",
};

interface ServiceDetailProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ServiceDetailProps): Promise<Metadata> {
  const { slug } = await params;
  // Metadata for the page itself; legacy aliases redirect before they render.
  const service = await getCachedServiceBySlug(slug);
  if (!service || service.status !== "published") {
    return {
      title: "Service Not Found",
      robots: { index: false, follow: false },
    };
  }
  const settings = await getCachedSiteSettings();
  return buildEntryMetadata({
    title: service.title,
    description: service.shortSummary,
    path: `/services/${service.slug}`,
    shareKey: `services/${service.slug}`,
    brandAssets: await getCachedBrandAssets(),
    seo: service.seo,
    brand: settings.companyName,
  });
}

export default async function ServiceDetailPage({ params }: ServiceDetailProps) {
  const { slug } = await params;

  const [service, allServices, caseStudies, settings] = await Promise.all([
    getCachedServiceBySlug(slug),
    getCachedPublishedServices(),
    getCachedPublishedCaseStudies(),
    getCachedSiteSettings(),
  ]);

  // Phase 39 (A3): an old alias only redirects to a service that is actually
  // published — never 301 → 404. Otherwise an admin redirect rule or the
  // /services hub (temporary, so it recovers once the service is published).
  const mappedLegacyTarget = LEGACY_SERVICE_SLUG_REDIRECTS[slug.toLowerCase()];
  if (mappedLegacyTarget && !(service && service.status === "published")) {
    if (isPublishedServiceHref(mappedLegacyTarget, allServices)) permanentRedirect(mappedLegacyTarget);
  }

  if (!service || service.status !== "published") {
    const targetPath = `/services/${slug}`.toLowerCase();
    const redirects = await getCachedActiveRedirects();
    const dbRule = redirects.find(
      (r) => r.sourcePath.replace(/\/+$/, "").toLowerCase() === targetPath
    );
    const safeDestination = dbRule && isSafeRedirectRule(dbRule.sourcePath, dbRule.destinationPath)
      ? safeRedirectDestination(dbRule.destinationPath)
      : null;
    if (dbRule && safeDestination) {
      if (dbRule.permanent) permanentRedirect(safeDestination);
      redirect(safeDestination);
    }
    if (mappedLegacyTarget) redirect("/services");
    notFound();
  }

  const servicesPageDoc = await getCachedPageBySlug("services");
  const blueprint = getServiceConversionBlueprint(service);
  // Phase 22: template labels are edited on the Services page (Page texts).
  const L = resolvePageLabels(servicesPageDoc, "services");
  const vars = { service: service.title, count: allServices.length };
  const relatedCaseStudies = caseStudies.filter((c) =>
    c.relatedServiceSlugs.includes(service.slug)
  );
  const relatedServices = allServices
    .filter((s) => s.slug !== service.slug)
    .slice(0, 3);

  const discoveryCtaHref = `/contact?service=${encodeURIComponent(
    service.slug
  )}&intent=call&source=service_${encodeURIComponent(service.slug)}`;
  const demoHref = `/demos?tab=${encodeURIComponent(blueprint.demo.tabId)}`;

  const structuredData = [
    buildServiceJsonLd(service, settings),
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: L.svcBreadcrumbLabel, path: "/services" },
      { name: service.title, path: `/services/${service.slug}` },
    ]),
    // Phase 44 (C7): FAQPage only because these FAQs are shown on this page.
    ...(faqsForSchema(service.faqs).length > 0 ? [buildFaqPageJsonLd(faqsForSchema(service.faqs))] : []),
  ];

  return (
    <div className="mt-secondary-inner mt-light-surface bg-canvas text-ink-body">
      <JsonLdScript data={structuredData} />
      <PageHeader
        variant="image"
        breadcrumbs={[
          { label: L.svcBreadcrumbLabel, href: "/services" },
          { label: service.title },
        ]}
        badge={service.badgeLabel}
        title={service.title}
        description={blueprint.outcomeHeadline || service.shortSummary}
        actions={
          <>
            <MtArrowButton href={discoveryCtaHref} variant="surface">
              {L.sdCallLabel}
            </MtArrowButton>
            <MtArrowButton href={demoHref} variant="outline">
              {blueprint.demo.ctaLabel}
            </MtArrowButton>
          </>
        }
      />

      <section className="border-b border-line py-16 sm:py-24">
        <Container className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Main 10-Part Business & Implementation Breakdown */}
          <div className="space-y-8 lg:col-span-8">
            {/* 1. Business Problem & Proposed Solution */}
            <MtCard motionId="app-(website)-services-slug-page.tsx:1" className="p-6 sm:p-9">
              <MtEyebrow className="mb-4">
                {L.sdS1Eyebrow}
              </MtEyebrow>
              <h2 className="mt-h3 text-ink-heading">
                {L.sdS1Title}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-ink-body">
                {service.problemStatement}
              </p>

              <div className="mt-6 rounded-[20px] border border-primary/25 bg-accent-subtle p-5 sm:p-6">
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
                  {L.sdS1Box}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-heading sm:text-base">
                  {service.solutionOverview}
                </p>
              </div>
            </MtCard>

            {/* 2. What Gets Automated vs. What Stays With Your Team */}
            <MtCard motionId="app-(website)-services-slug-page.tsx:2" className="p-6 sm:p-9">
              <MtEyebrow className="mb-4">
                {L.sdS2Eyebrow}
              </MtEyebrow>
              <h2 className="mt-h3 text-ink-heading">
                {L.sdS2Title}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-ink-body">
                {L.sdS2Text}
              </p>

              <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="rounded-[20px] border border-primary/25 bg-accent-subtle/75 p-5">
                  <div className="flex items-center gap-2 text-primary">
                    <Workflow className="h-4 w-4" />
                    <h3 className="font-mono text-xs font-semibold uppercase tracking-wider">
                      {L.sdS2Auto}
                    </h3>
                  </div>
                  <ul className="mt-4 space-y-2.5">
                    {blueprint.whatGetsAutomated.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2.5 text-xs leading-relaxed text-ink-heading sm:text-sm"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-[20px] border border-line bg-surface-muted p-5">
                  <div className="flex items-center gap-2 text-ink-heading">
                    <UserCheck className="h-4 w-4 text-primary" />
                    <h3 className="font-mono text-xs font-semibold uppercase tracking-wider">
                      {L.sdS2Human}
                    </h3>
                  </div>
                  <ul className="mt-4 space-y-2.5">
                    {blueprint.staysHumanControlled.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2.5 text-xs leading-relaxed text-ink-body sm:text-sm"
                      >
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </MtCard>

            {/* 3. Step-by-Step System Operation */}
            <MtCard motionId="app-(website)-services-slug-page.tsx:3" className="p-6 sm:p-9">
              <MtEyebrow className="mb-4">{L.sdS3Eyebrow}</MtEyebrow>
              <h2 className="mt-h3 text-ink-heading">
                {L.sdS3Title}
              </h2>
              <ol className="mt-6 space-y-3.5">
                {service.processSteps.map((step, index) => (
                  <li
                    key={step.title}
                    className="flex items-start gap-4 rounded-[18px] border border-line bg-surface-muted/75 p-4 sm:p-5"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary font-mono text-xs font-semibold text-primary-foreground">
                      0{index + 1}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-ink-heading sm:text-base">
                        {step.title}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-ink-body">
                        {step.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </MtCard>

            {/* 4. Relevant Integrations */}
            <MtCard motionId="app-(website)-services-slug-page.tsx:4" className="p-6 sm:p-9">
              <MtEyebrow className="mb-4">
                {L.sdS4Eyebrow}
              </MtEyebrow>
              <h2 className="mt-h3 text-ink-heading">
                {L.sdS4Title}
              </h2>
              <p className="mt-2 text-sm text-ink-body">
                {L.sdS4Text}
              </p>

              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {blueprint.integrations.map((group) => (
                  <div
                    key={group.category}
                    className="rounded-[18px] border border-line bg-surface-muted/65 p-4"
                  >
                    <p className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-primary">
                      <Cpu className="h-3.5 w-3.5" />
                      <span>{group.category}</span>
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {group.tools.map((tool) => (
                        <MtChip key={tool} className="!bg-surface">
                          {tool}
                        </MtChip>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </MtCard>

            {/* 5. Implementation Process */}
            <MtCard motionId="app-(website)-services-slug-page.tsx:5" className="p-6 sm:p-9">
              <MtEyebrow className="mb-4">
                {L.sdS5Eyebrow}
              </MtEyebrow>
              <h2 className="mt-h3 text-ink-heading">
                {L.sdS5Title}
              </h2>
              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {blueprint.implementationProcess.map((milestone) => (
                  <div
                    key={milestone.stage}
                    className="flex flex-col justify-between rounded-[18px] border border-line bg-surface-muted/75 p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-primary">
                          {milestone.stage}
                        </span>
                        <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 font-mono text-[0.68rem] text-ink-muted">
                          {milestone.timeframe}
                        </span>
                      </div>
                      <h3 className="mt-2.5 text-sm font-semibold text-ink-heading">
                        {milestone.title}
                      </h3>
                    </div>
                    <p className="mt-3 border-t border-line pt-3 text-xs text-ink-body">
                      <strong className="text-ink-heading">{L.sdDeliverableLabel}</strong>{" "}
                      {milestone.deliverable}
                    </p>
                  </div>
                ))}
              </div>
            </MtCard>

            {/* 6. Expected Outcomes & Sector Use Cases */}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <MtCard motionId="app-(website)-services-slug-page.tsx:6" className="p-6">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
                  {L.sdS6Eyebrow}
                </p>
                <h2 className="mt-2.5 text-lg font-semibold text-ink-heading">
                  {L.sdS6Title}
                </h2>
                <ul className="mt-4 space-y-2.5">
                  {service.benefits.map((benefit) => (
                    <li
                      key={benefit}
                      className="flex items-start gap-2.5 text-sm text-ink-body"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </MtCard>

              <MtCard motionId="app-(website)-services-slug-page.tsx:7" className="p-6">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
                  {L.sdFitEyebrow}
                </p>
                <h2 className="mt-2.5 text-lg font-semibold text-ink-heading">
                  {L.sdFitTitle}
                </h2>
                <ul className="mt-4 space-y-3">
                  {service.useCases.map((uc) => (
                    <li
                      key={uc.industry}
                      className="rounded-2xl border border-line bg-surface-muted p-3.5"
                    >
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-heading">
                        <Layers className="h-3.5 w-3.5 text-primary" />
                        <span>{uc.industry}</span>
                      </p>
                      <p className="mt-1 text-xs text-ink-body">{uc.scenario}</p>
                      <p className="mt-1 font-mono text-[0.68rem] text-primary">
                        {uc.outcome}
                      </p>
                    </li>
                  ))}
                </ul>
              </MtCard>
            </div>

            {/* 7. Live Interactive Demo Card */}
            <MtCard motionId="app-(website)-services-slug-page.tsx:8" elevated className="border-primary/30 p-6 sm:p-9">
              <MtEyebrow className="mb-4">{blueprint.demo.badge}</MtEyebrow>
              <h2 className="mt-h3 text-ink-heading">
                {blueprint.demo.title}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-ink-body sm:text-base">
                {blueprint.demo.description}
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3.5">
                <MtArrowButton href={demoHref} variant="primary">
                  {blueprint.demo.ctaLabel}
                </MtArrowButton>
                <MtArrowButton href={discoveryCtaHref} variant="surface">
                  {L.sdCallLabel}
                </MtArrowButton>
              </div>
            </MtCard>

            {/* 8. Service-Specific FAQs */}
            {service.faqs.length > 0 && (
              <MtCard motionId="app-(website)-services-slug-page.tsx:9" className="p-6 sm:p-9">
                <MtEyebrow className="mb-4">{L.sdFaqEyebrow}</MtEyebrow>
                <h2 className="mt-h3 text-ink-heading">
                  {fillLabel(L.sdFaqTitle, vars)}
                </h2>
                <div className="mt-6 space-y-3">
                  {service.faqs.map((faq) => (
                    <details
                      key={faq.question}
                      className="more rounded-[18px] border border-line bg-surface-muted/75 px-5 py-4"
                    >
                      <summary className="flex items-center justify-between gap-4 text-left text-sm font-semibold text-ink-heading">
                        <span>{faq.question}</span>
                        <span className="more-icon grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-surface text-primary">
                          <Plus className="h-4 w-4" />
                        </span>
                      </summary>
                      <p className="mt-3 border-t border-line pt-3 text-sm leading-relaxed text-ink-body">
                        {faq.answer}
                      </p>
                    </details>
                  ))}
                </div>
              </MtCard>
            )}
          </div>

          {/* Right Sticky Sidebar */}
          <aside className="space-y-6 lg:col-span-4">
            <div className="sticky top-28 space-y-6">
              <MtCard motionId="app-(website)-services-slug-page.tsx:10" elevated className="p-6 sm:p-7">
                <MtChip active>{service.categoryName}</MtChip>
                <h2 className="mt-h4 mt-4 text-ink-heading">
                  {fillLabel(L.sdSideTitle, vars)}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-ink-body">
                  {L.sdSideText}
                </p>

                <div className="mt-6 flex flex-col gap-3">
                  <MtArrowButton
                    href={discoveryCtaHref}
                    variant="primary"
                    className="w-full justify-between"
                  >
                    {L.sdCallLabel}
                  </MtArrowButton>
                  <MtArrowButton
                    href={demoHref}
                    variant="surface"
                    size="sm"
                    className="w-full justify-between"
                  >
                    {blueprint.demo.ctaLabel}
                  </MtArrowButton>
                </div>

                <ul className="mt-6 space-y-2.5 border-t border-line pt-5 text-xs text-ink-body">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>{L.sdSidePoint1}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>{L.sdSidePoint2}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>{L.sdSidePoint3}</span>
                  </li>
                </ul>

                {relatedCaseStudies.length > 0 && (
                  <div className="mt-6 border-t border-line pt-5">
                    <p className="font-mono text-[0.7rem] font-semibold uppercase tracking-wider text-ink-muted">
                      {L.sdCasesLabel}
                    </p>
                    <ul className="mt-2.5 space-y-2">
                      {relatedCaseStudies.map((cs) => (
                        <li key={cs.id}>
                          <Link
                            href={`/case-studies/${cs.slug}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                          >
                            <span>{cs.title}</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </MtCard>
            </div>
          </aside>
        </Container>
      </section>

      {/* Related Systems */}
      {relatedServices.length > 0 && (
        <section className="bg-canvas-tertiary/40 py-16 sm:py-20">
          <Container>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="mt-h3 text-ink-heading">
                {L.sdRelatedTitle}
              </h2>
              <MtArrowButton href="/services" variant="outline" size="sm">
                {fillLabel(L.sdAllLabel, vars)}
              </MtArrowButton>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              {relatedServices.map((rel) => (
                <Link key={rel.id} href={`/services/${rel.slug}`} className="group">
                  <MtCard motionId={"app-(website)-services-slug-page.tsx:11" + ":" + String(rel.id)} interactive className="h-full p-6">
                    <MtChip>{rel.badgeLabel}</MtChip>
                    <h3 className="mt-4 text-base font-semibold text-ink-heading group-hover:text-primary">
                      {rel.title}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-body">
                      {rel.shortSummary}
                    </p>
                  </MtCard>
                </Link>
              ))}
            </div>
          </Container>
        </section>
      )}

      <PageConversionBanner
        eyebrow={L.sdBannerEyebrow}
        title={fillLabel(L.sdBannerTitle, vars)}
        description={L.sdBannerText}
        primaryLabel={L.sdCallLabel}
        primaryHref={discoveryCtaHref}
        secondaryLabel={blueprint.demo.ctaLabel}
        secondaryHref={demoHref}
      />
    </div>
  );
}
