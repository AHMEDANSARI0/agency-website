"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronUp } from "lucide-react";

/**
 * GPU-composited top reading-progress hairline + Neuros-inspired vertical pill Back-to-Top trigger.
 * Uses transform: scaleX() via ref to avoid React re-renders on every scroll frame.
 */
export function ScrollProgressBar() {
  const barRef = useRef<HTMLDivElement | null>(null);
  const [showTopBtn, setShowTopBtn] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let rafId = 0;
    let lastShow = false;

    const update = () => {
      rafId = 0;
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop || 0;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, scrollTop / maxScroll));

      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }

      const shouldShow = scrollTop > 420;
      if (shouldShow !== lastShow) {
        lastShow = shouldShow;
        setShowTopBtn(shouldShow);
      }
    };

    const onScrollOrResize = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, []);

  function handleScrollTop() {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scale = window
      .getComputedStyle(document.documentElement)
      .getPropertyValue("--of-motion-scale")
      .trim();
    const motionDisabled = scale !== "" && Number(scale) <= 0;
    window.scrollTo({
      top: 0,
      behavior: prefersReduced || motionDisabled ? "auto" : "smooth",
    });
  }

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[2px] bg-transparent opacity-0"
      >
        <div
          ref={barRef}
          className="h-full w-full origin-left bg-brand-gradient will-change-transform"
          style={{ transform: "scaleX(0)" }}
        />
      </div>

      <button
        type="button"
        onClick={handleScrollTop}
        aria-label="Scroll back to top"
        aria-hidden={!showTopBtn}
        tabIndex={showTopBtn ? 0 : -1}
        className={`neuros-back-to-top group fixed bottom-5 right-5 z-40 inline-flex h-[54px] w-[42px] items-center justify-center rounded-full border border-transparent bg-[var(--of-btn-primary-bg,var(--of-color-primary))] text-primary-foreground shadow-elevated transition-all duration-300 ease-[var(--of-ease-balance)] hover:-translate-y-0.5 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--of-ring-focus)] focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
          showTopBtn
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-3 opacity-0"
        }`}
      >
        <ChevronUp className="h-5 w-5 transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0" />
      </button>
    </>
  );
}
