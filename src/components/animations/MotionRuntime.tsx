"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useReducedMotionChange } from "@/components/animations/useReducedMotionChange";

interface LenisInstance {
  raf: (time: number) => void;
  destroy: () => void;
}

/**
 * Progressive-enhancement viewport reveal & smooth-scroll runtime.
 * Optimized for zero layout thrashing and instant App Router transitions:
 * - Single Lenis instance persisted across route transitions unless reduced-motion changes
 * - Batched IntersectionObserver registration for `[data-reveal]` elements
 * - Scoped `--of-motion-scale` watch on `#omniflow-theme-tokens` only (no head subtree storms)
 */
export function MotionRuntime() {
  const pathname = usePathname();
  const prefersReduced = useReducedMotionChange();
  const [motionScaleKey, setMotionScaleKey] = useState("1");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const readScale = () => {
      const val = window
        .getComputedStyle(document.documentElement)
        .getPropertyValue("--of-motion-scale")
        .trim();
      return val || "1";
    };

    setMotionScaleKey((prev) => {
      const next = readScale();
      return prev === next ? prev : next;
    });

    const tokenStyleEl = document.getElementById("omniflow-theme-tokens");
    if (!tokenStyleEl) return;

    const observer = new MutationObserver(() => {
      const next = readScale();
      setMotionScaleKey((prev) => (prev === next ? prev : next));
    });
    observer.observe(tokenStyleEl, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, []);

  // 1. Long-lived Lenis smooth scrolling (never torn down on normal route clicks!)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const root = document.documentElement;
    const rawScale = Number.parseFloat(motionScaleKey);
    const themeMotionDisabled = Number.isFinite(rawScale) && rawScale <= 0;
    const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
    const saveData = Boolean(
      (
        navigator as Navigator & {
          connection?: { saveData?: boolean };
        }
      ).connection?.saveData
    );

    if (prefersReduced || themeMotionDisabled) {
      root.removeAttribute("data-motion");
      return;
    }

    root.setAttribute("data-motion", "ready");
    if (coarsePointer || saveData) return;

    let cancelled = false;
    let rafId = 0;
    let lenis: LenisInstance | null = null;
    let idleHandle: number | null = null;

    const bootLenis = async () => {
      try {
        const mod = await import("lenis");
        if (cancelled) return;
        const LenisCtor = mod.default;
        lenis = new LenisCtor({
          duration: 0.92,
          smoothWheel: true,
          wheelMultiplier: 0.98,
          touchMultiplier: 1,
        });

        const tick = (time: number) => {
          if (cancelled || !lenis) return;
          lenis.raf(time);
          rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);
      } catch {
        // Native browser scroll remains active if Lenis chunk fails to load
      }
    };

    const win = window as Window & {
      requestIdleCallback?: (
        cb: () => void,
        opts?: { timeout: number }
      ) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === "function") {
      idleHandle = win.requestIdleCallback(() => void bootLenis(), {
        timeout: 900,
      });
    } else {
      idleHandle = window.setTimeout(() => void bootLenis(), 140);
    }

    return () => {
      cancelled = true;
      if (idleHandle !== null) {
        if (typeof win.cancelIdleCallback === "function") {
          win.cancelIdleCallback(idleHandle);
        } else {
          window.clearTimeout(idleHandle);
        }
      }
      if (rafId) window.cancelAnimationFrame(rafId);
      if (lenis) lenis.destroy();
    };
  }, [prefersReduced, motionScaleKey]);

  // 2. Per-route IntersectionObserver for `[data-reveal]` & wave-text headings
  useEffect(() => {
    if (typeof window === "undefined") return;
    const root = document.documentElement;
    const rawScale = Number.parseFloat(motionScaleKey);
    const themeMotionDisabled = Number.isFinite(rawScale) && rawScale <= 0;

    const revealAllImmediately = () => {
      document
        .querySelectorAll<HTMLElement>("[data-reveal]:not(.in)")
        .forEach((el) => {
          el.classList.add("in", "is-visible");
        });
    };

    if (prefersReduced || themeMotionDisabled) {
      root.removeAttribute("data-motion");
      revealAllImmediately();
      return;
    }

    root.setAttribute("data-motion", "ready");

    if (typeof IntersectionObserver === "undefined") {
      revealAllImmediately();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("in", "is-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      {
        rootMargin: "0px 0px -6% 0px",
        threshold: 0.08,
      }
    );

    const raf = window.requestAnimationFrame(() => {
      const targets = document.querySelectorAll<HTMLElement>(
        "[data-reveal]:not(.in)"
      );
      targets.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.94 && rect.bottom > 0) {
          el.classList.add("in", "is-visible");
        } else {
          observer.observe(el);
        }
      });
    });

    return () => {
      window.cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [pathname, prefersReduced, motionScaleKey]);

  return null;
}
