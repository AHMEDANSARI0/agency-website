"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Layers, ShieldCheck } from "lucide-react";
import type { CaseStudyItem, WorkVerificationType } from "@/types/content";
import { WORK_TYPE_META } from "@/features/case-studies/constants";
import { SoaleArrowButton, SoaleCard } from "@/components/ui/soale";

const FILTERS: Array<{ value: "all" | WorkVerificationType; label: string }> = [
  { value: "all", label: "All Work & Blueprints" },
  { value: "verified_client", label: "Verified Client Work" },
  { value: "internal_experiment", label: "Internal Prototypes" },
  { value: "concept_demo", label: "Concept Architectures" },
];

const CARD_BACKDROPS = [
  "/images/omniflow-pipeline-flow.jpg",
  "/images/omniflow-automation-abstract.jpg",
  "/images/omniflow-architecture-grid.jpg",
] as const;

export function WorkFilterGrid({ items }: { items: CaseStudyItem[] }) {
  const [filter, setFilter] = useState<"all" | WorkVerificationType>("all");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const filtered =
    filter === "all" ? items : items.filter((item) => item.workType === filter);

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const delta = e.key === "ArrowRight" ? 1 : -1;
    const nextIdx = (idx + delta + FILTERS.length) % FILTERS.length;
    const nextFilter = FILTERS[nextIdx];
    if (nextFilter) {
      setFilter(nextFilter.value);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div>
      <div
        role="tablist"
        aria-label="Filter portfolio by verification type"
        className="neuros-filter-pills"
      >
        {FILTERS.map((f, idx) => {
          const active = filter === f.value;
          return (
            <button
              key={f.value}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              tabIndex={active ? 0 : -1}
              aria-selected={active}
              data-active={active ? "true" : "false"}
              onClick={() => setFilter(f.value)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className="soale-work-tab text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--of-ring-focus)]"
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <SoaleCard
          motionId="components-sections-WorkFilterGrid.tsx:1"
          className="soale-filter-enter mt-10 rounded-[25px] p-10 text-center"
        >
          <p className="text-base font-semibold text-ink-heading">
            No items currently published in this category.
          </p>
          <p className="mt-2 text-xs text-ink-muted">
            OmniFlow publishes client engagements strictly after formal written
            client authorization is granted.
          </p>
        </SoaleCard>
      ) : (
        <div className="mt-10 grid grid-cols-1 gap-7 lg:grid-cols-2">
          {filtered.map((item, idx) => {
            const meta = WORK_TYPE_META[item.workType];
            const previewSteps = item.automatedWorkflowAfter.slice(0, 3);
            const backdropUrl = CARD_BACKDROPS[idx % CARD_BACKDROPS.length];

            return (
              <SoaleCard
                motionId={
                  "components-sections-WorkFilterGrid.tsx:2:" + String(item.id)
                }
                key={`${filter}-${item.id}`}
                as="article"
                interactive
                staggerIndex={idx}
                style={
                  {
                    "--neuros-card-bg": `url('${backdropUrl}')`,
                  } as React.CSSProperties
                }
                className="neuros-portfolio-card neuros-dark-surface soale-filter-enter group flex flex-col justify-between p-6 sm:p-8"
              >
                <div className="neuros-portfolio-backdrop" aria-hidden="true" />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-8 top-0 z-10 h-1.5 w-14 rounded-b-full bg-[linear-gradient(262deg,#E24C4A_0%,#386BB7_100%)]"
                />

                <div className="relative z-10 flex flex-1 flex-col justify-between gap-6">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.07] px-3.5 py-1 text-xs font-medium text-white">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#ff856d]" />
                        {meta.label}
                      </span>
                      <span className="font-mono text-xs text-slate-300">
                        0{idx + 1} · {item.industry}
                      </span>
                    </div>

                    <p className="mt-5 font-mono text-xs text-slate-300">
                      / {item.businessType} /
                      {item.projectDuration ? ` · ${item.projectDuration}` : ""}
                    </p>

                    <div className="mt-2 flex items-start justify-between gap-4">
                      <h2 className="font-heading text-2xl font-normal leading-tight tracking-[-0.03em] text-white sm:text-[1.75rem]">
                        <Link
                          href={`/case-studies/${item.slug}`}
                          className="hover:underline"
                        >
                          {item.title}
                        </Link>
                      </h2>
                      <Link
                        href={`/case-studies/${item.slug}`}
                        aria-label={`Open ${item.title}`}
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/20 bg-white/[0.06] text-white transition-all group-hover:border-transparent group-hover:bg-[linear-gradient(262deg,#E24C4A_0%,#386BB7_100%)]"
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-slate-200">
                      {item.problemSummary}
                    </p>
                  </div>

                  {previewSteps.length > 0 && (
                    <div className="soale-frosted-overlay neuros-portfolio-pipeline">
                      <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-white">
                        <Layers className="h-3.5 w-3.5 text-[#ff856d]" />
                        Automated Pipeline
                      </p>
                      <ol className="mt-3 space-y-2">
                        {previewSteps.map((stepText, stepIdx) => (
                          <li
                            key={stepIdx}
                            className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5 text-xs text-slate-200"
                          >
                            <span className="font-mono text-[#ff856d]">
                              0{stepIdx + 1}
                            </span>
                            <span>{stepText}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  <div>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-300">
                      {item.technologiesUsed.map((tech) => (
                        <span key={tech}>/{tech}/</span>
                      ))}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-white/12 pt-4">
                      <span className="text-xs text-slate-300">
                        {meta.disclosure}
                      </span>
                      <SoaleArrowButton
                        href={`/case-studies/${item.slug}`}
                        variant="surface"
                        size="sm"
                      >
                        Inspect Blueprint
                      </SoaleArrowButton>
                    </div>
                  </div>
                </div>
              </SoaleCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
