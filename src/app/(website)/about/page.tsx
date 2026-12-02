import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import { CheckCircle2, Globe2, ShieldCheck, Workflow } from "lucide-react";
import { getCachedSiteSettings } from "@/lib/cache/public-cache";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  SoaleArrowButton,
  SoaleCard,
  SoaleEyebrow,
} from "@/components/ui/soale";
import { PageConversionBanner } from "@/components/sections/PageConversionBanner";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("about");
}

const PRINCIPLES = [
  {
    num: "01",
    icon: ShieldCheck,
    title: "Truthful Positioning & Proof",
    detail:
      "Zero fake testimonials, inflated ROI claims, or unverified logos. Reference architectures and prototypes are always labeled honestly.",
  },
  {
    num: "02",
    icon: Workflow,
    title: "Cost-Controlled Architecture",
    detail:
      "We prioritize lean infrastructure and documented free-tier thresholds before recommending any paid third-party subscriptions.",
  },
  {
    num: "03",
    icon: Globe2,
    title: "US, UK & Canada Alignment",
    detail:
      "Structured communication, asynchronous progress demos, and overlapping EST/GMT business-hour collaboration.",
  },
  {
    num: "04",
    icon: CheckCircle2,
    title: "100% Client IP & Access Ownership",
    detail:
      "Every delivered workflow, prompt template, database schema, and operational runbook belongs to your business.",
  },
] as const;

export default async function AboutPage() {
  const settings = await getCachedSiteSettings();

  return (
    <div className="neuros-about-page neuros-light-surface bg-canvas text-ink-body">
      <PageHeader
        pageSlug="about"
        variant="editorial"
        breadcrumbs={[{ label: "About" }]}
        badge={`Founded by ${settings.founderName}`}
        title="Practical Engineering for Businesses That Value Reliability"
        description="OmniFlow was founded on a straightforward premise: growing service teams don’t need flashy AI gimmicks — they need dependable workflows that capture leads, answer routine questions accurately, and eliminate manual copy-paste."
        actions={
          <>
            <SoaleArrowButton href={settings.primaryCtaHref} variant="primary">
              {settings.primaryCtaLabel}
            </SoaleArrowButton>
            <SoaleArrowButton href="/team" variant="surface">
              Meet Leadership &amp; Team
            </SoaleArrowButton>
          </>
        }
      />

      {/* Recorded Neuros About editorial statement + 2-column story & dark accountability island (48-54s) */}
      <section className="border-b border-line py-20 sm:py-28">
        <Container>
          <div className="max-w-4xl">
            <p className="font-mono text-xs font-medium tracking-[0.08em] text-ink-muted">
              / about {settings.companyName.toLowerCase()} /
            </p>
            <h2
              data-reveal="heading"
              className="mt-3 font-heading text-3xl font-normal leading-[1.12] tracking-[-0.04em] text-ink-heading sm:text-5xl"
            >
              Deterministic rules where certainty matters, and{" "}
              <span className="neuros-gradient-phrase">
                policy-grounded AI
              </span>{" "}
              where language adds real operational speed.
            </h2>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
            <SoaleCard
              motionId="app-(website)-about-page.tsx:1"
              className="neuros-about-main p-7 sm:p-10 lg:col-span-7"
            >
              <SoaleEyebrow className="mb-5">Our Operating Standard</SoaleEyebrow>
              <h3 className="soale-h2 text-ink-heading">
                Why {settings.companyName} Exists
              </h3>
              <div className="mt-6 space-y-5 text-base leading-relaxed text-ink-body">
                <p>
                  Across the United States, United Kingdom, and Canada,
                  thousands of strong service businesses, independent
                  consultants, and small agencies lose hours every week to
                  fragmented tools — copying form entries into CRMs, chasing
                  missing onboarding info, and answering the same policy
                  questions repeatedly.
                </p>
                <p>
                  At the same time, many businesses have been burned by
                  over-promised AI tools that hallucinate policies, lock clients
                  into expensive SaaS tiers, or break silently when an upstream
                  API changes.
                </p>
                <p>
                  Led by founder{" "}
                  <strong className="text-ink-heading">
                    {settings.founderName}
                  </strong>
                  , {settings.companyName} takes an engineering-first approach:
                  deterministic business logic where rules are clear,
                  policy-grounded AI only where language understanding adds
                  genuine value, and complete transparency in everything we
                  build and publish.
                </p>
              </div>

              <div className="mt-8 flex flex-wrap gap-3.5 border-t border-line pt-6">
                <SoaleArrowButton href="/how-it-works" variant="surface">
                  See 4-Phase Process
                </SoaleArrowButton>
                <SoaleArrowButton href="/case-studies" variant="outline">
                  Workflow Blueprints
                </SoaleArrowButton>
              </div>
            </SoaleCard>

            <div className="neuros-dark-surface flex flex-col justify-between rounded-[25px] border border-white/12 bg-[#1F1F1F] p-7 text-white sm:p-10 lg:col-span-5">
              <div>
                <p className="font-mono text-xs tracking-[0.08em] text-slate-300">
                  / principal commitment /
                </p>
                <h3 className="mt-4 font-heading text-2xl font-normal leading-snug tracking-[-0.03em] text-white sm:text-3xl">
                  Direct architect involvement from scope review through
                  production handover.
                </h3>
                <p className="mt-4 text-sm leading-relaxed text-slate-200">
                  Every workflow ships inside your accounts with documented
                  schemas, human approval gates, and plain-English runbooks so
                  your team never faces vendor lock-in.
                </p>
              </div>

              <div className="mt-8 space-y-3 border-t border-white/12 pt-6 text-xs text-slate-300">
                <p>Regions: {settings.targetMarkets.join(" · ")}</p>
                <p>Schedule: {settings.supportHours}</p>
                <div className="pt-2">
                  <SoaleArrowButton href="/demos" variant="surface" size="sm">
                    Inspect Live Sandboxes
                  </SoaleArrowButton>
                </div>
              </div>
            </div>
          </div>

          {/* Recorded Neuros horizontal numbered operating rows (56-58s) */}
          <div className="neuros-about-principles mt-16 border-b border-line">
            {PRINCIPLES.map((principle) => {
              const Icon = principle.icon;
              return (
                <article
                  key={principle.title}
                  data-reveal="card"
                  className="grid grid-cols-1 items-start gap-4 border-t border-line py-7 md:grid-cols-[5rem_minmax(0,18rem)_minmax(0,1fr)] md:gap-8"
                >
                  <span className="font-mono text-sm font-semibold text-ink-muted">
                    {principle.num}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-surface-muted text-ink-heading">
                      <Icon className="h-4 w-4" />
                    </span>
                    <h3 className="font-heading text-lg font-medium tracking-[-0.02em] text-ink-heading">
                      {principle.title}
                    </h3>
                  </div>
                  <p className="text-sm leading-relaxed text-ink-body sm:text-base">
                    {principle.detail}
                  </p>
                </article>
              );
            })}
          </div>
        </Container>
      </section>

      <PageConversionBanner
        pageSlug="about"
        eyebrow="Direct Principal Collaboration"
        title="Speak directly with the architect building your system"
        description="No commission sales reps or junior handoffs. Share your operational bottleneck and receive an honest engineering assessment."
        primaryLabel={settings.primaryCtaLabel}
        primaryHref={settings.primaryCtaHref}
      />
    </div>
  );
}
