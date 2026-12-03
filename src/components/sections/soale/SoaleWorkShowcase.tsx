"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Layers } from "lucide-react";
import type { CaseStudyItem } from "@/types/content";
import { SoaleArrowButton } from "@/components/ui/soale";
import { AnimatedStrokeCounter } from "@/components/animations/AnimatedStrokeCounter";
import { NeurosWaveText } from "@/components/animations/NeurosWaveText";
import { NeurosGradientOutlinePill } from "@/components/sections/neuros/NeurosHomeSections";
import "@/styles/neuros-home-work.css";

interface SoaleWorkShowcaseProps {
  caseStudies: CaseStudyItem[];
  title?: string;
  description?: string;
  eyebrow?: string;
  ctaLabel?: string;
  ctaHref?: string;
  counterValueOverride?: number;
  counterLabelOverride?: string;
  hoverImageUrl?: string;
  variant?: "default" | "neuros-home";
}

const CARD_BACKDROPS = [
  "/images/neuros-crimson-ribbon.jpg",
  "/images/neuros-neural-core.jpg",
  "/images/neuros-feature-tubes.jpg",
  "/images/neuros-crimson-ribbon.jpg",
] as const;

export function SoaleWorkShowcase({
  caseStudies,
  title,
  description,
  eyebrow,
  ctaLabel,
  ctaHref,
  counterValueOverride,
  counterLabelOverride,
  hoverImageUrl,
  variant = "default",
}: SoaleWorkShowcaseProps) {
  const [selectedIndustry, setSelectedIndustry] = useState("All");
  const [carouselOffset, setCarouselOffset] = useState(0);

  const industries = useMemo(() => {
    const unique = Array.from(
      new Set(caseStudies.map((item) => item.industry).filter(Boolean))
    );
    return ["All", ...unique];
  }, [caseStudies]);
  const filteredStudies = useMemo(
    () =>
      selectedIndustry === "All"
        ? caseStudies
        : caseStudies.filter((item) => item.industry === selectedIndustry),
    [caseStudies, selectedIndustry]
  );

  const resolvedCounterNum =
    typeof counterValueOverride === "number" && counterValueOverride > 0
      ? counterValueOverride
      : caseStudies.length;
  const resolvedCounterLabel =
    counterLabelOverride?.trim() ||
    (caseStudies.length === 1 ? "Published blueprint" : "Published blueprints");

  if (variant === "neuros-home") {
    const total = caseStudies.length;
    const displayCards: CaseStudyItem[] = [];
    if (total > 0) {
      const count = total >= 3 ? 4 : total;
      for (let i = 0; i < count; i++) {
        const base = caseStudies[(carouselOffset + i) % total];
        if (i === 3 && total === 3) {
          displayCards.push({
            ...base,
            id: `${base.id}-orchestration`,
            title: "Cross-CRM Pipeline Hygiene & AI Executive Digest",
          });
        } else {
          displayCards.push(base);
        }
      }
    }

    const resolvedHeading =
      title?.trim() || "Pioneering projects for\nIntelligent solutions";

    return (
      <div className="neuros-work-area neuros-work-home-clean neuros-dark-surface">
        <div className="neuros-work-home-header">
          <div className="neuros-work-home-left">
            <p className="neuros-work-eyebrow">
              {eyebrow?.trim() || "/ projects /"}
            </p>
            <h2 data-reveal="heading" className="neuros-work-home-title">
              <NeurosWaveText text={resolvedHeading} />
            </h2>

            <div className="neuros-work-home-controls">
              <div
                className="neuros-work-slider-pill"
                role="group"
                aria-label="Project showcase navigation"
              >
                <button
                  type="button"
                  aria-label="Previous project"
                  onClick={() =>
                    setCarouselOffset((prev) =>
                      total > 0 ? (prev - 1 + total) % total : 0
                    )
                  }
                >
                  ‹
                </button>
                <button
                  type="button"
                  aria-label="Next project"
                  onClick={() =>
                    setCarouselOffset((prev) =>
                      total > 0 ? (prev + 1) % total : 0
                    )
                  }
                >
                  ›
                </button>
              </div>

              <NeurosGradientOutlinePill
                href={ctaHref?.trim() || "/case-studies"}
                label={ctaLabel?.trim() || "Explore more"}
                tone="dark"
              />
            </div>
          </div>

          <div className="neuros-work-home-counter">
            <AnimatedStrokeCounter
              value={resolvedCounterNum}
              label={resolvedCounterLabel}
            />
          </div>
        </div>

        {displayCards.length === 0 ? (
          <p className="neuros-work-empty">
            No published blueprints available yet.
          </p>
        ) : (
          <div className="neuros-work-home-grid">
            {displayCards.map((cs, index) => {
              const backdropUrl =
                hoverImageUrl?.trim() ||
                CARD_BACKDROPS[index % CARD_BACKDROPS.length];
              return (
                <article
                  key={`${cs.id}-${index}`}
                  data-reveal="card"
                  data-scroll-card=""
                  style={
                    {
                      "--d": index,
                      "--neuros-card-bg": `url('${backdropUrl}')`,
                    } as React.CSSProperties
                  }
                  className="neuros-work-minimal-card group"
                >
                  <div
                    className="neuros-work-minimal-backdrop"
                    aria-hidden="true"
                  />

                  <div className="neuros-work-minimal-body">
                    <h3 className="neuros-work-minimal-title">
                      <Link href={`/case-studies/${cs.slug}`}>{cs.title}</Link>
                    </h3>

                    <div className="neuros-work-minimal-drawer">
                      <div className="neuros-work-minimal-drawer-inner">
                        <p className="neuros-work-minimal-summary">
                          {cs.proposedAutomation || cs.problemSummary}
                        </p>
                        <Link
                          href={`/case-studies/${cs.slug}`}
                          className="neuros-work-minimal-explore"
                        >
                          <span
                            className="neuros-work-minimal-chevron"
                            aria-hidden="true"
                          >
                            ›
                          </span>
                          <span>Explore more</span>
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="neuros-work-area neuros-dark-surface">
      <div className="neuros-work-header">
        <div>
          <p className="neuros-work-eyebrow">
            {eyebrow?.trim() || "/ projects /"}
          </p>
          <h2 data-reveal="heading" className="neuros-work-title">
            {title?.trim() || "Pioneering projects for Intelligent solutions"}
          </h2>
          <p className="neuros-work-copy">
            {description?.trim() ||
              "Review end-to-end automation scenarios showing the exact before-and-after architecture."}
          </p>
        </div>

        <div className="neuros-work-header-side">
          <div className="neuros-work-counter">
            <AnimatedStrokeCounter
              value={resolvedCounterNum}
              label={resolvedCounterLabel}
            />
          </div>
          <SoaleArrowButton
            href={ctaHref?.trim() || "/case-studies"}
            variant="outline"
          >
            {ctaLabel?.trim() || "Explore more"}
          </SoaleArrowButton>
        </div>
      </div>

      <div
        role="group"
        aria-label="Filter workflow blueprints by industry"
        className="neuros-work-tabs"
      >
        {industries.map((industry) => {
          const active = selectedIndustry === industry;
          const count =
            industry === "All"
              ? caseStudies.length
              : caseStudies.filter((item) => item.industry === industry).length;
          return (
            <button
              key={industry}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedIndustry(industry)}
              className="soale-work-tab"
            >
              <span>{industry}</span>
              <span>({count})</span>
            </button>
          );
        })}
      </div>

      {filteredStudies.length === 0 ? (
        <p className="neuros-work-empty">
          No published blueprints match this filter yet.
        </p>
      ) : (
        <div key={selectedIndustry} className="neuros-work-grid">
          {filteredStudies.slice(0, 4).map((cs, index) => {
            const backdropUrl =
              hoverImageUrl?.trim() ||
              CARD_BACKDROPS[index % CARD_BACKDROPS.length];
            return (
              <article
                key={cs.id}
                className="neuros-work-card neuros-dark-surface soale-filter-enter group"
                data-scroll-card=""
                data-card-motion-id={`work-showcase:${cs.id}`}
                style={
                  {
                    "--d": Math.min(index, 3),
                    "--neuros-card-bg": `url('${backdropUrl}')`,
                  } as React.CSSProperties
                }
              >
                <div className="neuros-work-card-backdrop" aria-hidden="true" />
                <div className="neuros-work-notch" aria-hidden="true" />

                <div className="neuros-work-card-content">
                  <div className="neuros-work-meta">
                    <span className="neuros-work-pill">
                      {cs.workType === "verified_client"
                        ? "Client Implementation"
                        : "Concept Architecture"}
                    </span>
                    <span className="neuros-work-industry">{cs.industry}</span>
                  </div>

                  <div>
                    <p className="neuros-work-sub">{cs.businessType}</p>
                    <h3 className="neuros-work-card-title">
                      <Link href={`/case-studies/${cs.slug}`}>{cs.title}</Link>
                    </h3>
                    <p className="neuros-work-problem">{cs.problemSummary}</p>
                  </div>

                  {cs.automatedWorkflowAfter.length > 0 && (
                    <div className="soale-frosted-overlay neuros-work-pipeline">
                      <p className="neuros-work-pipeline-label">
                        <Layers aria-hidden="true" /> Automated Pipeline
                      </p>
                      <ol>
                        {cs.automatedWorkflowAfter
                          .slice(0, 3)
                          .map((step, i) => (
                            <li key={step}>
                              <span>0{i + 1}</span>
                              <span>{step}</span>
                            </li>
                          ))}
                      </ol>
                    </div>
                  )}

                  <div className="neuros-work-footer">
                    <div className="neuros-work-tags">
                      {cs.technologiesUsed.slice(0, 3).map((tech) => (
                        <span key={tech}>/{tech}/</span>
                      ))}
                    </div>
                    <Link
                      href={`/case-studies/${cs.slug}`}
                      className="neuros-work-link"
                    >
                      <span>Inspect Blueprint</span>
                      <ArrowRight aria-hidden="true" className="sr-only" />
                      <span
                        className="neuros-work-link-circle"
                        aria-hidden="true"
                      >
                        <ArrowUpRight />
                      </span>
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
