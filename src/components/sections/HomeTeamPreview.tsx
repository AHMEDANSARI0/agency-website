import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { TeamMember } from "@/types/content";
import { SoaleSectionHeader, SoaleArrowButton } from "@/components/ui/soale";
import { sanitizeSafeUrl } from "@/lib/validation/common";
import "@/styles/neuros-home-team.css";

interface HomeTeamPreviewProps { members: TeamMember[]; title?: string; description?: string }
export function HomeTeamPreview({ members, title, description }: HomeTeamPreviewProps) {
  const published = members.filter((member) => member.isPublished).sort((a,b) => a.order-b.order);
  if (!published.length) return null;
  return (
    <div className="neuros-team-area">
      <SoaleSectionHeader eyebrow="Our Team" title={title?.trim() || "Meet the people behind the work."} description={description?.trim()} align="split" action={<SoaleArrowButton href="/team" variant="outline">Meet the team</SoaleArrowButton>} />
      <div className="neuros-team-grid">
        {published.slice(0, 4).map((member) => {
          const safeUrl = member.avatarUrl ? sanitizeSafeUrl(member.avatarUrl) : null;
          const photo = safeUrl && (safeUrl.startsWith("/") || /^https?:\/\//i.test(safeUrl)) ? safeUrl : null;
          return <article key={member.id} className="neuros-team-card" data-reveal="card">
            <div className="neuros-team-portrait">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} alt={member.name} loading="lazy" />
              ) : <span aria-hidden="true">{member.name.trim().slice(0, 1).toUpperCase()}</span>}
            </div>
            <div className="neuros-team-copy"><div><h3>{member.name}</h3><p>{member.role}</p></div><Link href="/team" aria-label={`Meet ${member.name} and the team`}><ArrowUpRight aria-hidden="true" /></Link></div>
          </article>;
        })}
      </div>
    </div>
  );
}
