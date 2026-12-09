"use client";

import { useEffect, type RefObject } from "react";

/**
 * Phase 26 — the floating header switches from `sticky` to `position: fixed`
 * once the page is scrolled (`data-scrolled="true"`). A fixed element leaves the
 * document flow, so without a reserve every inner page (blog, about, …) jumped
 * up by the header's height mid-scroll ("card suddenly goes up / gets stuck").
 *
 * This keeps the header's in-flow footprint (height + vertical margins, never
 * negative — the home overlay header has a negative bottom margin and therefore
 * reserves 0) in `--mt-header-reserve` on the site shell. CSS applies it to
 * `main` only while the header is fixed, so the content never moves.
 */
export function measureHeaderFootprint(height: number, marginTop: string, marginBottom: string): number {
  const mt = Number.parseFloat(marginTop) || 0;
  const mb = Number.parseFloat(marginBottom) || 0;
  const value = Math.round(height + mt + mb);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function useHeaderFlowReserve(headerRef: RefObject<HTMLElement | null>, pathname: string) {
  useEffect(() => {
    const header = headerRef.current;
    const shell = header?.parentElement;
    if (!header || !shell || typeof window === "undefined") return;
    const write = () => {
      const cs = window.getComputedStyle(header);
      const px = measureHeaderFootprint(header.offsetHeight, cs.marginTop, cs.marginBottom);
      shell.style.setProperty("--mt-header-reserve", `${px}px`);
    };
    write();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(write);
      observer.observe(header);
    }
    window.addEventListener("resize", write, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", write);
    };
  }, [headerRef, pathname]);
}
