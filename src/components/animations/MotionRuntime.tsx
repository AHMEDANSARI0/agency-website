"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useReducedMotionChange } from "@/components/animations/useReducedMotionChange";

interface LenisInstance {
  raf: (time: number) => void;
  destroy: () => void;
  scrollTo: (
    target: HTMLElement | number,
    options?: { offset?: number; immediate?: boolean }
  ) => void;
}

/**
 * Progressive-enhancement viewport reveal & smooth-scroll runtime.
 * Optimized for zero layout thrashing, keyboard accessibility, and instant App Router transitions:
 * - Single Lenis instance persisted across route transitions unless reduced-motion changes
 * - Native keyboard `#hash` navigation preserved (`e.detail === 0`) so screen readers/Tab focus move natively
 * - Batched IntersectionObserver + MutationObserver registration for `[data-reveal]` elements with fail-visible try/catch
 * - Scoped `--mt-motion-scale` watch on `#montolab-theme-tokens` only (no head subtree storms)
 */
export function MotionRuntime() {
  const pathname = usePathname();
  const motionPreferenceVersion = useReducedMotionChange();
  const [themeMotionRevision, setThemeMotionRevision] = useState("1");
  const lenisRef = useRef<LenisInstance | null>(null);
  const prevPathnameRef = useRef<string>(pathname);

  useEffect(() => {
    if (typeof window === "undefined") return;
    document.documentElement.dataset.motionRuntime = "ready";
    return () => {
      delete document.documentElement.dataset.motionRuntime;
    };
  }, []);

  // Pause every CSS animation while the tab is hidden (globals.css:
  // html[data-tab-hidden="true"] * { animation-play-state: paused }).
  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    const syncTabVisibility = () => {
      if (document.hidden) root.dataset.tabHidden = "true";
      else delete root.dataset.tabHidden;
    };
    syncTabVisibility();
    document.addEventListener("visibilitychange", syncTabVisibility);
    return () => {
      document.removeEventListener("visibilitychange", syncTabVisibility);
      delete root.dataset.tabHidden;
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const readScale = () => {
      const val = window
        .getComputedStyle(document.documentElement)
        .getPropertyValue("--mt-motion-scale")
        .trim();
      return val || "1";
    };

    setThemeMotionRevision((prev) => {
      const next = readScale();
      return prev === next ? prev : next;
    });

    const tokenStyleEl = document.getElementById("montolab-theme-tokens");
    if (!tokenStyleEl) return;

    const observer = new MutationObserver(() => {
      const next = readScale();
      setThemeMotionRevision((prev) => (prev === next ? prev : next));
    });
    observer.observe(tokenStyleEl, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, []);

  // Reset scroll position immediately on App Router pathname transitions
  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      if (lenisRef.current && !window.location.hash) {
        lenisRef.current.scrollTo(0, { immediate: true });
      }
    }
  }, [pathname]);

  // 1. Long-lived Lenis smooth scrolling (never torn down on normal route clicks)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const root = document.documentElement;
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const rawScale = Number.parseFloat(themeMotionRevision);
    const themeMotionDisabled = Number.isFinite(rawScale) && rawScale <= 0;
    const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
    const lowHardware =
      typeof navigator.hardwareConcurrency === "number" &&
      navigator.hardwareConcurrency <= 2;
    const saveData = Boolean(
      (
        navigator as Navigator & {
          connection?: { saveData?: boolean };
        }
      ).connection?.saveData
    );

    if (prefersReduced || themeMotionDisabled) {
      delete document.documentElement.dataset.motion;
      return;
    }

    root.dataset.motion = "ready";
    if (coarsePointer || saveData || lowHardware) return;

    let cancelled = false;
    let rafId = 0;
    let lenis: LenisInstance | null = null;
    let idleHandle: number | null = null;

    const onVisibilityChange = () => {
      if (!document.hidden && lenis && !rafId && !cancelled) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onHashClick = (e: MouseEvent) => {
      // Preserve 100% native browser hash focus navigation for keyboard activation (`e.detail === 0`)
      if (e.detail === 0 || e.defaultPrevented || !lenis) return;
      const anchor = (e.target as HTMLElement | null)?.closest?.(
        'a[href*="#"]'
      ) as HTMLAnchorElement | null;
      if (!anchor) return;
      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch { return; }
      if (
        url.origin !== window.location.origin ||
        url.pathname !== window.location.pathname ||
        url.search !== window.location.search ||
        !url.hash ||
        url.hash === "#"
      ) {
        return;
      }
      let targetId = "";
      try {
        targetId = decodeURIComponent(url.hash.slice(1));
      } catch {
        return;
      }
      const targetEl = document.getElementById(targetId);
      if (!targetEl) return;
      e.preventDefault();
      window.history.pushState(null, "", url.hash);
      lenis.scrollTo(targetEl, { offset: -96 });
    };

    const tick = (time: number) => {
      rafId = 0;
      if (cancelled || !lenis || document.hidden) return;
      lenis.raf(time);
      rafId = window.requestAnimationFrame(tick);
    };

    const bootLenis = async () => {
      try {
        const mod = await import("lenis");
        if (cancelled) return;
        const LenisCtor = mod.default;
        lenis = new LenisCtor({
          lerp: 0.2,
          smoothWheel: true,
          wheelMultiplier: 0.98,
          touchMultiplier: 1,
          prevent: (node: HTMLElement) =>
            Boolean(node?.closest?.("[data-lenis-prevent]")),
        });
        lenisRef.current = lenis;
        rafId = window.requestAnimationFrame(tick);
        document.addEventListener("click", onHashClick);
        document.addEventListener("visibilitychange", onVisibilityChange);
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
      lenisRef.current = null;
      document.removeEventListener("click", onHashClick);
      document.removeEventListener("visibilitychange", onVisibilityChange);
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
  }, [motionPreferenceVersion, themeMotionRevision]);

  // 2. Per-route IntersectionObserver for `[data-reveal]` & dynamic filter tabs
  useEffect(() => {
    if (typeof window === "undefined") return;
    const root = document.documentElement;
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const rawScale = Number.parseFloat(themeMotionRevision);
    const themeMotionDisabled = Number.isFinite(rawScale) && rawScale <= 0;

    const revealAllImmediately = () => {
      document
        .querySelectorAll<HTMLElement>("[data-reveal]:not(.in)")
        .forEach((el) => {
          el.classList.add("in", "is-visible");
        });
    };

    if (prefersReduced || themeMotionDisabled) {
      delete document.documentElement.dataset.motion;
      revealAllImmediately();
      return;
    }

    root.dataset.motion = "ready";

    if (typeof IntersectionObserver === "undefined") {
      revealAllImmediately();
      return;
    }

    let io: IntersectionObserver | null = null;
    let mo: MutationObserver | null = null;
    let raf = 0;

    try {
      io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add("in", "is-visible");
              io?.unobserve(entry.target);
            }
          }
        },
        {
          rootMargin: "0px 0px -6% 0px",
          threshold: 0.08,
        }
      );

      const scanTargets = () => {
        const targets = document.querySelectorAll<HTMLElement>(
          "[data-reveal]:not(.in)"
        );
        targets.forEach((el) => {
          const rect = el.getBoundingClientRect();
          if (rect.top < window.innerHeight * 0.94 && rect.bottom > 0) {
            el.classList.add("in", "is-visible");
          } else {
            io?.observe(el);
          }
        });
      };

      raf = window.requestAnimationFrame(scanTargets);

      if (typeof MutationObserver !== "undefined" && document.body) {
        // Coalesce DOM mutation bursts into one scan per frame (no layout thrash).
        let moRaf = 0;
        mo = new MutationObserver(() => {
          if (moRaf) return;
          moRaf = window.requestAnimationFrame(() => {
            moRaf = 0;
            scanTargets();
          });
        });
        mo.observe(document.body, { childList: true, subtree: true });
      }
    } catch {
      // If an observer fails to initialize, never leave content hidden.
      revealAllImmediately();
    }

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      io?.disconnect();
      mo?.disconnect();
    };
  }, [pathname, motionPreferenceVersion, themeMotionRevision]);

  return null;
}
