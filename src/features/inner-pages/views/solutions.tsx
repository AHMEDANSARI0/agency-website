import Link from "next/link";
import {
  Briefcase,
  CheckCircle2,
  Globe2,
  Layers,
  Users,
} from "lucide-react";
import { resolveInnerPageCopy } from "@/features/pages/inner-page-defaults";
import { resolveLocationLine } from "@/lib/site/location-line";
import { resolveServiceLinks } from "@/features/services/service-links";
import { Container } from "@/components/ui/Container";
import {
  MtArrowButton,
  MtCard,
  MtChip,
} from "@/components/ui/mt";
import type { InnerPageContext, InnerPageParts } from "@/features/inner-pages/inner-page-types";
import { SOLUTION_SEGMENTS } from "@/features/inner-pages/solutions-segments";
import { fillLabelParts, labelLines, resolvePageLabels } from "@/features/pages/page-labels";

/**
 * Phase 37 — the Solutions page (moved from app/(website)/solutions/page.tsx):
 * header, page content and closing banner. Rendered by the public route
 * through <InnerPageView> and by the page builder canvas.
 */

/** Icons of the three industry profiles (texts: solutions-segments + page labels). */
const SEGMENT_ICONS = [Briefcase, Users, Layers] as const;

export function renderSolutionsPage({ settings, pageDoc, data }: InnerPageContext): InnerPageParts {
  const copy = resolveInnerPageCopy(pageDoc, "solutions", settings);
  const services = data.services ?? [];
  const locationLine = resolveLocationLine(settings);
  // Phase 48: the lists, box titles and buttons of every card are editable too.
  const L = resolvePageLabels(pageDoc, "solutions", settings);
  const resolvedSegments = SOLUTION_SEGMENTS.map((base, idx) => {
    const seg = {
      ...base,
      icon: SEGMENT_ICONS[idx % SEGMENT_ICONS.length] ?? Briefcase,
      bottlenecks: labelLines(L[`solInd${idx + 1}Bottlenecks`]),
      automations: labelLines(L[`solInd${idx + 1}Automations`]),
    };
    const override = copy.innerCards[idx];
    // Phase 39: links are built from PUBLISHED services only (never a dead slug).
    const recommendedLinks = resolveServiceLinks(services, seg.preferredServiceSlugs, 2);
    return override
      ? {
          ...seg,
          recommendedLinks,
          badge: override.tag || seg.badge,
          title: override.title || seg.title,
          summary: override.description || seg.summary,
        }
      : { ...seg, recommendedLinks };
  });

  return {
    className: "mt-secondary-inner mt-solutions-page mt-light-surface bg-canvas text-ink-body",
    header: {
      variant: "image",
      pageSlug: "solutions",
      breadcrumbs: [{ label: L.pageBreadcrumbLabel }],
      badge: "Industry Playbooks",
      title: "Automation Tailored to How Service Teams Actually Operate",
      description: "We focus exclusively on high-touch B2B and B2C service operations — where speed of response, accuracy, and client trust matter far more than novelty.",
    },
    body: (
      <>
        {/* Quick Anchor Bar */}
        <div className="border-b border-line bg-surface-card/70">
          <Container className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="flex flex-wrap items-center gap-2">
              {L.solJumpLabel && (
              <span className="font-mono text-xs uppercase tracking-wider text-ink-muted">
                {L.solJumpLabel}
              </span>
              )}
              {resolvedSegments.map((seg) => (
                <a
                  key={seg.id}
                  href={`#${seg.id}`}
                  className="mt-button mt-button-secondary px-4 py-1.5 text-xs font-semibold"
                >
                  {seg.badge}
                </a>
              ))}
            </div>
            {L.solDiagLabel && (
            <MtArrowButton
              href={L.solDiagHref}
              variant="outline"
              size="sm"
            >
              {L.solDiagLabel}
            </MtArrowButton>
            )}
          </Container>
        </div>

        {/* Sector Playbooks */}
        <section className="border-b border-line py-16 sm:py-24">
          <Container className="space-y-10">
            {resolvedSegments.map((seg) => {
              const Icon = seg.icon;
              return (
                <MtCard motionId={"app-(website)-solutions-page.tsx:1" + ":" + String(seg.id)}
                  key={seg.id}
                  as="article"
                  className="scroll-mt-28 p-6 sm:p-10"
                >
                  <div
                    id={seg.id}
                    className="flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-[15px] bg-accent-subtle text-primary">
                        <Icon className="h-5 w-5" />
                      </div>
                      <MtChip active>{seg.badge}</MtChip>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {seg.recommendedLinks.map((rec) => (
                        <Link
                          key={rec.href}
                          href={rec.href}
                          className="mt-button mt-button-secondary px-3.5 py-1.5 text-xs font-medium"
                        >
                          {rec.label}
                          <span className="mt-button-own-chev" aria-hidden="true">→</span>
                        </Link>
                      ))}
                    </div>
                  </div>

                  <h2 className="mt-h3 mt-5 text-ink-heading">{seg.title}</h2>
                  <p className="mt-3 max-w-3xl text-base leading-relaxed text-ink-body">
                    {seg.summary}
                  </p>

                  {(seg.bottlenecks.length > 0 || seg.automations.length > 0) && (
                  <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
                    {seg.bottlenecks.length > 0 && (
                    <div className="rounded-[20px] border border-line bg-surface-muted/80 p-5 sm:p-6">
                      {L.solBottlenecksTitle && (
                      <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted">
                        {L.solBottlenecksTitle}
                      </h3>
                      )}
                      <ul className="mt-3.5 space-y-2.5 text-sm text-ink-body">
                        {seg.bottlenecks.map((item) => (
                          <li key={item} className="flex items-start gap-2.5">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-status-warning" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    )}

                    {seg.automations.length > 0 && (
                    <div className="rounded-[20px] border border-primary/25 bg-accent-subtle/70 p-5 sm:p-6">
                      {L.solWorkflowsTitle && (
                      <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
                        {L.solWorkflowsTitle}
                      </h3>
                      )}
                      <ul className="mt-3.5 space-y-2.5 text-sm text-ink-heading">
                        {seg.automations.map((item) => (
                          <li key={item} className="flex items-start gap-2.5">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    )}
                  </div>
                  )}

                  {(L.solDiscussLabel || L.solSimLabel) && (
                  <div className="mt-8 flex flex-wrap items-center gap-3.5">
                    {L.solDiscussLabel && (
                    <MtArrowButton
                      href={`/contact?service=${encodeURIComponent(seg.badge)}`}
                      variant="primary"
                    >
                      {fillLabelParts(L.solDiscussLabel, { industry: seg.badge })}
                    </MtArrowButton>
                    )}
                    {L.solSimLabel && (
                    <MtArrowButton href={L.solSimHref} variant="surface">
                      {L.solSimLabel}
                    </MtArrowButton>
                    )}
                  </div>
                  )}
                </MtCard>
              );
            })}
          </Container>
        </section>

        {/* Regional Alignment Block — Phase 39: only when the owner set a location line */}
        {locationLine && (
        <section className="bg-canvas-tertiary/40 py-16 sm:py-20">
          <Container>
            <MtCard motionId="app-(website)-solutions-page.tsx:2" className="grid items-center gap-8 p-7 sm:p-10 lg:grid-cols-12">
              <div className="lg:col-span-8">
                {L.solWhereLabel && (
                <div className="inline-flex items-center gap-2 text-primary">
                  <Globe2 className="h-4 w-4" />
                  <span className="font-mono text-xs font-semibold uppercase tracking-wider">
                    {L.solWhereLabel}
                  </span>
                </div>
                )}
                <h2 className="mt-h3 mt-3 text-ink-heading">
                  {locationLine}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-ink-body sm:text-base">
                  {settings.supportHours?.trim() ? `${settings.supportHours.trim()}. ` : ""}
                  {L.solWhereText}
                </p>
              </div>
              {L.solWhereBtnLabel && (
              <div className="flex lg:col-span-4 lg:justify-end">
                <MtArrowButton href={L.solWhereBtnHref || settings.primaryCtaHref} variant="primary">
                  {L.solWhereBtnLabel}
                </MtArrowButton>
              </div>
              )}
            </MtCard>
          </Container>
        </section>
        )}
      </>
    ),
    banner: {
      pageSlug: "solutions",
      eyebrow: "Tailored Architecture",
      title: "Don’t see your exact industry listed?",
      description: "If your team handles inbound leads, customer enquiries, or multi-tool handoffs, we can design a reliable workflow around your stack.",
      primaryLabel: settings.primaryCtaLabel,
      primaryHref: settings.primaryCtaHref,
    },
  };
}
