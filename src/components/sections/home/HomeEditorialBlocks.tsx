import React from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { Container } from "@/components/ui/Container";
import {
  MtArrowButton,
  MtCard,
  MtChip,
  MtEyebrow,
  MtSectionHeader,
} from "@/components/ui/mt";
import { parseSafeMarkdown } from "@/features/blog/markdown";
import { stripAdminHintsFromMarkdown } from "@/lib/site/public-text";
import {
  CLIENT_PROFILES,
  GOVERNANCE_CARDS,
} from "@/features/home/home-static-content";
import {
  customSubtitleOr,
  customTitleOr,
} from "@/features/home/home-section-props";
import type {
  PageSectionBlock,
  ServiceCategoryPillar,
  SiteSettings,
} from "@/types/content";

/*
 * Server-rendered home page blocks with self-contained editorial markup.
 * NOTE: the `motionId` / `data-card-motion-id` values below are persisted card
 * motion keys (admin Card Motion settings) and must stay byte-identical, even
 * though they still reference the original route file name.
 */

type SectionProps = { section: PageSectionBlock };

/** services_overview — 5 practice pillars matrix. */
export function HomePillarsMatrixSection({
  section,
  pillars,
}: SectionProps & { pillars: ServiceCategoryPillar[] }) {
  return (
    <section
      id="pillars"
      className="bg-canvas-tertiary/35 py-20 sm:py-24"
    >
      <Container>
        <MtSectionHeader
          align="split"
          eyebrow="5 Architectural Pillars"
          title={customTitleOr(section, "Modular capabilities designed to compound as your operations grow.")}
          description={customSubtitleOr(section, "Adopt a single workflow first or connect sales intelligence, customer experience, operations, analytics, and custom AI systems over time.")}
          action={
            <MtArrowButton href="/services#pillars" variant="surface">
              Full Capabilities Matrix
            </MtArrowButton>
          }
        />

        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-5">
          {pillars.map((pillar, idx) => (
            <div
              key={pillar.id}
              style={{ "--d": idx } as React.CSSProperties}
            >
              <MtCard motionId={"app-(website)-page.tsx:2" + ":" + String(pillar.id)}
                interactive
                className="flex h-full flex-col justify-between p-5"
              >
                <div>
                  <span className="font-mono text-xs font-semibold text-primary">
                    Pillar 0{pillar.number}
                  </span>
                  <h3 className="mt-2 text-base font-semibold leading-snug text-ink-heading">
                    {pillar.name}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-ink-body">
                    {pillar.shortSummary}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-3.5">
                  {pillar.capabilities.slice(0, 2).map((cap) => (
                    <span
                      key={cap}
                      className="rounded-lg bg-surface-muted px-2.5 py-1 text-[0.7rem] font-medium text-ink-heading"
                    >
                      {cap}
                    </span>
                  ))}
                </div>
              </MtCard>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

/** industry_use_cases — who we help, 3 client profile cards. */
export function HomeClientProfilesSection({ section }: SectionProps) {
  return (
    <section
      id="solutions-fit"
      className="bg-canvas-tertiary/40 py-20 sm:py-28"
    >
      <Container>
        <MtSectionHeader
          align="split"
          eyebrow="Who We Partner With"
          title={customTitleOr(section, "Tailored for high-touch teams where responsiveness drives revenue.")}
          description={customSubtitleOr(section, "Whether you run a multi-location service business, an advisory practice, or a boutique agency, we design around your exact daily workflow.")}
          action={
            <MtArrowButton href="/solutions" variant="outline">
              Explore Solutions
            </MtArrowButton>
          }
        />

        <div className="mt-12 grid grid-cols-1 gap-7 lg:grid-cols-3">
          {CLIENT_PROFILES.map((profile, idx) => {
            const Icon = profile.icon;
            return (
              <div
                key={profile.id}
                style={{ "--d": idx } as React.CSSProperties}
              >
                <MtCard motionId={"app-(website)-page.tsx:3" + ":" + String(profile.id)}
                  interactive
                  className="flex h-full flex-col justify-between p-6 sm:p-7"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="grid h-11 w-11 place-items-center rounded-[15px] bg-accent-subtle text-primary">
                        <Icon className="h-5 w-5" />
                      </span>
                      <MtChip>{profile.badge}</MtChip>
                    </div>

                    <h3 className="mt-h3 mt-5 text-ink-heading">
                      {profile.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-ink-body">
                      {profile.summary}
                    </p>

                    <ul className="mt-5 space-y-2 border-t border-line pt-4">
                      {profile.outcomes.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2 text-xs leading-relaxed text-ink-body"
                        >
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 border-t border-line pt-4">
                    <MtArrowButton
                      href={profile.href}
                      variant="surface"
                      size="sm"
                    >
                      View Playbook
                    </MtArrowButton>
                  </div>
                </MtCard>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}

/** architecture_governance — safety, governance & ownership guardrails. */
export function HomeGovernanceSection({ section }: SectionProps) {
  return (
    <section
      id="architecture_governance"
      className="py-20 sm:py-28"
    >
      <Container>
        <MtSectionHeader
          align="center"
          eyebrow="Safety, Governance & Ownership"
          title={customTitleOr(section, "Reliability engineered in — never bolted on after launch.")}
          description={customSubtitleOr(section, "Fragile no-code chains and unconstrained prompts create risk. Every Montolab system enforces deterministic schemas, human approval gates, and complete client ownership.")}
        />

        <div className="mt-12 grid grid-cols-1 gap-7 lg:grid-cols-3">
          {GOVERNANCE_CARDS.map((card, idx) => {
            const Icon = card.icon;
            return (
              <div
                key={card.code}
                style={{ "--d": idx } as React.CSSProperties}
              >
                <MtCard motionId={"app-(website)-page.tsx:4" + ":" + String(card.code)} className="flex h-full flex-col justify-between p-6 sm:p-7">
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                        {card.code}
                      </span>
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <h3 className="mt-h3 mt-4 text-ink-heading">
                      {card.title}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-ink-body">
                      {card.summary}
                    </p>
                  </div>

                  <div className="mt-6 border-t border-line pt-4">
                    <MtChip>
                      <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                      {card.chip}
                    </MtChip>
                  </div>
                </MtCard>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}

/** how_it_works (process mode) — fixed-scope pricing note shown when pricing is hidden. */
export function HomeProcessPricingNote({
  statusBannerText,
}: {
  statusBannerText: string;
}) {
  return (
    <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border border-line-subtle bg-surface-card/75 px-6 py-5 backdrop-blur-md sm:flex-row sm:items-center">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-wider text-primary">
          Transparent Fixed-Scope Engagement
        </p>
        <p className="mt-1 text-sm text-ink-body">
          {statusBannerText?.trim()
            ? `${statusBannerText.trim()} — written deliverables, human approval gates, and 100% client code ownership.`
            : "Written deliverables, human approval gates, and 100% client code ownership."}
        </p>
      </div>
      <MtArrowButton href="/pricing" variant="surface" size="sm">
        View Pricing &amp; Scopes
      </MtArrowButton>
    </div>
  );
}

/** faq_section (FAQ mode) — closing review banner shown when no standalone CTA is visible. */
export function HomeFaqClosingBanner({ settings }: { settings: SiteSettings }) {
  return (
    <div
      data-card-motion-id="home-faq-cta"
      data-scroll-card=""
      className="mt-horizon-card mt-closing-banner mt-dark-surface mt-14 rounded-[25px] px-5 py-12 text-center sm:mt-16 sm:px-12 sm:py-18"
    >
      <div className="relative z-10 mx-auto max-w-2xl">
        <MtEyebrow className="mb-4">
          Free 25-Minute Workflow Review
        </MtEyebrow>
        <h2 className="mt-h2 text-ink-heading">
          Start with one bottleneck. Leave with a written plan.
        </h2>
        <p className="mx-auto mt-4 max-w-[54ch] text-sm leading-relaxed text-ink-body sm:text-base">
          Show us where leads, inbox replies, or handoffs slow
          your team down. You get a plain-English scope — zero
          obligation.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row sm:flex-wrap">
          <MtArrowButton
            href={settings.primaryCtaHref}
            variant="secondary"
          >
            {settings.primaryCtaLabel}
          </MtArrowButton>
          <MtArrowButton
            href={settings.secondaryCtaHref}
            variant="outline"
          >
            {settings.secondaryCtaLabel}
          </MtArrowButton>
        </div>

        <p className="mt-4 text-xs text-ink-muted">
          {settings.supportHours} · 100% Client-Owned Systems
        </p>
      </div>

      <div aria-hidden="true" className="mt-horizon-beam" />
    </div>
  );
}

/** rich_text — admin-authored safe markdown block. */
export function HomeRichTextSection({ section }: SectionProps) {
  const markdown =
    typeof section.config?.markdown === "string" ? section.config.markdown : "";
  const blocks = parseSafeMarkdown(stripAdminHintsFromMarkdown(markdown));
  return (
    <section className="py-14 sm:py-18">
      <Container>
        <MtCard motionId="app-(website)-page.tsx:6" className="mx-auto max-w-4xl p-7 sm:p-10">
          {section.title && (
            <h2
              data-ve-title=""
              className="mt-h2 text-ink-heading"
            >
              {section.title}
            </h2>
          )}
          {section.subtitle && (
            <p data-ve-subtitle="" className="mt-lead mt-3">
              {section.subtitle}
            </p>
          )}
          <div className="mt-6 space-y-4 text-sm leading-relaxed text-ink-body">
            {blocks.map((blk, i) =>
              blk.type === "p" ? (
                <p key={i}>{blk.text}</p>
              ) : blk.type === "h2" || blk.type === "h3" ? (
                <h3
                  key={i}
                  className="mt-h3 pt-2 text-ink-heading"
                >
                  {blk.text}
                </h3>
              ) : blk.type === "ul" ? (
                <ul
                  key={i}
                  className="list-disc space-y-1.5 pl-5 text-ink-body"
                >
                  {blk.items.map((item, j) => (
                    <li key={j}>{item}</li>
                  ))}
                </ul>
              ) : blk.type === "blockquote" ? (
                <blockquote
                  key={i}
                  className="border-l-2 border-primary/50 pl-4 italic text-ink-muted"
                >
                  {blk.text}
                </blockquote>
              ) : null
            )}
          </div>
        </MtCard>
      </Container>
    </section>
  );
}
