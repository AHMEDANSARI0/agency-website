import { CheckCircle2, Globe2, ShieldCheck, Workflow } from "lucide-react";
import { resolveInnerPageCopy } from "@/features/pages/inner-page-defaults";
import { Container } from "@/components/ui/Container";
import { WaveText } from "@/components/animations/WaveText";
import {
  MtArrowButton,
  MtCard,
  MtEyebrow,
} from "@/components/ui/mt";
import type { InnerPageContext, InnerPageParts } from "@/features/inner-pages/inner-page-types";
import { resolveLocationLine } from "@/lib/site/location-line";
import { resolvePageLabels } from "@/features/pages/page-labels";

/**
 * Phase 37 — the About page (moved from app/(website)/about/page.tsx):
 * header, page content and closing banner. Rendered by the public route
 * through <InnerPageView> and by the page builder canvas.
 */

const PRINCIPLE_ICONS = [ShieldCheck, Workflow, Globe2, CheckCircle2] as const;

export function renderAboutPage({ settings, pageDoc, data }: InnerPageContext): InnerPageParts {
  // Phase 40 (A8): the team button only when /team has published members.
  // (The page builder canvas passes no team list — the button stays visible there.)
  const showTeamLink = data?.teamMembers === undefined || data.teamMembers.length > 0;
  const copy = resolveInnerPageCopy(pageDoc, "about", settings);
  // Phase 48: every fixed word / button of this page is editable (Page content).
  const L = resolvePageLabels(pageDoc, "about", settings);
  const regions = resolveLocationLine(settings);

  return {
    className: "mt-about-page mt-light-surface bg-canvas text-ink-body",
    header: {
      pageSlug: "about",
      variant: "editorial",
      breadcrumbs: [{ label: L.pageBreadcrumbLabel }],
      badge: settings.founderName?.trim() ? `Founded by ${settings.founderName.trim()}` : undefined,
      title: "Practical Engineering for Businesses That Value Reliability",
      description: "Montolab was founded on a straightforward premise: growing service teams don’t need flashy AI gimmicks — they need dependable workflows that capture leads, answer routine questions accurately, and eliminate manual copy-paste.",
      buttons: [
        { label: settings.primaryCtaLabel, href: settings.primaryCtaHref, variant: "primary" },
        ...(showTeamLink ? [{ label: "Meet Leadership & Team", href: "/team", variant: "surface" as const }] : []),
      ],
    },
    body: (
      <>
        {copy.showBodySection && (
          <section className="border-b border-line py-20 sm:py-28">
            <Container>
              <div className="max-w-4xl">
                {copy.sectionEyebrow && (
                <p className="font-mono text-xs font-medium tracking-[0.08em] text-primary">
                  {copy.sectionEyebrow}
                </p>
                )}
                <h2
                  data-reveal="heading"
                  className="mt-h2 mt-3 text-ink-heading"
                >
                  <WaveText text={copy.sectionHeading} />{" "}
                  {copy.accentPhrase && (
                    <>
                      <span className="mt-gradient-phrase">
                        {copy.accentPhrase}
                      </span>{" "}
                    </>
                  )}
                  {copy.sectionHeadingSuffix}
                </h2>
              </div>

              <div className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
                <MtCard
                  motionId="app-(website)-about-page.tsx:1"
                  className="mt-about-main p-7 sm:p-10 lg:col-span-7"
                >
                  {copy.cardEyebrow && <MtEyebrow className="mb-5">{copy.cardEyebrow}</MtEyebrow>}
                  {copy.cardTitle && <h3 className="mt-h2 text-ink-heading">{copy.cardTitle}</h3>}
                  <div className="mt-6 space-y-5 text-base leading-relaxed text-ink-body">
                    {copy.bodyParagraph1 && <p>{copy.bodyParagraph1}</p>}
                    {copy.bodyParagraph2 && <p>{copy.bodyParagraph2}</p>}
                    {copy.bodyParagraph3 && <p>{copy.bodyParagraph3}</p>}
                  </div>

                  {(L.aboutCardBtn1Label || L.aboutCardBtn2Label) && (
                  <div className="mt-8 flex flex-wrap gap-3.5 border-t border-line pt-6">
                    {L.aboutCardBtn1Label && (
                    <MtArrowButton href={L.aboutCardBtn1Href} variant="surface">
                      {L.aboutCardBtn1Label}
                    </MtArrowButton>
                    )}
                    {L.aboutCardBtn2Label && (
                    <MtArrowButton href={L.aboutCardBtn2Href} variant="outline">
                      {L.aboutCardBtn2Label}
                    </MtArrowButton>
                    )}
                  </div>
                  )}
                </MtCard>

                {copy.showSecondarySection && (
                  <div className="mt-dark-surface flex flex-col justify-between rounded-[26px] border border-white/12 bg-[#18181b] bg-[radial-gradient(56%_68%_at_86%_18%,rgba(232,76,84,0.26)_0%,rgba(59,91,219,0.16)_46%,transparent_78%)] p-7 text-white sm:p-10 lg:col-span-5">
                    <div>
                      {copy.secondaryEyebrow && (
                      <p className="font-mono text-xs tracking-[0.08em] text-[var(--mt-dark-island-accent)]">
                        {copy.secondaryEyebrow}
                      </p>
                      )}
                      {copy.secondaryHeading && (
                      <h3 className="mt-4 font-heading text-2xl font-medium leading-snug tracking-[-0.03em] text-white sm:text-3xl">
                        {copy.secondaryHeading}
                      </h3>
                      )}
                      {copy.secondaryDescription && (
                      <p className="mt-4 text-sm leading-relaxed text-white/80">
                        {copy.secondaryDescription}
                      </p>
                      )}
                    </div>

                    <div className="mt-8 space-y-3 border-t border-white/12 pt-6 text-xs text-white/70">
                      {regions && L.aboutRegionsLabel && <p>{`${L.aboutRegionsLabel} `}{regions}</p>}
                      {L.aboutScheduleLabel && <p>{`${L.aboutScheduleLabel} `}{settings.supportHours}</p>}
                      {L.aboutDarkBtnLabel && (
                      <div className="pt-2">
                        <MtArrowButton href={L.aboutDarkBtnHref} variant="surface" size="sm">
                          {L.aboutDarkBtnLabel}
                        </MtArrowButton>
                      </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {copy.innerCards.length > 0 && (
                <div className="mt-about-principles mt-16 border-b border-line">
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
      </>
    ),
    banner: {
      pageSlug: "about",
      eyebrow: "Direct Principal Collaboration",
      title: "Speak directly with the architect building your system",
      description: "No commission sales reps or junior handoffs. Share your operational bottleneck and receive an honest engineering assessment.",
      primaryLabel: settings.primaryCtaLabel,
      primaryHref: settings.primaryCtaHref,
    },
  };
}
