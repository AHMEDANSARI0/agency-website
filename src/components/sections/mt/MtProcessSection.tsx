"use client";

import { useReducedMotionChange } from "@/components/animations/useReducedMotionChange";

import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, FileCheck2, RotateCcw } from "lucide-react";
import {
  MtArrowButton,
  MtCard,
  MtSectionHeader,
} from "@/components/ui/mt";

import { PROCESS_PHASES_4, type ProcessPhaseItem } from "@/components/sections/mt/process-phases";

export { PROCESS_PHASES_4 };
export type { ProcessPhaseItem };

/**
 * Phase 48: every word of the strip is editable (How it works page labels).
 * When `content` is given an empty text hides it; phases with no title are left out.
 */
export interface ProcessStripContent {
  eyebrow: string;
  title: string;
  description: string;
  actionLabel: string;
  actionHref: string;
  ofWord: string;
  resumeLabel: string;
  note: string;
  ctaLabel: string;
  ctaHref: string;
  phases: ProcessPhaseItem[];
}

export function MtProcessSection({
  title,
  description,
  content,
}: { title?: string; description?: string; content?: ProcessStripContent } = {}) {
  const shown = content ? content.phases.filter((p) => p.title.trim()) : PROCESS_PHASES_4;
  const phases = shown.length > 0 ? shown : PROCESS_PHASES_4;
  const phaseCount = Math.max(phases.length, 1);
  const eyebrow = content ? content.eyebrow : "How We Work";
  const actionLabel = content ? content.actionLabel : "See how it works";
  const actionHref = content?.actionHref || "/how-it-works";
  const ofWord = content ? content.ofWord : "of";
  const resumeLabel = content ? content.resumeLabel : "Resume scroll sync";
  const note = content ? content.note : "You keep 100% admin access to every workflow we deliver.";
  const ctaLabel = content ? content.ctaLabel : "Book a free workflow review";
  const ctaHref = content?.ctaHref || "/contact?intent=call&source=process_section";
  const headTitle = content ? content.title : title?.trim() || "Four clear phases from workflow review to handover.";
  const headText = content
    ? content.description
    : description?.trim() || "No open-ended retainers or black-box setups. Every project follows four predictable steps with your team in control.";
  const motionPreferenceVersion = useReducedMotionChange();
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const pillRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [userPinned, setUserPinned] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || userPinned) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let rafId = 0;
    const updateFromScroll = () => {
      rafId = 0;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const raw = (vh * 0.68 - rect.top) / Math.max(rect.height * 0.82, 280);
      const clamped = Math.max(0, Math.min(0.999, raw));
      const idx = Math.floor(clamped * phaseCount);
      setActiveIndex(idx);
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateFromScroll);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    updateFromScroll();

    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [userPinned, motionPreferenceVersion, phaseCount]);

  const activePhase = phases[activeIndex] ?? phases[0];
  const progressRatio = (activeIndex + 1) / phaseCount;

  const handlePillKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const delta = e.key === "ArrowRight" ? 1 : -1;
    const nextIdx =
      (idx + delta + phaseCount) % phaseCount;
    setActiveIndex(nextIdx);
    setUserPinned(true);
    pillRefs.current[nextIdx]?.focus();
  };

  return (
    <div ref={sectionRef}>
      <MtSectionHeader
        align="split"
        eyebrow={eyebrow}
        title={headTitle}
        description={headText}
        action={
          actionLabel ? (
            <MtArrowButton href={actionHref} variant="surface">
              {actionLabel}
            </MtArrowButton>
          ) : undefined
        }
      />

      {/* Scroll-Synced 4-Phase Progress Bar */}
      <div className="mt-10">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="font-medium">
            {activePhase.phaseLabel}{` ${ofWord} ${String(phaseCount).padStart(2, "0")} · `}{activePhase.title}
          </span>
          {userPinned && (
            <button
              type="button"
              onClick={() => setUserPinned(false)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:text-primary-hover"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{resumeLabel}</span>
            </button>
          )}
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
          <div
            className="h-full origin-left rounded-full bg-primary transition-transform duration-300"
            style={{ transform: `scaleX(${progressRatio})` }}
          />
        </div>
      </div>

      {/* 4-Phase Selector Pills + Active Phase Detail Card */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div
          role="group"
          aria-label="4-phase delivery process"
          onFocusCapture={() => setUserPinned(true)}
          className="flex flex-col gap-3 lg:col-span-5"
        >
          {phases.map((step, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={step.num}
                ref={(el) => {
                  pillRefs.current[idx] = el;
                }}
                type="button"
                aria-pressed={active}
                data-active={active ? "true" : "false"}
                onClick={() => {
                  setActiveIndex(idx);
                  setUserPinned(true);
                }}
                onKeyDown={(e) => handlePillKeyDown(e, idx)}
                className="mt-process-pill text-left"
              >
                <span
                  className={`mt-process-num ${
                    active
                      ? "bg-[var(--mt-button-primary-bg)] text-[color:var(--mt-button-primary-text)]"
                      : "bg-surface-muted text-ink-muted"
                  }`}
                >
                  {step.num}
                </span>
                <div className="min-w-0 flex-1 py-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-ink-heading">
                      {step.title}
                    </span>
                    <span className="shrink-0 text-[0.7rem] text-ink-muted">
                      {step.duration}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <MtCard motionId="components-sections-montolab-MtProcessSection.tsx:1" className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full border border-primary/30 bg-accent-subtle px-3 py-1 text-xs font-semibold text-primary">
                {activePhase.phaseLabel && activePhase.duration ? (
                  <>
                    {activePhase.phaseLabel} · {activePhase.duration}
                  </>
                ) : (
                  activePhase.phaseLabel || activePhase.duration
                )}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                <FileCheck2 className="h-3.5 w-3.5 text-primary" />
                <span>{activePhase.deliverable}</span>
              </span>
            </div>

            <h3 className="mt-h3 mt-4 text-ink-heading">
              {activePhase.title}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-ink-body sm:text-base">
              {activePhase.detail}
            </p>

            <ul className="mt-6 space-y-2.5 border-t border-line pt-5">
              {activePhase.checkpoints.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-xs text-ink-body sm:text-sm"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <span className="text-xs text-ink-muted">
              {note}
            </span>
            {ctaLabel && (
            <MtArrowButton
              href={ctaHref}
              variant="primary"
              size="sm"
            >
              {ctaLabel}
            </MtArrowButton>
            )}
          </div>
        </MtCard>
      </div>
    </div>
  );
}
