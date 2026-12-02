import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { TeamMember } from "@/types/content";
import { AnimatedStrokeCounter } from "@/components/animations/AnimatedStrokeCounter";
import { SoaleArrowButton } from "@/components/ui/soale";
import { sanitizeSafeUrl } from "@/lib/validation/common";
import "@/styles/neuros-home-team.css";

interface HomeTeamPreviewProps {
  members: TeamMember[];
  title?: string;
  description?: string;
}

export function HomeTeamPreview({
  members,
  title,
  description,
}: HomeTeamPreviewProps) {
  const published = members
    .filter((member) => member.isPublished)
    .sort((a, b) => a.order - b.order);
  if (!published.length) return null;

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
                  <span className="neuros-team-regions-label">Regions served</span>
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
