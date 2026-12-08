"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { NxChevron } from "@/components/sections/neural/neural-ui";

export interface NeuralQuote {
  id: string;
  quote: string;
  author: string;
}

/** Quote slider inside the dark testimonial card (notch arrows bottom-right). */
export function NeuralTestimonialSlider({ quotes }: { quotes: NeuralQuote[] }) {
  const [active, setActive] = useState(0);
  const count = quotes.length;
  const go = useCallback((delta: number) => setActive((i) => (i + delta + count) % count), [count]);
  if (count === 0) return null;
  const current = quotes[Math.min(active, count - 1)];
  return (
    <>
      <div className="nx-testi-slide" key={current.id} aria-live="polite">
        <svg viewBox="0 0 32 24" className="nx-quote-mark" fill="currentColor" aria-hidden="true">
          <path d="M9.6 0h7.2L10.4 24H0.8zM24.8 0H32L25.6 24h-9.6z" />
        </svg>
        <blockquote className="nx-testi-quote">{current.quote}</blockquote>
        {current.author && <p className="nx-testi-author">- {current.author}</p>}
      </div>
      {count > 1 && (
        <div className="nx-notch nx-testi-nav">
          <button type="button" className="nx-arrow-btn" aria-label="Previous testimonial" onClick={() => go(-1)}>
            <NxChevron dir="left" />
          </button>
          <button type="button" className="nx-arrow-btn" aria-label="Next testimonial" onClick={() => go(1)}>
            <NxChevron />
          </button>
        </div>
      )}
    </>
  );
}

/** Counts the numeric part of "1,000+" / "98%" / "$10 mil" up once it is seen. */
export function NeuralCountUp({ value, className }: { value: string; className?: string }) {
  const match = value.match(/^(\D*)([\d,.]+)(.*)$/);
  const target = match ? Number(match[2].replace(/,/g, "")) : NaN;
  const ref = useRef<HTMLSpanElement | null>(null);
  const outRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const out = outRef.current;
    if (out) out.textContent = value;
    // Frames write straight to the DOM node: no React re-render per frame.
    const setShown = (text: string) => {
      if (out) out.textContent = text;
    };
    const node = ref.current;
    if (!node || !match || !Number.isFinite(target) || target === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const [, prefix, digits, suffix] = match;
    const decimals = digits.includes(".") ? digits.split(".")[1].length : 0;
    const useCommas = digits.includes(",");
    const format = (n: number) => {
      const fixed = n.toFixed(decimals);
      return useCommas ? Number(fixed).toLocaleString("en-US", { minimumFractionDigits: decimals }) : fixed;
    };
    let frame = 0;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / 1600);
          const eased = 1 - Math.pow(1 - t, 3);
          setShown(`${prefix}${format(target * eased)}${suffix}`);
          if (t < 1) frame = requestAnimationFrame(tick);
        };
        setShown(`${prefix}${format(0)}${suffix}`);
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.4 }
    );
    io.observe(node);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <span ref={ref} className={className}>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" ref={outRef}>
        {value}
      </span>
    </span>
  );
}

/**
 * Measures the visual line of every split heading word (`--nx-l`) so lines rise
 * one after another, and keeps the gradient continuous across split words.
 * Reads first, writes after: one layout pass, no thrashing.
 */
function measureWords(scope: ParentNode) {
  const groups = new Map<Element, HTMLElement[]>();
  scope.querySelectorAll<HTMLElement>(".nx-w").forEach((w) => {
    const host = w.parentElement?.closest("h1,h2,h3,p,blockquote,span:not(.nx-w)") ?? w.parentElement;
    if (!host) return;
    const list = groups.get(host);
    if (list) list.push(w);
    else groups.set(host, [w]);
  });
  const writes: Array<() => void> = [];
  groups.forEach((words) => {
    const tops = words.map((w) => w.offsetTop);
    const lefts = words.map((w) => w.offsetLeft);
    const widths = words.map((w) => w.offsetWidth);
    let line = 0;
    let lastTop = tops[0] ?? 0;
    const lines = tops.map((top) => {
      if (Math.abs(top - lastTop) > 4) {
        line += 1;
        lastTop = top;
      }
      return line;
    });
    const grad = words.map((w, i) => (w.classList.contains("nx-gradient-text") ? i : -1)).filter((i) => i >= 0);
    let gx = 0;
    let gw = 0;
    if (grad.length > 1) {
      gx = Math.min(...grad.map((i) => lefts[i]));
      gw = Math.max(...grad.map((i) => lefts[i] + widths[i])) - gx;
    }
    writes.push(() => {
      words.forEach((w, i) => w.style.setProperty("--nx-l", String(lines[i])));
      if (gw > 0) {
        grad.forEach((i) => {
          words[i].style.setProperty("--nx-gw", `${gw}px`);
          words[i].style.setProperty("--nx-gx", `${gx - lefts[i]}px`);
        });
      }
    });
  });
  writes.forEach((write) => write());
}

/** Scroll-reveal for [data-nx-reveal] plus the red back-to-top pill. */
export function NeuralRuntime({ rootId }: { rootId: string }) {
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const root = document.getElementById(rootId);
    if (!root) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mark = (el: Element) => el.setAttribute("data-nx-in", "true");
    const io =
      reduce || typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            (entries) =>
              entries.forEach((e) => {
                if (e.isIntersecting) {
                  mark(e.target);
                  io?.unobserve(e.target);
                }
              }),
            { rootMargin: "0px 0px -9% 0px", threshold: 0 }
          );
    const observeAll = () => {
      const pending = root.querySelectorAll("[data-nx-reveal]:not([data-nx-in])");
      if (!io) return pending.forEach(mark);
      // IntersectionObserver reports the first state asynchronously and off the
      // scroll path, so no layout-reading loop runs on the main thread.
      pending.forEach((el) => io.observe(el));
    };
    measureWords(root);
    root.setAttribute("data-nx-ready", "true");
    observeAll();
    // Fonts change word widths: re-measure once they are ready.
    document.fonts?.ready.then(() => measureWords(root)).catch(() => undefined);

    // Editor live preview re-renders blocks: pick up new nodes, once per frame.
    let moFrame = 0;
    const mo = new MutationObserver(() => {
      if (moFrame) return;
      moFrame = requestAnimationFrame(() => {
        moFrame = 0;
        measureWords(root);
        observeAll();
      });
    });
    mo.observe(root, { childList: true, subtree: true });

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => measureWords(root), 180);
    };
    window.addEventListener("resize", onResize, { passive: true });

    let scrollFrame = 0;
    let lastShow: boolean | null = null;
    const update = () => {
      scrollFrame = 0;
      const next = window.scrollY > window.innerHeight * 0.6;
      if (next !== lastShow) {
        lastShow = next;
        setShowTop(next);
      }
    };
    const onScroll = () => {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io?.disconnect();
      mo.disconnect();
      cancelAnimationFrame(moFrame);
      cancelAnimationFrame(scrollFrame);
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
    };
  }, [rootId]);

  return (
    <button
      type="button"
      className="nx-top"
      data-visible={showTop ? "true" : "false"}
      aria-label="Back to top"
      tabIndex={showTop ? 0 : -1}
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
    >
      <NxChevron dir="up" />
    </button>
  );
}
