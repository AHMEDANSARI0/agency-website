import { CheckCircle2, Globe2, ShieldCheck } from "lucide-react";
import { resolveInnerPageCopy } from "@/features/pages/inner-page-defaults";
import { Container } from "@/components/ui/Container";
import { AnimatedStrokeCounter } from "@/components/animations/AnimatedStrokeCounter";
import { WaveText } from "@/components/animations/WaveText";
import { MtArrowButton, MtCard, MtChip } from "@/components/ui/mt";
import { sanitizeSafeUrl } from "@/lib/validation/common";
import { labelLines, resolvePageLabels } from "@/features/pages/page-labels";
import type { InnerPageContext, InnerPageParts } from "@/features/inner-pages/inner-page-types";
import { resolveLocationLine } from "@/lib/site/location-line";

/**
 * Phase 37 — the Team page (moved from app/(website)/team/page.tsx):
 * header, page content and closing banner. Rendered by the public route
 * through <InnerPageView> and by the page builder canvas.
 */

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "ML";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function renderTeamPage({ settings, pageDoc, data }: InnerPageContext): InnerPageParts {
  const members = data.teamMembers ?? [];
  const copy = resolveInnerPageCopy(pageDoc, "team", settings);
  const L = resolvePageLabels(pageDoc, "team", settings);
  const location = resolveLocationLine(settings);
  const defaultFocus = labelLines(L.teamFocusDefault);

  return {
    className: "mt-secondary-inner mt-team-page mt-light-surface bg-canvas text-ink-body",
    header: {
      variant: "editorial",
      pageSlug: "team",
      breadcrumbs: [
          { label: L.teamCrumbParent, href: L.teamCrumbParentHref },
          { label: L.pageBreadcrumbLabel },
        ],
      badge: "/ leadership & delivery /",
      title: "Direct Principal Accountability on Every Engagement",
      description: "When you work with Montolab, your workflow architecture, guardrails, and implementation are led directly by experienced engineering leadership — not passed off to unaccountable subcontractors.",
    },
    body: (
      <>
        {members.length > 0 ? (
          <section className="py-16 sm:py-24">
            <Container className="space-y-12">
              <div className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-8">
                <div className="max-w-xl">
                  {copy.sectionEyebrow && (
                  <p className="font-mono text-xs font-medium tracking-[0.08em] text-primary">
                    {copy.sectionEyebrow}
                  </p>
                  )}
                  <h2
                    data-reveal="heading"
                    className="mt-h2 mt-2 text-ink-heading"
                  >
                    <WaveText text={copy.sectionHeading} />
                  </h2>
                </div>
                <AnimatedStrokeCounter
                  value={members.length}
                  label={
                    members.length === 1
                      ? L.teamCountOne
                      : L.teamCountMany
                  }
                />
              </div>

              {members.map((member) => {
                const safeUrl =
                  member.avatarUrl &&
                  !member.avatarUrl.includes("{{") &&
                  !member.avatarUrl.endsWith("logo-mark.svg") &&
                  !member.avatarUrl.endsWith("logo-symbol.svg")
                    ? sanitizeSafeUrl(member.avatarUrl)
                    : null;
                const realPhoto =
                  safeUrl &&
                  (safeUrl.startsWith("/") || /^https?:\/\//i.test(safeUrl))
                    ? safeUrl
                    : null;
                const initials = getInitials(member.name);

                return (
                  <MtCard
                    motionId={
                      "app-(website)-team-page.tsx:1:" + String(member.id)
                    }
                    key={member.id}
                    as="article"
                    elevated={member.isFounder}
                    className="group overflow-hidden p-7 sm:p-10"
                  >
                    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
                      <div className="lg:col-span-4">
                        {realPhoto ? (
                          <div className="relative aspect-[4/4.2] overflow-hidden rounded-[24px] border border-line bg-surface-muted">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={realPhoto}
                              alt={`${member.name} — ${member.role}`}
                              width={480}
                              height={504}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                            />
                          </div>
                        ) : (
                          <div className="relative flex aspect-[4/3.6] flex-col items-center justify-center overflow-hidden rounded-[24px] border border-line bg-[var(--mt-dark-island-surface)] p-8 text-center text-white">
                            <span className="font-heading text-6xl font-semibold tracking-tight text-white">
                              {initials}
                            </span>
                            <span className="mt-3 font-mono text-[11px] uppercase tracking-[0.16em] text-white/65">
                              {member.name}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="space-y-6 lg:col-span-8">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-3">
                              <h3 className="font-heading text-2xl font-semibold tracking-tight text-ink-heading sm:text-3xl">
                                {member.name}
                              </h3>
                              {member.isFounder && L.teamFounderChip && (
                                <MtChip active>{L.teamFounderChip}</MtChip>
                              )}
                            </div>
                            <p className="mt-1.5 font-mono text-xs text-primary">
                              / {member.role} /
                            </p>
                          </div>

                          {location && L.teamServingLabel && (
                          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-muted px-3.5 py-1.5 text-xs text-ink-heading">
                            <Globe2 className="h-3.5 w-3.5 text-primary" />
                            <span>
                              {`${L.teamServingLabel} `}{location}
                            </span>
                          </div>
                          )}
                        </div>

                        <p className="text-base leading-relaxed text-ink-body">
                          {member.bio}
                        </p>

                        <div className="grid grid-cols-1 gap-6 border-t border-line pt-6 md:grid-cols-2">
                          <div>
                            {L.teamFocusTitle && (
                            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                              {L.teamFocusTitle}
                            </p>
                            )}
                            <ul className="mt-3 space-y-2">
                              {(member.focusAreas?.length
                                ? member.focusAreas
                                : defaultFocus
                              ).map((skill: string) => (
                                <li
                                  key={skill}
                                  className="flex items-center gap-2.5 text-sm text-ink-heading"
                                >
                                  <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
                                  <span>{skill}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="mt-button-on-dark rounded-2xl border border-line bg-[var(--mt-dark-island-surface)] p-5 text-white">
                            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-white">
                              <ShieldCheck className="h-4 w-4 text-accent" />
                              <span>{L.teamStdTitle}</span>
                            </div>
                            {L.teamStdText && (
                            <p className="mt-2.5 text-xs leading-relaxed text-white/75">
                              {L.teamStdText}
                            </p>
                            )}
                            {L.teamStdBtnLabel && (
                            <div className="mt-4">
                              <MtArrowButton
                                href={L.teamStdBtnHref}
                                variant="surface"
                                size="sm"
                              >
                                {L.teamStdBtnLabel}
                              </MtArrowButton>
                            </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </MtCard>
                );
              })}
            </Container>
          </section>
        ) : null}
      </>
    ),
    banner: {
      pageSlug: "team",
      eyebrow: "/ direct review /",
      title: "Speak Directly With the Architect Building Your Workflow",
      description: "Share one operational bottleneck and get a candid, plain-English assessment of what to automate first.",
      primaryLabel: settings.primaryCtaLabel,
      primaryHref: settings.primaryCtaHref,
      secondaryLabel: "Inspect Published Blueprints",
      secondaryHref: "/case-studies",
    },
  };
}
