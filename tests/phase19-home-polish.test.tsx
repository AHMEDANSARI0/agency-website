import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NeuralHome } from "@/components/sections/neural/NeuralHome";
import type { NeuralHomeData } from "@/components/sections/neural/NeuralSectionsB";
import { buildNeuralHomeSections } from "@/features/home-neural/neural-defaults";

delete process.env.DATABASE_URL;

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const DATA: NeuralHomeData = { contactEmail: "hello@montolab.com", supportHours: "", caseStudies: [], testimonials: [] };

describe("Phase 19 — neural home polish", () => {
  it("animates headings letter by letter with the site-wide wave (Phase 20 replaces the word split)", () => {
    const html = renderToStaticMarkup(<NeuralHome sections={buildNeuralHomeSections()} data={DATA} />);
    expect(html).toContain('class="mt-wave-char"');
    expect(html).toContain('class="mt-wave-word nx-gradient-text"');
    expect(html).not.toContain('class="nx-w"');
    // Screen readers / no-JS get the plain sentence once.
    expect(html).toContain('<span class="sr-only">Expert AI consulting');
    const css = read("src/styles/home-neural.css");
    expect(css).toMatch(/\[data-nx-reveal\]:not\(\[data-nx-in="true"\]\) \.mt-wave-char/);
    expect(css).toContain("var(--mt-wave-step, 10ms)");
    expect(read("src/components/sections/neural/NeuralClientParts.tsx")).not.toContain("function measureWords");
  });

  it("always shows two case cards, topping up live case studies with editable ones", () => {
    const html = renderToStaticMarkup(
      <NeuralHome
        sections={buildNeuralHomeSections()}
        data={{
          ...DATA,
          caseStudies: [{ id: "c1", title: "Lead routing for a clinic", href: "/case-studies/clinic", tags: ["Client project"], date: "", imageUrl: "" }],
        }}
      />
    );
    expect(html.match(/<article class="nx-case"/g)?.length).toBe(2);
    expect(html).toContain('href="/case-studies/clinic"');
  });

  it("shows a single back-to-top button on the neural home", () => {
    expect(read("src/styles/home-neural.css")).toContain("html:has(.nx-home) .mt-back-to-top { display: none !important; }");
  });

  it("keeps scroll work off the main thread: rAF-throttled handlers, no per-frame React renders", () => {
    const parts = read("src/components/sections/neural/NeuralClientParts.tsx");
    expect(parts).toContain("out.textContent = text");
    expect(parts).not.toMatch(/useState\(value\)/);
    expect(parts).toContain("requestAnimationFrame(update)");
    expect(parts).not.toContain("getBoundingClientRect");
    expect(read("src/components/animations/MotionRuntime.tsx")).toContain("Coalesce DOM mutation bursts");
  });
});
