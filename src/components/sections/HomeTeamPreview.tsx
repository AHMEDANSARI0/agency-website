import React from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Globe2, ShieldCheck } from "lucide-react";
import type { TeamMember } from "@/types/content";
import { AnimatedStrokeCounter } from "@/components/animations/AnimatedStrokeCounter";
import { WaveText } from "@/components/animations/WaveText";
import { HomeGradientOutlinePill } from "@/components/sections/home/HomeShared";
import { sanitizeSafeUrl } from "@/lib/validation/common";
import "@/styles/home-team.css";

interface HomeTeamPreviewProps {
  members: TeamMember[];
  title?: string;
  description?: string;
  eyebrow?: string;
  ctaLabel?: string;
  ctaHref?: string;
  counterValueOverride?: number;
  counterSuffixOverride?: string;
  counterLabelOverride?: string;
  variant?: "default" | "editorial-home";
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "ML";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function resolveRealPhotoUrl(
  avatarUrl: string | null | undefined
): string | null {
  if (
    !avatarUrl ||
    avatarUrl.includes("{{") ||
    avatarUrl.endsWith("logo-mark.svg") ||
    avatarUrl.endsWith("logo-symbol.svg")
  ) {
    return null;
  }
  const safe = sanitizeSafeUrl(avatarUrl);
  if (safe && (safe.startsWith("/") || /^https?:\/\//i.test(safe))) {
    return safe;
  }
  return null;
}

/**
 * Montolab Leadership & Principal Accountability section.
 * Strictly renders ONLY real published TeamMember records from the database.
 * Never fabricates extra team members or stock portraits; hides cleanly if empty.
 */
export function HomeTeamPreview({
  members,
  title,
  description,
  eyebrow,
  ctaLabel,
  ctaHref,
  counterValueOverride,
  counterSuffixOverride,
  counterLabelOverride,
}: HomeTeamPreviewProps) {
  const published = members
    .filter((member) => member.isPublished)
    .sort((a, b) => a.order - b.order);

  if (!published.length) return null;

  const resolvedHeading =
    title?.trim() ||
    "Direct principal ownership\non every workflow\narchitecture";
  const resolvedCounterVal =
    typeof counterValueOverride === "number" && counterValueOverride > 0
      ? counterValueOverride
      : published.length;
  const resolvedCounterSuffix =
    typeof counterSuffixOverride === "string" ? counterSuffixOverride : "";
  const resolvedCounterLabel =
    counterLabelOverride?.trim() ||
    (published.length === 1 ? "Published specialist" : "Published specialists");

  return (
    <div className="mt-team-area mt-team-home-masonry mt-light-surface">
      <div className="mt-team-masonry-split mt-team-split">
        <div className="mt-team-masonry-left mt-team-intro">
          <p className="mt-slash-eyebrow">
            {eyebrow?.trim() || "/ leadership /"}
          </p>
          <h2 data-reveal="heading" className="mt-editorial-h2">
            <WaveText text={resolvedHeading} />
          </h2>
          {description?.trim() ? (
            <p className="mt-team-description">{description.trim()}</p>
          ) : null}

          <div className="mt-team-masonry-counter">
            <AnimatedStrokeCounter
              value={resolvedCounterVal}
              suffix={resolvedCounterSuffix}
              label={resolvedCounterLabel}
            />
          </div>

          <div className="mt-8">
            <HomeGradientOutlinePill
              href={ctaHref?.trim() || "/team"}
              label={ctaLabel?.trim() || "Meet leadership"}
            />
          </div>
        </div>

        <div className="mt-team-masonry-right">
          {published.length === 1 ? (
            (() => {
              const founder = published[0];
              const realPhoto = resolveRealPhotoUrl(founder.avatarUrl);
              const initials = getInitials(founder.name);
              const focusAreas = founder.focusAreas?.length
                ? founder.focusAreas.slice(0, 4)
                : [
                    "Lead Qualification & CRM Architecture",
                    "Policy-Grounded AI Customer Support",
                    "Cross-System Operational Workflows",
                  ];
              return (
                <article
                  data-reveal="card"
                  className="rounded-[28px] border border-line bg-surface p-7 shadow-sm sm:p-9"
                >
                  <div className="flex flex-col gap-7 sm:flex-row sm:items-start">
                    <div className="shrink-0">
                      {realPhoto ? (
                        <div className="h-32 w-32 overflow-hidden rounded-[22px] border border-line bg-surface-muted">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={realPhoto}
                            alt={`${founder.name} — ${founder.role}`}
                            width={128}
                            height={128}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover object-top"
                          />
                        </div>
                      ) : (
                        <div
                          aria-label={`${founder.name} monogram`}
                          className="grid h-32 w-32 place-items-center rounded-[22px] border border-line bg-[var(--mt-dark-island-surface)] font-heading text-3xl font-semibold tracking-tight text-white shadow-inner"
                        >
                          {initials}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h3 className="font-heading text-2xl font-semibold tracking-tight text-ink-heading">
                              <Link
                                href="/team"
                                className="hover:text-primary"
                              >
                                {founder.name}
                              </Link>
                            </h3>
                            {founder.isFounder && (
                              <span className="rounded-full border border-[color-mix(in_srgb,var(--mt-color-accent)_25%,transparent)] bg-[color-mix(in_srgb,var(--mt-color-accent)_8%,transparent)] px-3 py-0.5 font-mono text-[11px] font-medium text-primary">
                                Founder & Principal
                              </span>
                            )}
                          </div>
                          <p className="mt-1 font-mono text-xs text-ink-muted">
                            / {founder.role} /
                          </p>
                        </div>

                        <Link
                          href="/team"
                          aria-label={`View ${founder.name} profile`}
                          className="mt-team-action grid h-10 w-10 place-items-center rounded-full border border-line-strong text-ink-heading transition-colors hover:border-transparent hover:bg-[var(--mt-btn-primary-bg)] hover:text-white"
                        >
                          <ArrowUpRight className="h-4 w-4" />
                        </Link>
                      </div>

                      <p className="text-sm leading-relaxed text-ink-body">
                        {founder.bio}
                      </p>

                      <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                        {focusAreas.map((area: string) => (
                          <div
                            key={area}
                            className="flex items-center gap-2 text-xs font-medium text-ink-heading"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent" />
                            <span>{area}</span>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-4 border-t border-line pt-4 text-xs text-ink-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <Globe2 className="h-3.5 w-3.5 text-primary" />
                          Serving US · UK · Canada
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <ShieldCheck className="h-3.5 w-3.5 text-accent" />
                          Direct principal delivery — no anonymous handoffs
                        </span>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })()
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              {published.map((member, idx) => {
                const realPhoto = resolveRealPhotoUrl(member.avatarUrl);
                const initials = getInitials(member.name);
                return (
                  <article
                    key={member.id}
                    data-reveal="card"
                    style={{ "--d": idx % 4 } as React.CSSProperties}
                    className="rounded-[24px] border border-line bg-surface p-6 shadow-sm"
                  >
                    <div className="flex items-center gap-4">
                      {realPhoto ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={realPhoto}
                          alt={`${member.name} — ${member.role}`}
                          width={64}
                          height={64}
                          loading="lazy"
                          decoding="async"
                          className="h-16 w-16 rounded-2xl object-cover"
                        />
                      ) : (
                        <div className="grid h-16 w-16 place-items-center rounded-2xl bg-[var(--mt-dark-island-surface)] font-heading text-lg font-semibold text-white">
                          {initials}
                        </div>
                      )}
                      <div>
                        <h3 className="font-heading text-lg font-semibold text-ink-heading">
                          <Link href="/team">{member.name}</Link>
                        </h3>
                        <p className="font-mono text-xs text-primary">
                          / {member.role} /
                        </p>
                      </div>
                    </div>
                    <p className="mt-4 text-sm leading-relaxed text-ink-body">
                      {member.bio}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
