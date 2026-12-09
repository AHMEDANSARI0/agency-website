"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Layers, ShieldCheck } from "lucide-react";
import type { CaseStudyItem, WorkVerificationType } from "@/types/content";
import { WORK_TYPE_META } from "@/features/case-studies/constants";
import { MtArrowButton, MtCard } from "@/components/ui/mt";

const FILTERS: Array<{ value: "all" | WorkVerificationType; label: string }> = [
  { value: "all", label: "All Work & Blueprints" },
  { value: "verified_client", label: "Verified Client Work" },
  { value: "internal_experiment", label: "Internal Prototypes" },
  { value: "concept_demo", label: "Concept Architectures" },
];

const CARD_BACKDROPS = [
  "/images/mt-ribbon-flow.jpg",
  "/images/mt-workflow-tubes.jpg",
  "/images/mt-systems-core.jpg",
  "/images/mt-architect-grid.jpg",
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
        className="mt-filter-pills"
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
              className="mt-work-tab text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mt-ring-focus)]"
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <MtCard
          motionId="components-sections-WorkFilterGrid.tsx:1"
          className="mt-filter-enter mt-10 rounded-[26px] p-10 text-center"
        >
          <p className="text-base font-semibold text-ink-heading">
            No items currently published in this category.
          </p>
          <p className="mt-2 text-xs text-ink-muted">
            Montolab publishes client engagements strictly after formal written
            client authorization is granted.
          </p>
        </MtCard>
      ) : (
        <div className="mt-10 grid grid-cols-1 gap-7 lg:grid-cols-2">
          {filtered.map((item, idx) => {
            const meta = WORK_TYPE_META[item.workType];
            const previewSteps = item.automatedWorkflowAfter.slice(0, 3);
            const backdropUrl = CARD_BACKDROPS[idx % CARD_BACKDROPS.length];

            return (
              <MtCard
                motionId={
                  "components-sections-WorkFilterGrid.tsx:2:" + String(item.id)
                }
                key={`${filter}-${item.id}`}
                as="article"
                interactive
                staggerIndex={idx}
                style={
                  {
                    "--mt-ed-card-bg": `url('${backdropUrl}')`,
                  } as React.CSSProperties
                }
                className="mt-portfolio-card mt-dark-surface mt-filter-enter group flex flex-col justify-between p-6 sm:p-8"
              >
                <div className="mt-portfolio-backdrop" aria-hidden="true" />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-8 top-0 z-10 h-1.5 w-16 rounded-b-full bg-[linear-gradient(96deg,#3B5BDB_0%,#9C36B5_50%,#E84C54_100%)]"
                />

                <div className="relative z-10 flex flex-1 flex-col justify-between gap-6">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.08] px-3.5 py-1 text-xs font-medium text-white">
                        <ShieldCheck className="h-3.5 w-3.5 text-[var(--mt-dark-island-accent)]" />
                        {meta.label}
                      </span>
                      <span className="font-mono text-xs text-white/70">
                        0{idx + 1} · {item.industry}
                      </span>
                    </div>

                    <p className="mt-5 font-mono text-xs text-[var(--mt-dark-island-accent)]">
                      / {item.businessType} /
                      {item.projectDuration ? ` · ${item.projectDuration}` : ""}
                    </p>

                    <div className="mt-2 flex items-start justify-between gap-4">
                      <h2 className="font-heading text-2xl font-medium leading-tight tracking-[-0.03em] text-white sm:text-[1.75rem]">
                        <Link
                          href={`/case-studies/${item.slug}`}
                          className="transition-colors hover:text-[var(--mt-dark-island-accent)]"
                        >
                          {item.title}
                        </Link>
                      </h2>
                      <Link
                        href={`/case-studies/${item.slug}`}
                        aria-label={`Open ${item.title}`}
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/20 bg-white/[0.06] text-white transition-all group-hover:border-transparent group-hover:bg-[linear-gradient(96deg,#3B5BDB_0%,#9C36B5_50%,#E84C54_100%)]"
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-white/80">
                      {item.problemSummary}
                    </p>
                  </div>

                  {previewSteps.length > 0 && (
                    <div className="mt-frosted-overlay mt-portfolio-pipeline">
                      <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-white">
                        <Layers className="h-3.5 w-3.5 text-[var(--mt-dark-island-accent)]" />
                        Automated Pipeline
                      </p>
                      <ol className="mt-3 space-y-2">
                        {previewSteps.map((stepText, stepIdx) => (
                          <li
                            key={stepIdx}
                            className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5 text-xs text-white/80"
                          >
                            <span className="font-mono text-[var(--mt-dark-island-accent)]">
                              0{stepIdx + 1}
                            </span>
                            <span>{stepText}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  <div>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-white/70">
                      {item.technologiesUsed.map((tech) => (
                        <span key={tech}>/{tech}/</span>
                      ))}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-white/12 pt-4">
                      <span className="text-xs text-white/70">
                        {meta.disclosure}
                      </span>
                      <MtArrowButton
                        href={`/case-studies/${item.slug}`}
                        variant="surface"
                        size="sm"
                      >
                        Inspect Blueprint
                      </MtArrowButton>
                    </div>
                  </div>
                </div>
              </MtCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
