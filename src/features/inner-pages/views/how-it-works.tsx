import { CheckCircle2, ShieldCheck } from "lucide-react";
import { resolveInnerPageCopy } from "@/features/pages/inner-page-defaults";
import { Container } from "@/components/ui/Container";
import {
  MtArrowButton,
  MtCard,
  MtChip,
  MtSectionHeader,
} from "@/components/ui/mt";
import {
  LazyBeforeAfterWorkflowCompare,
  LazyMtProcessSection,
  LazyWorkflowDiagram,
} from "@/components/sections/LazyClientIslands";
import { labelLines, resolvePageLabels } from "@/features/pages/page-labels";
import { PROCESS_PHASES_4 } from "@/components/sections/mt/process-phases";
import type { InnerPageContext, InnerPageParts } from "@/features/inner-pages/inner-page-types";

/**
 * Phase 37 — the How it works page (moved from app/(website)/how-it-works/page.tsx):
 * header, page content and closing banner. Rendered by the public route
 * through <InnerPageView> and by the page builder canvas.
 */

const PROCESS_STAGES = [
  {
    step: "Phase 01",
    title: "Operational Bottleneck & Data Review",
    summary:
      "We map your current lead, support, or internal process end-to-end — identifying where manual entry, delayed responses, or unclear ownership cost your team time.",
    outputs: [
      "Current-state workflow map & bottleneck priority score",
      "Clear recommendation on deterministic rules vs. bounded AI",
      "Transparent scope, milestone schedule, and tool cost breakdown",
    ],
  },
  {
    step: "Phase 02",
    title: "Architecture, Guardrails & Fallback Design",
    summary:
      "Before writing production integrations, we define validation schemas, duplicate-prevention logic, human escalation rules, and failure recovery paths.",
    outputs: [
      "Input validation & CRM field mapping specification",
      "Approved knowledge boundaries for any AI-assisted steps",
      "Dead-letter / fallback alert plan so zero enquiries are ever lost",
    ],
  },
  {
    step: "Phase 03",
    title: "Staged Implementation & Edge-Case Testing",
    summary:
      "We build and verify the workflow in a controlled staging environment using realistic test payloads — without disrupting your live client channels.",
    outputs: [
      "End-to-end integration across forms, CRM, email, and notifications",
      "Edge-case & malformed-input verification checklist",
      "Live walkthrough with your team prior to production cutover",
    ],
  },
  {
    step: "Phase 04",
    title: "Production Launch, Documentation & Handover",
    summary:
      "Your business retains full ownership and admin control. We provide plain-English runbooks, train your team, and monitor post-launch stability.",
    outputs: [
      "Full administrative ownership of workflows, prompts, and credentials",
      "Concise operational runbook & troubleshooting guide",
      "Optional ongoing iteration as your volume scales",
    ],
  },
];

