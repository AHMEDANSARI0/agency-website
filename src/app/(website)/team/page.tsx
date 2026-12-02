import type { Metadata } from "next";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import { CheckCircle2, Globe2, ShieldCheck } from "lucide-react";
import {
  getCachedPublishedTeamMembers,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { AnimatedStrokeCounter } from "@/components/animations/AnimatedStrokeCounter";
import {
  SoaleArrowButton,
  SoaleCard,
  SoaleChip,
} from "@/components/ui/soale";
import { PageConversionBanner } from "@/components/sections/PageConversionBanner";
import { sanitizeSafeUrl } from "@/lib/validation/common";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticRouteMetadata("team");
}

export default async function TeamPage() {
  const [members, settings] = await Promise.all([
    getCachedPublishedTeamMembers(),
    getCachedSiteSettings(),
  ]);

  return (
    <div className="neuros-secondary-inner neuros-team-page neuros-light-surface bg-canvas text-ink-body">
      <PageHeader
        variant="editorial"
        pageSlug="team"
        breadcrumbs={[
          { label: "About", href: "/about" },
          { label: "Founder & Team" },
        ]}
        badge="Leadership & Delivery"
        title="Direct Principal Accountability on Every Engagement"
        description="When you work with OmniFlow, your workflow architecture, guardrails, and implementation are led directly by experienced engineering leadership — not passed off to unaccountable subcontractors."
      />

      <section className="py-16 sm:py-24">
        <Container className="space-y-12">
          <div className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-8">
            <div className="max-w-xl">
              <p className="font-mono text-xs font-medium tracking-[0.08em] text-ink-muted">
                / leadership &amp; specialists /
              </p>
              <h2
                data-reveal="heading"
                className="mt-2 font-heading text-2xl font-normal tracking-[-0.03em] text-ink-heading sm:text-4xl"
              >
                Senior engineering ownership on every workflow build.
              </h2>
            </div>
            <AnimatedStrokeCounter
              value={members.length}
              label={
                members.length === 1
                  ? "Published specialist"
                  : "Published specialists"
              }
            />
          </div>

          {members.map((member) => {
            const safeUrl =
              member.avatarUrl && !member.avatarUrl.includes("{{")
                ? sanitizeSafeUrl(member.avatarUrl)
                : null;
            const photo =
              safeUrl &&
              (safeUrl.startsWith("/") || /^https?:\/\//i.test(safeUrl))
                ? safeUrl
                : null;

            return (
              <SoaleCard
                motionId={"app-(website)-team-page.tsx:1:" + String(member.id)}
                key={member.id}
                as="article"
                elevated={member.isFounder}
                className="overflow-hidden p-7 sm:p-10"
              >
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
                  {/* Left Neuros Portrait / Monogram Panel */}
                  <div className="lg:col-span-4">
                    <div className="relative aspect-[4/4.2] overflow-hidden rounded-[22px] border border-line bg-[linear-gradient(145deg,#eef2f9_0%,#f8eef0_100%)]">
                      {photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={photo}
                          alt={member.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div
                          aria-label={`${member.name} avatar`}
                          className="grid h-full w-full place-items-center"
                        >
                          <span className="grid h-24 w-24 place-items-center rounded-full border border-line bg-surface font-heading text-3xl font-medium text-ink-heading shadow-sm">
                            {member.name
                              .split(" ")
                              .map((p) => p[0])
                              .join("")
                              .slice(0, 2)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Bio, Focus & Governance Column */}
                  <div className="lg:col-span-8">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h3 className="soale-h3 text-ink-heading">
                            {member.name}
                          </h3>
                          {member.isFounder && (
                            <SoaleChip active>Founder &amp; Principal</SoaleChip>
                          )}
                        </div>
                        <p className="mt-1.5 font-mono text-xs font-medium text-ink-muted">
                          / {member.role} /
                        </p>
                      </div>

                      <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-muted px-4 py-2 text-xs font-medium text-ink-heading">
                        <Globe2 className="h-4 w-4 text-ink-heading" />
                        <span>Serving: {member.regionsServed.join(" · ")}</span>
                      </div>
                    </div>

                    <p className="mt-6 max-w-3xl text-base leading-relaxed text-ink-body">
                      {member.bio}
                    </p>

                    <div className="mt-8 grid grid-cols-1 gap-6 border-t border-line pt-6 md:grid-cols-2">
                      <div>
                        <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted">
                          Core Engineering Focus Areas
                        </h4>
                        <ul className="mt-3.5 space-y-2.5">
                          {member.focusAreas.map((area) => (
                            <li
                              key={area}
                              className="flex items-center gap-2.5 text-sm font-medium text-ink-heading"
                            >
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-ink-heading" />
                              <span>{area}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="neuros-dark-surface rounded-[20px] border border-white/10 bg-[#1F1F1F] p-5 text-white">
                        <div className="flex items-center gap-2 text-slate-200">
                          <ShieldCheck className="h-4 w-4 text-[#ff856d]" />
                          <span className="font-mono text-xs font-semibold uppercase tracking-wider">
                            Engagement Standard
                          </span>
                        </div>
                        <p className="mt-2.5 text-xs leading-relaxed text-slate-200 sm:text-sm">
                          Every client receives written workflow specifications,
                          staged edge-case testing, and direct walkthroughs
                          across EST and GMT business hours.
                        </p>
                      </div>
                    </div>

                    <div className="mt-8 flex flex-wrap gap-3.5">
                      <SoaleArrowButton
                        href={settings.primaryCtaHref}
                        variant="primary"
                      >
                        Work Directly with {member.name.split(" ")[0]}
                      </SoaleArrowButton>
                      <SoaleArrowButton href="/how-it-works" variant="surface">
                        Review Delivery Process
                      </SoaleArrowButton>
                    </div>
                  </div>
                </div>
              </SoaleCard>
            );
          })}
        </Container>
      </section>

      <PageConversionBanner
        pageSlug="team"
        eyebrow="Start a Conversation"
        title="Discuss your workflow directly with Ahmed Ansari"
        description="Share your operational challenge via our structured intake form and receive a direct response within one business day."
        primaryLabel={settings.primaryCtaLabel}
        primaryHref={settings.primaryCtaHref}
      />
    </div>
  );
}
