import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import { CheckCircle2, Globe2, ShieldCheck, Workflow } from "lucide-react";
import {
  getCachedPageBySlug,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { resolveInnerPageCopy } from "@/features/pages/inner-page-defaults";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { NeurosWaveText } from "@/components/animations/NeurosWaveText";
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

const PRINCIPLE_ICONS = [ShieldCheck, Workflow, Globe2, CheckCircle2] as const;

export default async function AboutPage() {
  const [settings, pageDoc] = await Promise.all([
    getCachedSiteSettings(),
    getCachedPageBySlug("about"),
  ]);
  const copy = resolveInnerPageCopy(pageDoc, "about", settings);

  return (
    <div className="neuros-about-page neuros-light-surface bg-canvas text-ink-body">
      <PageHeader
        pageSlug="about"
        variant="editorial"
        breadcrumbs={[{ label: "About" }]}
        badge={`Founded by ${settings.founderName}`}
        title="Practical Engineering for Businesses That Value Reliability"
        description="Montolab was founded on a straightforward premise: growing service teams don’t need flashy AI gimmicks — they need dependable workflows that capture leads, answer routine questions accurately, and eliminate manual copy-paste."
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

      {copy.showBodySection && (
        <section className="border-b border-line py-20 sm:py-28">
          <Container>
            <div className="max-w-4xl">
              <p className="font-mono text-xs font-medium tracking-[0.08em] text-[#e84c54]">
                {copy.sectionEyebrow}
              </p>
              <h2
                data-reveal="heading"
                className="soale-h2 mt-3 text-ink-heading"
              >
                <NeurosWaveText text={copy.sectionHeading} />{" "}
                {copy.accentPhrase && (
                  <>
                    <span className="neuros-gradient-phrase">
                      {copy.accentPhrase}
                    </span>{" "}
                  </>
                )}
                {copy.sectionHeadingSuffix}
              </h2>
            </div>

            <div className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
              <SoaleCard
                motionId="app-(website)-about-page.tsx:1"
                className="neuros-about-main p-7 sm:p-10 lg:col-span-7"
              >
                <SoaleEyebrow className="mb-5">{copy.cardEyebrow}</SoaleEyebrow>
                <h3 className="soale-h2 text-ink-heading">{copy.cardTitle}</h3>
                <div className="mt-6 space-y-5 text-base leading-relaxed text-ink-body">
                  {copy.bodyParagraph1 && <p>{copy.bodyParagraph1}</p>}
                  {copy.bodyParagraph2 && <p>{copy.bodyParagraph2}</p>}
                  {copy.bodyParagraph3 && <p>{copy.bodyParagraph3}</p>}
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

              {copy.showSecondarySection && (
                <div className="neuros-dark-surface flex flex-col justify-between rounded-[26px] border border-white/12 bg-[radial-gradient(56%_68%_at_86%_18%,rgba(232,76,84,0.26)_0%,rgba(59,91,219,0.16)_46%,transparent_78%),#18181b] p-7 text-white sm:p-10 lg:col-span-5">
                  <div>
                    <p className="font-mono text-xs tracking-[0.08em] text-[#ff8a84]">
                      {copy.secondaryEyebrow}
                    </p>
                    <h3 className="mt-4 font-heading text-2xl font-medium leading-snug tracking-[-0.03em] text-white sm:text-3xl">
                      {copy.secondaryHeading}
                    </h3>
                    <p className="mt-4 text-sm leading-relaxed text-white/80">
                      {copy.secondaryDescription}
                    </p>
                  </div>

                  <div className="mt-8 space-y-3 border-t border-white/12 pt-6 text-xs text-white/70">
                    <p>Regions: {settings.targetMarkets.join(" · ")}</p>
                    <p>Schedule: {settings.supportHours}</p>
                    <div className="pt-2">
                      <SoaleArrowButton href="/demos" variant="surface" size="sm">
                        Inspect Live Sandboxes
                      </SoaleArrowButton>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {copy.innerCards.length > 0 && (
              <div className="neuros-about-principles mt-16 border-b border-line">
                {copy.innerCards.map((principle, pIdx) => {
                  const Icon =
                    PRINCIPLE_ICONS[pIdx % PRINCIPLE_ICONS.length] ?? ShieldCheck;
                  return (
                    <article
                      key={principle.id || principle.title}
                      data-reveal="card"
                      className="grid grid-cols-1 items-start gap-4 border-t border-line py-7 md:grid-cols-[5rem_minmax(0,18rem)_minmax(0,1fr)] md:gap-8"
                    >
                      <span className="font-mono text-sm font-semibold text-ink-muted">
                        {principle.tag}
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
                        {principle.description}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}
          </Container>
        </section>
      )}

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
