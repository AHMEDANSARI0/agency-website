"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { HomeProjectCard } from "@/features/home/project-cards";
import { ArrowRight, ArrowUpRight, Layers } from "lucide-react";
import type { ShowcaseCaseStudy } from "@/features/home/showcase-props";
import { MtArrowButton } from "@/components/ui/mt";
import { AnimatedStrokeCounter } from "@/components/animations/AnimatedStrokeCounter";
import { WaveText } from "@/components/animations/WaveText";
import { HomeGradientOutlinePill } from "@/components/sections/home/HomeShared";
import "@/styles/home-work.css";

interface MtWorkShowcaseProps {
  caseStudies: ShowcaseCaseStudy[];
  title?: string;
  description?: string;
  eyebrow?: string;
  ctaLabel?: string;
  ctaHref?: string;
  counterValueOverride?: number;
  counterLabelOverride?: string;
  hoverImageUrl?: string;
  /** Admin-edited project cards (Pages → Home → Projects). Empty = use case studies. */
  cards?: HomeProjectCard[];
  variant?: "default" | "editorial-home";
}

interface DisplayCard {
  key: string;
  title: string;
  summary: string;
  href: string;
  linkLabel: string;
  imageUrl: string;
  imageAlt: string;
}

/** Local images go through next/image (AVIF/WebP, responsive sizes); remote URLs load lazily as-is. */
function CardBackdropImage({ src, alt }: { src: string; alt: string }) {
  if (src.startsWith("/images/")) {
    return (
      <Image
        src={src}
        alt={alt}
        fill
        sizes="(max-width: 767px) 92vw, (max-width: 1279px) 46vw, 24vw"
        className="mt-work-minimal-img"
      />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      className="mt-work-minimal-img"
    />
  );
}

const CARD_BACKDROPS = [
  "/images/mt-ribbon-flow.jpg",
  "/images/mt-systems-core.jpg",
  "/images/mt-workflow-tubes.jpg",
  "/images/mt-ribbon-flow.jpg",
] as const;

export function MtWorkShowcase({
  caseStudies,
  title,
  description,
  eyebrow,
  ctaLabel,
  ctaHref,
  counterValueOverride,
  counterLabelOverride,
  hoverImageUrl,
  cards,
  variant = "default",
}: MtWorkShowcaseProps) {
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

  if (variant === "editorial-home") {
    const customCards = (cards ?? []).filter((card) => card.isVisible);
    const source: DisplayCard[] =
      customCards.length > 0
        ? customCards.map((card, idx) => ({
            key: card.id,
            title: card.title,
            summary: card.summary,
            href: card.href,
            linkLabel: card.linkLabel || "Explore more",
            imageUrl:
              card.imageUrl ||
              hoverImageUrl?.trim() ||
              CARD_BACKDROPS[idx % CARD_BACKDROPS.length],
            imageAlt: card.imageAlt,
          }))
        : caseStudies.map((cs, idx) => ({
            key: cs.id,
            title: cs.title,
            summary: cs.proposedAutomation || cs.problemSummary,
            href: `/case-studies/${cs.slug}`,
            linkLabel: "Explore more",
            imageUrl:
              hoverImageUrl?.trim() || CARD_BACKDROPS[idx % CARD_BACKDROPS.length],
            imageAlt: "",
          }));
    const total = source.length;
    const displayCards: DisplayCard[] = [];
    for (let i = 0; i < Math.min(4, total); i++) {
      displayCards.push(source[(carouselOffset + i) % total]);
    }
    const homeCounter =
      typeof counterValueOverride === "number" && counterValueOverride > 0
        ? counterValueOverride
        : total;

    const resolvedHeading =
      title?.trim() || "Pioneering projects for\nIntelligent solutions";

    return (
      <div className="mt-work-area mt-work-home-clean mt-dark-surface">
        <div className="mt-work-home-header">
          <div className="mt-work-home-left">
            <p className="mt-work-eyebrow">
              {eyebrow?.trim() || "/ projects /"}
            </p>
            <h2 data-reveal="heading" className="mt-work-home-title">
              <WaveText text={resolvedHeading} />
            </h2>

            <div className="mt-work-home-controls">
              <div
                className="mt-work-slider-pill"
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

              <HomeGradientOutlinePill
                href={ctaHref?.trim() || "/case-studies"}
                label={ctaLabel?.trim() || "Explore more"}
                tone="dark"
              />
            </div>
          </div>

          <div className="mt-work-home-counter">
            <AnimatedStrokeCounter
              value={homeCounter}
              label={resolvedCounterLabel}
            />
          </div>
        </div>

        {displayCards.length === 0 ? (
          <p className="mt-work-empty">
            No published blueprints available yet.
          </p>
        ) : (
          <div className="mt-work-home-grid">
            {displayCards.map((card, index) => (
              <article
                key={`${card.key}-${index}`}
                data-reveal="card"
                data-scroll-card=""
                style={{ "--d": index } as React.CSSProperties}
                className="mt-work-minimal-card group"
              >
                <div
                  className="mt-work-minimal-backdrop"
                  aria-hidden={card.imageAlt ? undefined : "true"}
                >
                  <CardBackdropImage src={card.imageUrl} alt={card.imageAlt} />
                </div>

                <div className="mt-work-minimal-body">
                  <h3 className="mt-work-minimal-title">
                    {card.href ? (
                      <Link href={card.href}>{card.title}</Link>
                    ) : (
                      card.title
                    )}
                  </h3>

                  <div className="mt-work-minimal-drawer">
                    <div className="mt-work-minimal-drawer-inner">
                      {card.summary && (
                        <p className="mt-work-minimal-summary">{card.summary}</p>
                      )}
                      {card.href && (
                        <Link
                          href={card.href}
                          className="mt-work-minimal-explore"
                          aria-label={`${card.linkLabel}: ${card.title}`}
                        >
                          <span
                            className="mt-work-minimal-chevron"
                            aria-hidden="true"
                          >
                            ›
                          </span>
                          <span>{card.linkLabel}</span>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mt-work-area mt-dark-surface">
      <div className="mt-work-header">
        <div>
          <p className="mt-work-eyebrow">
            {eyebrow?.trim() || "/ projects /"}
          </p>
          <h2 data-reveal="heading" className="mt-work-title">
            <WaveText text={title?.trim() || "Pioneering projects for Intelligent solutions"} />
          </h2>
          <p className="mt-work-copy">
            {description?.trim() ||
              "Review end-to-end automation scenarios showing the exact before-and-after architecture."}
          </p>
        </div>

        <div className="mt-work-header-side">
          <div className="mt-work-counter">
            <AnimatedStrokeCounter
              value={resolvedCounterNum}
              label={resolvedCounterLabel}
            />
          </div>
          <MtArrowButton
            href={ctaHref?.trim() || "/case-studies"}
            variant="outline"
          >
            {ctaLabel?.trim() || "Explore more"}
          </MtArrowButton>
        </div>
      </div>

      <div
        role="group"
        aria-label="Filter workflow blueprints by industry"
        className="mt-work-tabs"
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
              className="mt-work-tab mt-button-pill"
            >
              <span>{industry}</span>
              <span>({count})</span>
            </button>
          );
        })}
      </div>

      {filteredStudies.length === 0 ? (
        <p className="mt-work-empty">
          No published blueprints match this filter yet.
        </p>
      ) : (
        <div key={selectedIndustry} className="mt-work-grid">
          {filteredStudies.slice(0, 4).map((cs, index) => {
            const backdropUrl =
              hoverImageUrl?.trim() ||
              CARD_BACKDROPS[index % CARD_BACKDROPS.length];
            return (
              <article
                key={cs.id}
                className="mt-work-card mt-dark-surface mt-filter-enter group"
                data-scroll-card=""
                data-card-motion-id={`work-showcase:${cs.id}`}
                style={
                  {
                    "--d": Math.min(index, 3),
                    "--mt-ed-card-bg": `url('${backdropUrl}')`,
                  } as React.CSSProperties
                }
              >
                <div className="mt-work-card-backdrop" aria-hidden="true" />
                <div className="mt-work-notch" aria-hidden="true" />

                <div className="mt-work-card-content">
                  <div className="mt-work-meta">
                    <span className="mt-work-pill">
                      {cs.workType === "verified_client"
                        ? "Client Implementation"
                        : "Concept Architecture"}
                    </span>
                    <span className="mt-work-industry">{cs.industry}</span>
                  </div>

                  <div>
                    <p className="mt-work-sub">{cs.businessType}</p>
                    <h3 className="mt-work-card-title">
                      <Link href={`/case-studies/${cs.slug}`}>{cs.title}</Link>
                    </h3>
                    <p className="mt-work-problem">{cs.problemSummary}</p>
                  </div>

                  {cs.automatedWorkflowAfter.length > 0 && (
                    <div className="mt-frosted-overlay mt-work-pipeline">
                      <p className="mt-work-pipeline-label">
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

                  <div className="mt-work-footer">
                    <div className="mt-work-tags">
                      {cs.technologiesUsed.slice(0, 3).map((tech) => (
                        <span key={tech}>/{tech}/</span>
                      ))}
                    </div>
                    <Link
                      href={`/case-studies/${cs.slug}`}
                      className="mt-work-link"
                    >
                      <span>Inspect Blueprint</span>
                      <ArrowRight aria-hidden="true" className="sr-only" />
                      <span
                        className="mt-work-link-circle"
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
