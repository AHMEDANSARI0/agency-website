"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import type { ServiceItem } from "@/types/content";
import { SoaleArrowButton, SoaleSectionHeader } from "@/components/ui/soale";
import { NeurosWaveText } from "@/components/animations/NeurosWaveText";
import { NeurosGradientOutlinePill } from "@/components/sections/neuros/NeurosHomeSections";
import "@/styles/neuros-home-services.css";

interface SoaleServicesShowcaseProps {
  services: ServiceItem[];
  title?: string;
  description?: string;
  eyebrow?: string;
  ctaLabel?: string;
  ctaHref?: string;
  showFeatureCallout?: boolean;
  variant?: "default" | "neuros-home";
}
type ServiceViewFilter = "all" | "flagship" | "pillars";

export function SoaleServicesShowcase({
  services,
  title,
  description,
  eyebrow,
  ctaLabel,
  ctaHref,
  showFeatureCallout = true,
  variant = "default",
}: SoaleServicesShowcaseProps) {
  const [view, setView] = useState<ServiceViewFilter>("flagship");
  const [pageIndex, setPageIndex] = useState(0);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const sortedAll = useMemo(
    () => [...services].sort((a, b) => a.order - b.order),
    [services]
  );

  const flagshipCount = services.filter(
    (service) => service.isFlagshipPriority
  ).length;
  const filtered = useMemo(() => {
    if (view === "flagship")
      return sortedAll.filter((s) => s.isFlagshipPriority);
    if (view === "pillars")
      return sortedAll.filter((s) => !s.isFlagshipPriority);
    return sortedAll;
  }, [sortedAll, view]);

  const pageSize = 3;
  const maxPage = Math.max(0, Math.ceil(filtered.length / pageSize) - 1);
  const clampedPage = Math.min(pageIndex, maxPage);
  const visibleSlice =
    view === "flagship"
      ? filtered
      : filtered.slice(clampedPage * pageSize, (clampedPage + 1) * pageSize);

  const effectiveActiveId =
    hoveredId && visibleSlice.some((item) => item.id === hoveredId)
      ? hoveredId
      : (visibleSlice[0]?.id ?? null);

  if (variant === "neuros-home") {
    const neurosRows = sortedAll.slice(0, 4);
    const resolvedHeading =
      title?.trim() || "Special neural features\nfor your services";

    return (
      <div className="neuros-services-area neuros-services-minimal neuros-light-surface relative overflow-hidden">
        {/* Bottom-right concentric parametric ribbon loop (matching s_037.jpg & s_039.jpg) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 420 460"
          fill="none"
          className="neuros-services-corner-waves pointer-events-none"
        >
          {[0, 11, 22, 33, 44, 55, 66, 77, 88, 99, 110, 121].map((o) => (
            <path
              key={o}
              d={`M ${435 - o * 0.36} ${48 + o * 0.92} C ${175 + o * 0.48} ${135 + o * 0.68}, ${135 + o * 0.42} ${315 + o * 0.44}, ${415 - o * 0.28} ${445 + o * 0.76}`}
              stroke="rgba(26, 28, 35, 0.12)"
              strokeWidth="1.05"
            />
          ))}
        </svg>

        <div className="neuros-services-minimal-inner relative z-10">
          <div className="neuros-services-minimal-header">
            <div>
              <p className="neuros-slash-eyebrow">
                {eyebrow?.trim() || "/ services /"}
              </p>
              <h2 data-reveal="heading" className="neuros-editorial-h2">
                <NeurosWaveText text={resolvedHeading} />
              </h2>
              {description?.trim() ? (
                <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#4b4f58]">
                  {description.trim()}
                </p>
              ) : null}
            </div>

            <div className="neuros-services-minimal-cta">
              <NeurosGradientOutlinePill
                href={ctaHref?.trim() || "/services"}
                label={ctaLabel?.trim() || "Explore more"}
              />
            </div>
          </div>

          <div className="neuros-services-minimal-list">
            {neurosRows.map((srv, idx) => {
              const rowNum = String(idx + 1).padStart(2, "0");
              return (
                <article
                  key={srv.id}
                  data-reveal="card"
                  style={{ "--d": idx } as React.CSSProperties}
                  className="neuros-minimal-service-row"
                >
                  <Link
                    href={`/services/${srv.slug}`}
                    className="neuros-minimal-service-link"
                  >
                    <span
                      className="neuros-minimal-service-num"
                      aria-hidden="true"
                    >
                      {rowNum}
                    </span>
                    <h3 className="neuros-minimal-service-title">
                      <span
                        aria-hidden="true"
                        className="neuros-service-slash"
                      >
                        /
                      </span>
                      <span>{srv.title}</span>
                      <span
                        aria-hidden="true"
                        className="neuros-service-slash"
                      >
                        /
                      </span>
                    </h3>
                  </Link>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="neuros-services-stack space-y-6 sm:space-y-8">
      <div className="neuros-services-area neuros-light-surface relative overflow-hidden">
        <svg
          aria-hidden="true"
          viewBox="0 0 360 420"
          fill="none"
          className="pointer-events-none absolute -bottom-10 -right-8 w-[300px] text-black/[0.08]"
        >
          {[0, 14, 28, 42, 56, 70, 84, 98].map((o) => (
            <path
              key={o}
              d={`M ${340 - o * 0.4} ${30 + o} C ${120 + o * 0.6} ${110 + o * 0.7}, ${90 + o * 0.5} ${280 + o * 0.5}, ${330 - o * 0.3} ${400 + o}`}
              stroke="currentColor"
              strokeWidth="1"
            />
          ))}
        </svg>

        <SoaleSectionHeader
          align="split"
          eyebrow={eyebrow?.trim() || "/ services /"}
          title={title?.trim() || "Special neural features for your services"}
          description={description?.trim() || undefined}
          action={
            <SoaleArrowButton
              href={ctaHref?.trim() || "/services"}
              variant="outline"
            >
              {ctaLabel?.trim() || "Explore more"}
            </SoaleArrowButton>
          }
        />

        <div className="neuros-services-tools">
          <div
            role="group"
            aria-label="Filter automation services"
            className="neuros-services-filters"
          >
            {(
              [
                { id: "flagship", label: `Flagship (${flagshipCount})` },
                { id: "all", label: `All ${services.length} Services` },
                {
                  id: "pillars",
                  label: `Additional (${services.length - flagshipCount})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={view === tab.id}
                onClick={() => {
                  setView(tab.id);
                  setPageIndex(0);
                  setHoveredId(null);
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {view !== "flagship" && maxPage > 0 && (
            <div className="neuros-services-pagination">
              <span aria-live="polite">
                {clampedPage + 1} / {maxPage + 1}
              </span>
              <button
                type="button"
                onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                disabled={clampedPage === 0}
                aria-label="Previous services group"
              >
                <ArrowLeft aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setPageIndex((p) => Math.min(maxPage, p + 1))}
                disabled={clampedPage >= maxPage}
                aria-label="Next services group"
              >
                <ArrowRight aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <div className="neuros-services-list">
          {visibleSlice.length === 0 && (
            <p>No services available in this category.</p>
          )}
          {visibleSlice.map((srv, idx) => {
            const isActive = effectiveActiveId === srv.id;
            return (
              <article
                key={srv.id}
                className="neuros-service-card"
                data-service-active={isActive ? "true" : "false"}
                data-scroll-card=""
                data-card-motion-id={`services-showcase:${srv.id}`}
                style={{ "--d": Math.min(idx, 3) } as React.CSSProperties}
                onMouseEnter={() => setHoveredId(srv.id)}
                onFocusCapture={() => setHoveredId(srv.id)}
              >
                <div className="neuros-service-number" aria-hidden="true">
                  {String(srv.order).padStart(2, "0")}
                </div>
                <div className="neuros-service-main">
                  <p className="neuros-service-category">
                    {srv.categoryName}
                    {srv.badgeLabel ? ` · ${srv.badgeLabel}` : ""}
                  </p>
                  <h3 className="neuros-service-heading">
                    <Link
                      href={`/services/${srv.slug}`}
                      className="neuros-service-title-link"
                    >
                      <span aria-hidden="true" className="neuros-service-slash">
                        /
                      </span>
                      <span>{srv.title}</span>
                      <span aria-hidden="true" className="neuros-service-slash">
                        /
                      </span>
                    </Link>
                  </h3>
                  <p className="neuros-service-summary">{srv.shortSummary}</p>
                  {(srv.benefits.length > 0 || srv.processSteps.length > 0) && (
                    <details className="neuros-service-details">
                      <summary>Workflow details</summary>
                      {srv.benefits.length > 0 && (
                        <ul>
                          {srv.benefits.slice(0, 4).map((benefit) => (
                            <li key={benefit}>{benefit}</li>
                          ))}
                        </ul>
                      )}
                      {srv.processSteps.length > 0 && (
                        <ol>
                          {srv.processSteps.slice(0, 4).map((step, index) => (
                            <li key={`${index}-${step.title}`}>
                              <strong>{step.title}</strong>
                              <span>{step.description}</span>
                            </li>
                          ))}
                        </ol>
                      )}
                    </details>
                  )}
                </div>
                <Link
                  href={`/services/${srv.slug}`}
                  className="neuros-service-arrow"
                  aria-label={`Explore ${srv.title}`}
                >
                  <ArrowUpRight aria-hidden="true" />
                </Link>
              </article>
            );
          })}
        </div>
      </div>

      {showFeatureCallout && (
        <div className="neuros-services-feature neuros-dark-surface">
          <div className="neuros-services-feature-inner">
            <div className="max-w-2xl">
              <p className="neuros-services-feature-eyebrow">
                / deterministic orchestration /
              </p>
              <h3
                data-reveal="heading"
                className="neuros-services-feature-title"
              >
                Every automated step stays grounded in your rules, with human
                approval where judgement matters.
              </h3>
            </div>
            <div className="neuros-services-feature-side">
              <p className="neuros-services-feature-copy">
                Inspect live lead scoring, policy-grounded replies, and CRM
                handoffs inside our interactive browser sandboxes before booking
                a scope review.
              </p>
              <div className="mt-5">
                <SoaleArrowButton href="/demos" variant="surface">
                  Explore interactive sandboxes
                </SoaleArrowButton>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
