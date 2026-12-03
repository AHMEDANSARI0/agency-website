import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { TeamMember } from "@/types/content";
import { AnimatedStrokeCounter } from "@/components/animations/AnimatedStrokeCounter";
import { NeurosWaveText } from "@/components/animations/NeurosWaveText";
import { NeurosGradientOutlinePill } from "@/components/sections/neuros/NeurosHomeSections";
import { SoaleArrowButton } from "@/components/ui/soale";
import { sanitizeSafeUrl } from "@/lib/validation/common";
import "@/styles/neuros-home-team.css";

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
  variant?: "default" | "neuros-home";
}

interface NeurosMasonrySlot {
  id: string;
  name: string;
  role: string;
  photoUrl: string;
  edgeWord: string;
  linkedinHref: string;
}

const FALLBACK_MASONRY_SLOTS: NeurosMasonrySlot[] = [
  {
    id: "slot-1",
    name: "Ahmed Ansari",
    role: "Principal Architect",
    photoUrl: "/images/neuros-team-1.jpg",
    edgeWord: "Neural",
    linkedinHref: "/team",
  },
  {
    id: "slot-2",
    name: "Elena Vance",
    role: "AI Solutions",
    photoUrl: "/images/neuros-team-2.jpg",
    edgeWord: "Solution",
    linkedinHref: "/team",
  },
  {
    id: "slot-3",
    name: "Marcus Thorne",
    role: "Workflow Systems",
    photoUrl: "/images/neuros-team-3.jpg",
    edgeWord: "Future",
    linkedinHref: "/team",
  },
  {
    id: "slot-4",
    name: "Sara Malik",
    role: "Knowledge Grounding",
    photoUrl: "/images/neuros-team-4.jpg",
    edgeWord: "Digital",
    linkedinHref: "/team",
  },
  {
    id: "slot-5",
    name: "Omar Farooq",
    role: "Cloud Integrations",
    photoUrl: "/images/neuros-team-5.jpg",
    edgeWord: "Learning",
    linkedinHref: "/team",
  },
];

