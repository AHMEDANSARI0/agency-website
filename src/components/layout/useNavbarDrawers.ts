"use client";

import { useEffect, useState, type RefObject, type Dispatch, type SetStateAction } from "react";

export function useNavbarDrawers({ mobileOpen, contactOpen, drawerRef, setMobileOpen, setContactOpen, setOpenMenu }: {
  mobileOpen: boolean;
  contactOpen: boolean;
  drawerRef: RefObject<HTMLElement | null>;
  setMobileOpen: Dispatch<SetStateAction<boolean>>;
  setContactOpen: Dispatch<SetStateAction<boolean>>;
  setOpenMenu: Dispatch<SetStateAction<string | null>>;
}) {
  const [scrolled, setScrolled] = useState(false);

  // Portal drawers lock background scroll and keep keyboard focus inside.
  useEffect(() => {
    if (!mobileOpen && !contactOpen) return;
    const previousOverflow = document.body.style.overflow;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() => drawerRef.current?.querySelector<HTMLElement>("[data-drawer-close]")?.focus());
    const trapTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !drawerRef.current) return;
      const candidates = Array.from(drawerRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )).filter((element) => element.getClientRects().length > 0);
      if (!candidates.length) { event.preventDefault(); drawerRef.current.focus(); return; }
      const first = candidates[0];
      const last = candidates[candidates.length - 1];
      if (event.shiftKey && (document.activeElement === first || !drawerRef.current.contains(document.activeElement))) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !drawerRef.current.contains(document.activeElement))) {
        event.preventDefault(); first.focus();
      }
    };
    document.addEventListener("keydown", trapTab);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", trapTab);
      document.body.style.overflow = previousOverflow;
      if (opener?.isConnected) opener.focus();
    };
  }, [mobileOpen, contactOpen, drawerRef]);

  useEffect(() => {
    const breakpoint = window.matchMedia("(min-width: 1280px)");
    const syncViewport = () => {
      if (breakpoint.matches) setMobileOpen(false);
      else setContactOpen(false);
      setOpenMenu(null);
    };
    breakpoint.addEventListener("change", syncViewport);
    return () => breakpoint.removeEventListener("change", syncViewport);
  }, [setMobileOpen, setContactOpen, setOpenMenu]);

  useEffect(() => {
    let rafId = 0;
    let last = false;
    const sync = () => {
      rafId = 0;
      const next = (window.scrollY || document.documentElement.scrollTop || 0) > 18;
      if (next !== last) {
        last = next;
        setScrolled(next);
      }
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(sync);
    };
    sync();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return { scrolled };
}
