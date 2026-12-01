"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import type { ServiceItem } from "@/types/content";
import { SoaleArrowButton, SoaleSectionHeader } from "@/components/ui/soale";
import "@/styles/neuros-home-services.css";

interface SoaleServicesShowcaseProps {
  services: ServiceItem[];
  title?: string;
  description?: string;
}
type ServiceViewFilter = "all" | "flagship" | "pillars";

export function SoaleServicesShowcase({ services, title, description }: SoaleServicesShowcaseProps) {
  const [view, setView] = useState<ServiceViewFilter>("flagship");
  const [pageIndex, setPageIndex] = useState(0);
  const flagshipCount = services.filter((service) => service.isFlagshipPriority).length;
  const filtered = useMemo(() => {
    const sorted = [...services].sort((a, b) => a.order - b.order);
    if (view === "flagship") return sorted.filter((s) => s.isFlagshipPriority);
    if (view === "pillars") return sorted.filter((s) => !s.isFlagshipPriority);
    return sorted;
  }, [services, view]);
  const pageSize = 3;
  const maxPage = Math.max(0, Math.ceil(filtered.length / pageSize) - 1);
  const clampedPage = Math.min(pageIndex, maxPage);
  const visibleSlice = view === "flagship" ? filtered : filtered.slice(clampedPage * pageSize, (clampedPage + 1) * pageSize);

  return (
    <div className="neuros-services-area neuros-light-surface">
      <SoaleSectionHeader
        align="split"
        eyebrow="Flagship Services"
        title={title?.trim() || "Three core workflows that remove daily busywork."}
        description={description?.trim() || "Start with the bottleneck costing your team the most time, or browse our automation services."}
        action={<SoaleArrowButton href="/services" variant="outline">View all services</SoaleArrowButton>}
      />
      <div className="neuros-services-tools">
        <div role="group" aria-label="Filter automation services" className="neuros-services-filters">
          {([
            { id: "flagship", label: `Flagship (${flagshipCount})` },
            { id: "all", label: `All ${services.length} Services` },
            { id: "pillars", label: `Additional (${services.length - flagshipCount})` },
          ] as const).map((tab) => (
            <button key={tab.id} type="button" aria-pressed={view === tab.id}
              onClick={() => { setView(tab.id); setPageIndex(0); }}>
              {tab.label}
            </button>
          ))}
        </div>
        {view !== "flagship" && maxPage > 0 && (
          <div className="neuros-services-pagination">
            <span aria-live="polite">{clampedPage + 1} / {maxPage + 1}</span>
            <button type="button" onClick={() => setPageIndex((p) => Math.max(0, p - 1))} disabled={clampedPage === 0} aria-label="Previous services group"><ArrowLeft aria-hidden="true" /></button>
            <button type="button" onClick={() => setPageIndex((p) => Math.min(maxPage, p + 1))} disabled={clampedPage >= maxPage} aria-label="Next services group"><ArrowRight aria-hidden="true" /></button>
          </div>
        )}
      </div>
      <div className="neuros-services-list">
        {visibleSlice.length === 0 && <p>No services available in this category.</p>}
        {visibleSlice.map((srv, idx) => (
          <article key={srv.id} className="neuros-service-card" data-scroll-card="" data-card-motion-id={`services-showcase:${srv.id}`} style={{ "--d": Math.min(idx, 3) } as React.CSSProperties}>
            <div className="neuros-service-number" aria-hidden="true">{String(srv.order).padStart(2, "0")}</div>
            <div className="neuros-service-main">
              <p className="neuros-service-category">{srv.categoryName}{srv.badgeLabel ? ` · ${srv.badgeLabel}` : ""}</p>
              <h3><Link href={`/services/${srv.slug}`}>{srv.title}</Link></h3>
              <p className="neuros-service-summary">{srv.shortSummary}</p>
              {(srv.benefits.length > 0 || srv.processSteps.length > 0) && (
                <details className="neuros-service-details">
                  <summary>Workflow details</summary>
                  {srv.benefits.length > 0 && <ul>{srv.benefits.slice(0, 4).map((benefit) => <li key={benefit}>{benefit}</li>)}</ul>}
                  {srv.processSteps.length > 0 && <ol>{srv.processSteps.slice(0, 4).map((step, index) => <li key={`${index}-${step.title}`}><strong>{step.title}</strong><span>{step.description}</span></li>)}</ol>}
                </details>
              )}
            </div>
            <Link href={`/services/${srv.slug}`} className="neuros-service-arrow" aria-label={`Explore ${srv.title}`}><ArrowUpRight aria-hidden="true" /></Link>
          </article>
        ))}
      </div>
    </div>
  );
}
