import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  HERO_LAYOUT_DEFAULTS,
  HERO_PAD_MAX,
  fluidPx,
  heroLayoutVars,
  heroPadValue,
  sanitizeHeroLayout,
} from "@/features/home-neural/hero-layout";
import { sanitizeNeuralBlockConfig } from "@/features/home-neural/neural-sanitize";
import { NeuralHeroSlider } from "@/components/sections/neural/NeuralHeroSlider";
import { NeuralBlockInspector } from "@/features/admin/theme-editor/NeuralBlockInspector";
import { measureHeaderFootprint } from "@/components/layout/useHeaderFlowReserve";
import type { PageSectionBlock } from "@/types/content";

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");
const safe = (v: unknown, max = 240) =>
  typeof v === "string" && (v.startsWith("/") || v.startsWith("https://")) && !v.startsWith("//") ? v.slice(0, max) : undefined;

describe("Phase 26 — hero alignment + padding from Admin", () => {
  it("padding values are clamped whole px; empty means default", () => {
    expect(heroPadValue("")).toBeUndefined();
    expect(heroPadValue(undefined)).toBeUndefined();
    expect(heroPadValue("abc")).toBeUndefined();
    expect(heroPadValue(true)).toBeUndefined();
    expect(heroPadValue("40")).toBe(40);
    expect(heroPadValue(12.6)).toBe(13);
    expect(heroPadValue(-5)).toBe(0);
    expect(heroPadValue(9999)).toBe(HERO_PAD_MAX);
  });

  it("sanitizer keeps only valid alignment / padding keys, and only for the hero block", () => {
    const raw = {
      block: "hero",
      heroAlign: "bottom",
      heroPadTop: "64",
      heroPadBottom: 1000,
      heroPadSide: "",
      heroPadTopMobile: 20,
      heroPadBottomMobile: "x",
      heroPadSideMobile: 18,
      heroEvil: "<script>",
    };
    const out = sanitizeNeuralBlockConfig(raw, safe);
    expect(out).toMatchObject({ heroAlign: "bottom", heroPadTop: 64, heroPadBottom: HERO_PAD_MAX, heroPadTopMobile: 20, heroPadSideMobile: 18 });
    expect(out).not.toHaveProperty("heroPadSide");
    expect(out).not.toHaveProperty("heroPadBottomMobile");
    expect(out).not.toHaveProperty("heroEvil");
    expect(sanitizeHeroLayout({ heroAlign: "diagonal" })).toEqual({});
    const banner = sanitizeNeuralBlockConfig({ block: "banner", heroAlign: "top", heroPadTop: 10 }, safe);
    expect(banner).not.toHaveProperty("heroAlign");
    expect(banner).not.toHaveProperty("heroPadTop");
  });

  it("settings become CSS custom properties (desktop fluid, mobile exact)", () => {
    expect(fluidPx(0)).toBe("0px");
    expect(fluidPx(100)).toBe("clamp(60px, 6.944vw, 100px)");
    expect(heroLayoutVars(undefined)).toEqual({});
    expect(heroLayoutVars({ heroAlign: "top", heroPadTop: 72, heroPadSideMobile: 16 })).toEqual({
      "--nx-hero-justify": "flex-start",
      "--nx-hero-pt": fluidPx(72),
      "--nx-hero-px-m": "16px",
    });
    expect(heroLayoutVars({ heroAlign: "bottom" })["--nx-hero-justify"]).toBe("flex-end");
    expect(heroLayoutVars({ heroAlign: "center" })["--nx-hero-justify"]).toBe("center");
  });

  it("the slider puts the variables on .nx-hero (nothing hard-coded in markup)", () => {
    const html = renderToStaticMarkup(
      <NeuralHeroSlider
        eyebrow="Montolab"
        slides={[{ id: "a", title: "Hello", text: "t", imageUrl: "", ctaLabel: "Go", ctaHref: "/services" }]}
        layoutVars={heroLayoutVars({ heroAlign: "bottom", heroPadBottom: 40 })}
      />
    );
    expect(html).toContain("--nx-hero-justify:flex-end");
    expect(html).toContain("--nx-hero-pb:clamp(24px, 2.778vw, 40px)");
  });

  it("CSS defaults centre the copy: equal top (under the menu) / bottom padding, copy box fills the slide", () => {
    const css = read("src/styles/home-neural.css");
    const block = css.slice(css.indexOf("Phase 26 — hero copy position from Admin"));
    expect(block).toContain("justify-content: var(--nx-hero-justify, center);");
    expect(block).toContain("min-height: 100%;");
    expect(block).toContain(".nx-hero-slide { position: relative; inset: auto; grid-area: 1 / 1; }");
    expect(block).toContain("padding-top: calc(var(--mt-home-nav-height, 72px) + 8px + var(--nx-hero-pt, clamp(34px, 3.889vw, 56px)));");
    expect(block).toContain("padding-bottom: var(--nx-hero-pb, clamp(34px, 3.889vw, 56px));");
    expect(block).toContain("var(--nx-hero-pt-m, 24px)");
    expect(block).toContain("var(--nx-hero-pb-m, 72px)");
    expect(block).toContain("var(--nx-hero-px-m, 22px)");
    // fallbacks match the documented defaults shown in the editor
    expect(HERO_LAYOUT_DEFAULTS).toMatchObject({ heroAlign: "center", heroPadTop: 56, heroPadBottom: 56, heroPadTopMobile: 24, heroPadBottomMobile: 72, heroPadSideMobile: 22 });
  });

  it("the hero editor shows alignment + desktop/mobile padding with defaults as placeholders", () => {
    const section = {
      id: "s1",
      type: "neural_block",
      title: "Hero",
      config: { block: "hero", heroAlign: "top", heroPadTop: 40 },
    } as unknown as PageSectionBlock;
    const html = renderToStaticMarkup(<NeuralBlockInspector section={section} index={0} onUpdateSection={() => {}} />);
    expect(html).toContain('data-testid="hero-layout-editor"');
    expect(html).toContain("Vertical alignment");
    expect(html).toMatch(/aria-checked="true"[^>]*data-hero-align="top"/);
    expect(html).toContain('data-hero-pad="heroPadTop"');
    expect(html).toContain('value="40"');
    expect(html).toContain('data-hero-pad="heroPadBottomMobile"');
    expect(html).toContain('placeholder="72"');
    expect(html).toContain('placeholder="Auto"');
    expect(html).toContain("Reset");
    const banner = { ...section, config: { block: "banner" } } as unknown as PageSectionBlock;
    expect(renderToStaticMarkup(<NeuralBlockInspector section={banner} index={0} onUpdateSection={() => {}} />)).not.toContain("hero-layout-editor");
  });
});

