import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { PinnedHero } from "@/components/sections/PinnedHero";

vi.mock("@/components/animations/InteractiveGlobeCanvas", () => ({
  InteractiveGlobeCanvas: () => <div data-test="globe" />,
}));

describe("Home 3-inspired hero structure", () => {
  it("keeps CMS title, subtitle, CTA links, decorative media order, and no globe", () => {
    const html = renderToStaticMarkup(
      <PinnedHero
        headlineOverride="Example CMS heading"
        subtitleOverride="Example CMS subtitle"
        primaryCtaLabel="Book a review"
        primaryCtaHref="/contact?intent=call"
        secondaryCtaLabel="See live demo"
        secondaryCtaHref="/demos"
      />
    );
    expect(html).toContain("Example CMS heading");
    expect(html).toContain("Example CMS subtitle");
    expect(html).toContain('href="/contact?intent=call"');
    expect(html).toContain('href="/demos"');
    expect(html).not.toContain('data-test="globe"');
    expect(html.indexOf("Example CMS heading")).toBeLessThan(
      html.indexOf('class="neuros-hero-media"')
    );
    expect(html.indexOf('class="neuros-hero-media"')).toBeLessThan(
      html.indexOf("Example CMS subtitle")
    );
    expect(html).toContain('class="neuros-hero-media" aria-hidden="true"');
  });

  it("keeps editor updates, command centre and reduced motion hooks", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "src/components/sections/PinnedHero.tsx"),
      "utf8"
    );
    for (const existing of [
      "omniflow:ve-hero-update",
      "canvasCfg.showCommandCenter",
      "prefers-reduced-motion: reduce",
      "document.hidden",
    ]) {
      expect(src).toContain(existing);
    }
  });

  it("states the responsive heading CSS variables and uses no fake video controls", () => {
    const css = fs.readFileSync(
      path.join(process.cwd(), "src/styles/neuros-home-hero.css"),
      "utf8"
    );
    for (const n of [
      "var(--of-hero-title-size-mobile, 40px)",
      "var(--of-hero-title-size-mobile, 60px)",
      "var(--of-hero-title-size-mobile, 80px)",
    ]) {
      expect(css).toContain(n);
    }
    const html = renderToStaticMarkup(<PinnedHero headlineOverride="Example" />);
    expect(html).not.toContain('aria-label="Play video"');
  });
});