export function renderHowItWorksPage({ settings, pageDoc }: InnerPageContext): InnerPageParts {
  const copy = resolveInnerPageCopy(pageDoc, "how-it-works", settings);
  // Phase 48: the process strip, section headings and the boundaries box are editable.
  const L = resolvePageLabels(pageDoc, "how-it-works", settings);
  const strip = {
    eyebrow: L.hiwProcEyebrow,
    title: L.hiwProcTitle,
    description: L.hiwProcText,
    actionLabel: L.hiwProcBtnLabel,
    actionHref: L.hiwProcBtnHref,
    ofWord: L.hiwProcOf,
    resumeLabel: L.hiwProcResume,
    note: L.hiwProcNote,
    ctaLabel: L.hiwProcCtaLabel,
    ctaHref: L.hiwProcCtaHref,
    phases: PROCESS_PHASES_4.map((p, i) => ({
      ...p,
      phaseLabel: L[`hiwP${i + 1}Label`] ?? p.phaseLabel,
      duration: L[`hiwP${i + 1}Duration`] ?? p.duration,
      title: L[`hiwP${i + 1}Title`] ?? p.title,
      detail: L[`hiwP${i + 1}Text`] ?? p.detail,
      deliverable: L[`hiwP${i + 1}Deliverable`] ?? p.deliverable,
      checkpoints: labelLines(L[`hiwP${i + 1}Points`]),
    })),
  };
  const autoPoints = labelLines(L.hiwAutoPoints);
  const humanPoints = labelLines(L.hiwHumanPoints);
  const stages = copy.innerCards.map((card, idx) => ({
    step: card.tag || PROCESS_STAGES[idx]?.step || `Phase 0${idx + 1}`,
    title: card.title,
    summary: card.description,
    outputs:
      card.bullets && card.bullets.length > 0
        ? card.bullets
        : (PROCESS_STAGES[idx]?.outputs ?? [
            "Documented operational scope & validation rules",
            "Verified staging implementation & fallback checks",
            "100% client ownership & plain-English runbook",
          ]),
  }));

  return {
    className: "mt-secondary-inner mt-how-it-works-page mt-light-surface bg-canvas text-ink-body",
    header: {
      variant: "image",
      pageSlug: "how-it-works",
      breadcrumbs: [{ label: L.pageBreadcrumbLabel }],
      badge: "4-Phase Delivery",
      title: "Four Clear Steps From Workflow Review to Handover",
      description: "Reliable automation comes from clear rules, human approval gates, and a clean handover. Here is exactly how an engagement with Montolab runs from day one.",
      buttons: [
        { label: settings.primaryCtaLabel, href: settings.primaryCtaHref, variant: "surface" },
        { label: "See live demo", href: "/demos", variant: "outline" },
      ],
    },
    body: (
      <>
        {/* Interactive 10-Stage Scroll-Linked Montolab Process Pills */}
        <section className="border-b border-line py-20 sm:py-28">
          <Container>
            <LazyMtProcessSection content={strip} />
          </Container>
        </section>

        {/* 4 Milestone Deliverable Cards + Interactive Pipeline Visualizers */}
        <section className="border-b border-line bg-canvas-tertiary/35 py-20 sm:py-28">
          <Container className="space-y-16">
            <div className="grid grid-cols-1 gap-7 lg:grid-cols-2">
              {stages.map((stage) => (
                <MtCard motionId={"app-(website)-how-it-works-page.tsx:1" + ":" + String(stage.step)}
                  key={stage.step}
                  className="flex flex-col justify-between p-6 sm:p-8"
                >
                  <div>
                    <MtChip active>{stage.step}</MtChip>
                    <h2 className="mt-h3 mt-4 text-ink-heading">
                      {stage.title}
                    </h2>
                    <p className="mt-2.5 text-sm leading-relaxed text-ink-body">
                      {stage.summary}
                    </p>
                  </div>

                  <div className="mt-6 border-t border-line pt-4">
                    {L.hiwMilestoneLabel && (
                    <p className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      {L.hiwMilestoneLabel}
                    </p>
                    )}
                    <ul className="mt-3 space-y-2">
                      {stage.outputs.map((out) => (
                        <li
                          key={out}
                          className="flex items-start gap-2 text-xs text-ink-body sm:text-sm"
                        >
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                          <span>{out}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </MtCard>
              ))}
            </div>

            <div>
              <MtSectionHeader
                eyebrow={L.hiwDiagEyebrow}
                title={L.hiwDiagTitle}
                description={L.hiwDiagText}
                className="mb-8"
              />
              <LazyWorkflowDiagram />
            </div>

            <div>
              <MtSectionHeader
                eyebrow={L.hiwCmpEyebrow}
                title={L.hiwCmpTitle}
                description={L.hiwCmpText}
                className="mb-8"
              />
              <LazyBeforeAfterWorkflowCompare />
            </div>
          </Container>
        </section>

        {/* Human-in-the-Loop Boundaries */}
        <section className="py-20 sm:py-24">
          <Container>
            <MtCard motionId="app-(website)-how-it-works-page.tsx:2" className="p-7 sm:p-10">
              {L.hiwBoundEyebrow && (
              <div className="flex items-center gap-2 text-primary">
                <ShieldCheck className="h-5 w-5" />
                <span className="font-mono text-xs font-semibold uppercase tracking-wider">
                  {L.hiwBoundEyebrow}
                </span>
              </div>
              )}
              {L.hiwBoundTitle && (
              <h2 className="mt-h3 mt-3 text-ink-heading">
                {L.hiwBoundTitle}
              </h2>
              )}

              <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
                {(L.hiwAutoTitle || autoPoints.length > 0) && (
                <div className="rounded-[20px] border border-primary/25 bg-accent-subtle/75 p-5 sm:p-6">
                  {L.hiwAutoTitle && (
                  <h3 className="text-sm font-semibold text-ink-heading">
                    {L.hiwAutoTitle}
                  </h3>
                  )}
                  {autoPoints.length > 0 && (
                  <ul className="mt-3 space-y-2 text-xs text-ink-heading sm:text-sm">
                    {autoPoints.map((point) => (
                      <li key={point}>{`• ${point}`}</li>
                    ))}
                  </ul>
                  )}
                </div>
                )}

                {(L.hiwHumanTitle || humanPoints.length > 0) && (
                <div className="rounded-[20px] border border-line bg-surface-muted p-5 sm:p-6">
                  {L.hiwHumanTitle && (
                  <h3 className="text-sm font-semibold text-ink-heading">
                    {L.hiwHumanTitle}
                  </h3>
                  )}
                  {humanPoints.length > 0 && (
                  <ul className="mt-3 space-y-2 text-xs text-ink-body sm:text-sm">
                    {humanPoints.map((point) => (
                      <li key={point}>{`• ${point}`}</li>
                    ))}
                  </ul>
                  )}
                </div>
                )}
              </div>

              {L.hiwBoundBtnLabel && (
              <div className="mt-7">
                <MtArrowButton
                  href={L.hiwBoundBtnHref}
                  variant="outline"
                  size="sm"
                >
                  {L.hiwBoundBtnLabel}
                </MtArrowButton>
              </div>
              )}
            </MtCard>
          </Container>
        </section>
      </>
    ),
    banner: {
      pageSlug: "how-it-works",
      eyebrow: "Step 01 Starts Here",
      title: "Ready to map out your highest-leverage automation?",
      description: "Book a 25-minute discovery call and receive a straightforward written blueprint for your workflow.",
      primaryLabel: settings.primaryCtaLabel,
      primaryHref: settings.primaryCtaHref,
    },
  };
}