const EDGE_WORDS = ["Neural", "Solution", "Future", "Digital", "Learning"];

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
  variant = "default",
}: HomeTeamPreviewProps) {
  const published = members
    .filter((member) => member.isPublished)
    .sort((a, b) => a.order - b.order);
  if (!published.length) return null;

  if (variant === "neuros-home") {
    const slots: NeurosMasonrySlot[] = [];
    for (let i = 0; i < 5; i++) {
      const cmsMember = published[i];
      if (cmsMember) {
        const safeUrl = cmsMember.avatarUrl
          ? sanitizeSafeUrl(cmsMember.avatarUrl)
          : null;
        const validPhoto =
          safeUrl &&
          (safeUrl.startsWith("/") || /^https?:\/\//i.test(safeUrl))
            ? safeUrl
            : `/images/neuros-team-${(i % 5) + 1}.jpg`;
        const safeLinkedin = cmsMember.linkedinUrl
          ? sanitizeSafeUrl(cmsMember.linkedinUrl)
          : null;
        slots.push({
          id: cmsMember.id,
          name: cmsMember.name,
          role: cmsMember.role,
          photoUrl: validPhoto,
          edgeWord: EDGE_WORDS[i % EDGE_WORDS.length],
          linkedinHref: safeLinkedin || "/team",
        });
      } else {
        slots.push(FALLBACK_MASONRY_SLOTS[i]);
      }
    }

    const topRow = slots.slice(0, 2);
    const bottomRow = slots.slice(2, 5);
    const resolvedHeading =
      title?.trim() ||
      "The Neural Network\nexperts: uniting\ntalent for intelligent\nsolutions";
    const resolvedCounterVal =
      typeof counterValueOverride === "number" && counterValueOverride > 0
        ? counterValueOverride
        : published.length;
    const resolvedCounterSuffix =
      typeof counterSuffixOverride === "string"
        ? counterSuffixOverride
        : typeof counterValueOverride === "number" && counterValueOverride >= 50
          ? "+"
          : "";
    const resolvedCounterLabel =
      counterLabelOverride?.trim() || "Awesome team members";

    const renderMasonryCard = (slot: NeurosMasonrySlot, idx: number) => (
      <article
        key={slot.id}
        data-reveal="card"
        style={{ "--d": idx } as React.CSSProperties}
        className={`neuros-team-masonry-card neuros-team-masonry-pos-${idx + 1} group`}
      >
        <div className="neuros-team-masonry-stage">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={slot.photoUrl} alt={slot.name} loading="lazy" />

          {/* Warm Coral Bottom-Up Glow on Hover (matching t=70.6s..71.4s) */}
          <span
            className="neuros-team-masonry-coral-glow"
            aria-hidden="true"
          />

          {/* Vertical -90deg White Edge Wordmark */}
          <span className="neuros-team-masonry-edge-word" aria-hidden="true">
            {slot.edgeWord}
          </span>
        </div>

        <div className="neuros-team-masonry-meta">
          {/* Expanding Vertical Dark Social Pill overlapping the seam */}
          <div className="neuros-team-social-pill">
            <div className="neuros-team-social-icons">
              <a
                href={slot.linkedinHref}
                aria-label={`${slot.name} LinkedIn or profile`}
              >
                in
              </a>
              <Link href="/contact" aria-label={`Contact ${slot.name}`}>
                𝕏
              </Link>
              <Link href="/demos" aria-label="View live demos">
                ▶
              </Link>
            </div>
            <Link
              href="/team"
              className="neuros-team-social-trigger"
              aria-label={`Explore ${slot.name}`}
            >
              <span aria-hidden="true">›</span>
            </Link>
          </div>

          <h3>
            <Link href="/team">{slot.name}</Link>
          </h3>
          <p className="neuros-team-masonry-role">/ {slot.role} /</p>
        </div>
      </article>
    );

    return (
      <div className="neuros-team-area neuros-team-home-masonry neuros-light-surface">
        <div className="neuros-team-masonry-split">
          <div className="neuros-team-masonry-left">
            <p className="neuros-slash-eyebrow">
              {eyebrow?.trim() || "/ team /"}
            </p>
            <h2 data-reveal="heading" className="neuros-editorial-h2">
              <NeurosWaveText text={resolvedHeading} />
            </h2>
            {description?.trim() ? (
              <p className="neuros-team-description">{description.trim()}</p>
            ) : null}

            <div className="neuros-team-masonry-counter">
              <AnimatedStrokeCounter
                value={resolvedCounterVal}
                suffix={resolvedCounterSuffix}
                label={resolvedCounterLabel}
              />
            </div>

            <div className="mt-8">
              <NeurosGradientOutlinePill
                href={ctaHref?.trim() || "/team"}
                label={ctaLabel?.trim() || "More about"}
              />
            </div>
          </div>

          <div className="neuros-team-masonry-right">
            <div className="neuros-team-masonry-row-top">
              {topRow.map((slot, idx) => renderMasonryCard(slot, idx))}
            </div>
            <div className="neuros-team-masonry-row-bottom">
              {bottomRow.map((slot, idx) => renderMasonryCard(slot, idx + 2))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="neuros-team-area neuros-light-surface">
      <div className="neuros-team-split">
        <div className="neuros-team-intro">
          <div>
            <p className="neuros-team-eyebrow">/ team /</p>
            <h2 data-reveal="heading" className="neuros-team-heading">
              {title?.trim() || "Meet the people behind the work."}
            </h2>
            {description?.trim() ? (
              <p className="neuros-team-description">{description.trim()}</p>
            ) : null}
            <div className="neuros-team-cta">
              <SoaleArrowButton href="/team" variant="outline">
                More team members
              </SoaleArrowButton>
            </div>
          </div>

          <div className="neuros-team-counter-wrap">
            <AnimatedStrokeCounter
              value={published.length}
              label={
                published.length === 1
                  ? "Published specialist"
                  : "Published specialists"
              }
            />
          </div>
        </div>

        <div className="neuros-team-grid">
          {published.slice(0, 4).map((member, index) => {
            const safeUrl = member.avatarUrl
              ? sanitizeSafeUrl(member.avatarUrl)
              : null;
            const photo =
              safeUrl &&
              (safeUrl.startsWith("/") || /^https?:\/\//i.test(safeUrl))
                ? safeUrl
                : null;
            return (
              <article
                key={member.id}
                className="neuros-team-card"
                data-reveal="card"
                data-stagger-index={index}
              >
                <div className="neuros-team-portrait">
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photo} alt={member.name} loading="lazy" />
                  ) : (
                    <div className="neuros-team-monogram" aria-hidden="true">
                      <span>
                        {member.name.trim().slice(0, 1).toUpperCase()}
                      </span>
                    </div>
                  )}
                  <Link
                    href="/team"
                    className="neuros-team-action"
                    aria-label={`Meet ${member.name} and the team`}
                  >
                    <ArrowUpRight aria-hidden="true" />
                  </Link>
                </div>

                <div className="neuros-team-copy">
                  <h3>{member.name}</h3>
                  <p className="neuros-team-role">/ {member.role} /</p>
                  {member.focusAreas.length > 0 ? (
                    <div className="neuros-team-focus">
                      {member.focusAreas.slice(0, 2).map((focus) => (
                        <span key={focus}>{focus}</span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}

          {published.length === 1 && published[0] ? (
            <aside
              className="neuros-team-card neuros-team-bio-card neuros-dark-surface"
              data-reveal="card"
              data-stagger-index={1}
            >
              <div>
                <p className="neuros-team-bio-eyebrow">/ direct architecture /</p>
                <p className="neuros-team-bio-copy">{published[0].bio}</p>
              </div>
              {published[0].regionsServed.length > 0 ? (
                <div className="neuros-team-regions">
                  <span className="neuros-team-regions-label">
                    Regions served
                  </span>
                  <p>{published[0].regionsServed.join(" · ")}</p>
                </div>
              ) : null}
            </aside>
          ) : null}
        </div>
      </div>
    </div>
  );
}
