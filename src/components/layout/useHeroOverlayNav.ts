"use client";

import { useEffect, type RefObject } from "react";

/**
 * Phase 20 — reference-style header on the new (neural) home:
 * - over the hero the bar is transparent and scrolls away with the page;
 * - once the hero is mostly passed, it slides down from the top and stays;
 * - scrolling back into the hero slides it up again (same motion, reversed).
 * Only active when a `.nx-home .nx-hero` is on the page; every other page keeps
 * the normal floating bar. State is written as `data-hero-nav` (no re-renders).
 */
export function useHeroOverlayNav(headerRef: RefObject<HTMLElement | null>, pathname: string) {
  useEffect(() => {
    const header = headerRef.current;
    if (!header || typeof window === "undefined") return;
    let hero: HTMLElement | null = null;
    let state = "";
    let frame = 0;
    let leaveTimer = 0;
    const set = (next: string) => {
      state = next;
      if (next) header.setAttribute("data-hero-nav", next);
      else header.removeAttribute("data-hero-nav");
    };
    const update = () => {
      frame = 0;
      if (!hero || !hero.isConnected) hero = document.querySelector<HTMLElement>(".nx-home .nx-hero");
      if (!hero) {
        if (state) set("");
        return;
      }
      const threshold = Math.max(220, hero.offsetTop + hero.offsetHeight * 0.62);
      const pinned = window.scrollY > threshold;
      if (pinned) {
        window.clearTimeout(leaveTimer);
        if (state !== "pinned") set("pinned");
      } else if (state === "pinned") {
        set("leaving");
        leaveTimer = window.setTimeout(() => {
          if (state === "leaving") set("top");
        }, 460);
      } else if (state !== "leaving" && state !== "top") {
        set("top");
      }
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    // The neural home may mount after the header (streaming / editor preview).
    const late = window.setTimeout(update, 400);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(leaveTimer);
      window.clearTimeout(late);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      header.removeAttribute("data-hero-nav");
    };
  }, [headerRef, pathname]);
}
