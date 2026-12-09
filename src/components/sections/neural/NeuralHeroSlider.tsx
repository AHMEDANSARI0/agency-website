"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { MontolabPixelCutMSvg } from "@/components/ui/BrandMark";
import { NxButton, NxChevron, NxImg, NxLines } from "@/components/sections/neural/neural-ui";

export interface NeuralHeroSlide {
  id: string;
  title: string;
  text: string;
  imageUrl: string;
  ctaLabel: string;
  ctaHref: string;
}

const AUTOPLAY_MS = 6500;

/** Rounded hero with cross-fading slides, re-animated copy and notch arrows. */
export function NeuralHeroSlider({
  eyebrow,
  slides,
  layoutVars,
}: {
  eyebrow: string;
  slides: NeuralHeroSlide[];
  /** Phase 26: admin alignment / padding as CSS custom properties (see hero-layout.ts). */
  layoutVars?: Record<string, string>;
}) {
  const [active, setActive] = useState(0);
  const pausedRef = useRef(false);
  const count = slides.length;

  const go = useCallback(
    (delta: number) => setActive((i) => (count ? (i + delta + count) % count : 0)),
    [count]
  );

  useEffect(() => {
    if (count < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (!pausedRef.current && document.visibilityState === "visible") go(1);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [count, go]);

  useEffect(() => {
    if (active >= count) setActive(0);
  }, [active, count]);

  return (
    <section
      className="nx-hero"
      style={layoutVars as React.CSSProperties | undefined}
      aria-roledescription="carousel"
      aria-label="Highlights"
      onMouseEnter={() => (pausedRef.current = true)}
      onMouseLeave={() => (pausedRef.current = false)}
      onFocusCapture={() => (pausedRef.current = true)}
      onBlurCapture={() => (pausedRef.current = false)}
    >
      {slides.map((slide, idx) => {
        const isActive = idx === active;
        const Heading = idx === 0 ? "h1" : "h2";
        return (
          <div
            key={slide.id}
            className="nx-hero-slide"
            data-active={isActive ? "true" : "false"}
            role="group"
            aria-roledescription="slide"
            aria-label={`${idx + 1} of ${count}`}
            aria-hidden={isActive ? undefined : true}
            inert={isActive ? undefined : true}
          >
            <div className="nx-hero-media">
              <NxImg src={slide.imageUrl} alt="" sizes="100vw" priority={idx === 0} />
            </div>
            <div className="nx-hero-shade" aria-hidden="true" />
            <div className="nx-hero-inner">
              {eyebrow.trim() && (
                <p className="nx-hero-badge" data-nx-anim="" style={{ "--nx-d": 0 } as React.CSSProperties}>
                  <MontolabPixelCutMSvg />
                  {eyebrow}
                </p>
              )}
              <Heading className="nx-h1 nx-hero-title" data-nx-anim="" style={{ "--nx-d": 1 } as React.CSSProperties}>
                <NxLines text={slide.title} />
              </Heading>
              {slide.text.trim() && (
                <p className="nx-hero-text" data-nx-anim="" style={{ "--nx-d": 2 } as React.CSSProperties}>
                  {slide.text}
                </p>
              )}
              {slide.ctaLabel.trim() && (
                <div data-nx-anim="" style={{ "--nx-d": 3 } as React.CSSProperties}>
                  <NxButton href={slide.ctaHref} tone="red">
                    {slide.ctaLabel}
                  </NxButton>
                </div>
              )}
            </div>
          </div>
        );
      })}
      {count > 1 && (
        <div className="nx-notch nx-hero-arrows">
          <button type="button" className="nx-arrow-btn" aria-label="Previous slide" onClick={() => go(-1)}>
            <NxChevron dir="left" />
          </button>
          <button type="button" className="nx-arrow-btn" aria-label="Next slide" onClick={() => go(1)}>
            <NxChevron />
          </button>
        </div>
      )}
    </section>
  );
}