describe("Phase 26 — no layout jump when the header becomes fixed", () => {
  it("footprint = height + vertical margins, never negative (home overlay header reserves 0)", () => {
    expect(measureHeaderFootprint(64, "10px", "10px")).toBe(84);
    expect(measureHeaderFootprint(64, "0px", "-64px")).toBe(0);
    expect(measureHeaderFootprint(64, "", "auto")).toBe(64);
  });

  it("main keeps the reserved space while the header is fixed (not on the home overlay)", () => {
    const css = read("src/styles/mt-nav-drawers.css");
    expect(css).toContain(
      '.of-floating-header.mt-reference-header[data-scrolled="true"]:not(.of-floating-header-home) ~ #main-content {\n  margin-top: var(--mt-header-reserve, 0px);'
    );
    const navbar = read("src/components/layout/Navbar.tsx");
    expect(navbar).toContain("useHeaderFlowReserve(headerRef, pathname);");
    expect(read("src/components/layout/useHeaderFlowReserve.ts")).toContain('shell.style.setProperty("--mt-header-reserve"');
  });
});

describe("Phase 26 — calm, consistent hovers", () => {
  it("global buttons: colour-only hover (no lift that moves the hit-box)", () => {
    const css = read("src/styles/mt-buttons.css");
    expect(css).toContain("--mt-button-lift: none;");
    expect(css).not.toContain("translate3d(0, -1px, 0)");
  });

  it("both back-to-top pills use the Primary button tokens; no gradient hover, no movement", () => {
    const css = read("src/styles/mt-buttons.css");
    expect(css).toContain(".mt-back-to-top.mt-back-to-top:is(:hover, :focus-visible),\n.nx-top.nx-top:is(:hover, :focus-visible) {");
    expect(css).toContain("background-color: var(--mt-button-primary-hover-bg, #1E1E1E);");
    const footer = read("src/styles/mt-footer.css");
    expect(footer).not.toContain("background: var(--mt-gradient-brand) !important;");
    expect(footer).toContain(".mt-back-to-top { z-index: 45 !important; }");
    const bar = read("src/components/animations/ScrollProgressBar.tsx");
    expect(bar).not.toContain("hover:-translate-y-0.5");
    expect(bar).not.toContain("group-hover:-translate-y-0.5");
    expect(bar).not.toContain("transition-all");
  });

  it("footer Subscribe stays a global primary button", () => {
    expect(read("src/components/layout/FooterSubscribeForm.tsx")).toContain('className="mt-footer-subscribe-btn mt-button mt-button-primary"');
  });
});
