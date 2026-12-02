"use client";

import React, { useEffect, useRef, useState } from "react";
import { useReducedMotionChange } from "@/components/animations/useReducedMotionChange";

interface AnimatedStrokeCounterProps {
  value: number;
  label: string;
  suffix?: string;
  className?: string;
}

function isMotionDisabled(): boolean {
  if (typeof window === "undefined") return true;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return true;
  }
  const scaleRaw = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue("--of-motion-scale")
    .trim();
  return scaleRaw !== "" && Number(scaleRaw) <= 0;
}

/**
 * Reference-inspired outlined stroke count-up figure for verified CMS counts only.
 * Renders an aria-hidden stroked SVG numeral + sr-only accessible text so screen
 * readers and WCAG contrast checks always read crisp, high-contrast real values.
 */
export function AnimatedStrokeCounter({
  value,
  label,
  suffix = "",
  className = "",
}: AnimatedStrokeCounterProps) {
  const safeTarget = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
  const motionVersion = useReducedMotionChange();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const hasAnimatedRef = useRef(false);
  const [displayValue, setDisplayValue] = useState<number>(safeTarget);

  useEffect(() => {
    setDisplayValue(safeTarget);
  }, [safeTarget]);

  useEffect(() => {
    const node = rootRef.current;
    if (!node || safeTarget <= 0 || hasAnimatedRef.current) return;
    if (isMotionDisabled() || typeof IntersectionObserver === "undefined") {
      setDisplayValue(safeTarget);
      return;
    }

    let rafId = 0;
    let observer: IntersectionObserver | undefined;

    const runCountUp = () => {
      if (hasAnimatedRef.current) return;
      hasAnimatedRef.current = true;
      const durationMs = 700;
      const startTime = performance.now();
      setDisplayValue(0);

      const step = (now: number) => {
        if (document.hidden || isMotionDisabled()) {
          setDisplayValue(safeTarget);
          rafId = 0;
          return;
        }
        const elapsed = Math.min(1, Math.max(0, (now - startTime) / durationMs));
        const eased = 1 - Math.pow(1 - elapsed, 3);
        const current = Math.round(eased * safeTarget);
        setDisplayValue(current);
        if (elapsed < 1) {
          rafId = window.requestAnimationFrame(step);
        } else {
          setDisplayValue(safeTarget);
          rafId = 0;
        }
      };

      rafId = window.requestAnimationFrame(step);
    };

    try {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              observer?.disconnect();
              runCountUp();
              break;
            }
          }
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.15 }
      );
      observer.observe(node);
    } catch {
      setDisplayValue(safeTarget);
    }

    return () => {
      observer?.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [safeTarget, motionVersion]);

  const renderedText = suffix
    ? `${displayValue}${suffix}`
    : String(displayValue).padStart(2, "0");
  const charCount = Math.max(2, renderedText.length);
  const viewBoxWidth = charCount * 58 + 16;

  return (
    <div
      ref={rootRef}
      data-stroke-counter=""
      data-counter-target={safeTarget}
      className={`neuros-stroke-counter inline-flex flex-col items-start ${className}`}
    >
      <span className="sr-only">
        {safeTarget}
        {suffix} {label}
      </span>
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${viewBoxWidth} 88`}
        className="neuros-stroke-counter-svg h-14 w-auto overflow-visible sm:h-16 lg:h-[4.5rem]"
      >
        <text
          x="2"
          y="72"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          className="neuros-stroke-counter-glyphs"
        >
          {renderedText}
        </text>
      </svg>
      <span
        aria-hidden="true"
        className="neuros-stroke-counter-label text-xs font-medium tracking-wide text-[var(--of-color-body)]"
      >
        {label}
      </span>
    </div>
  );
}
