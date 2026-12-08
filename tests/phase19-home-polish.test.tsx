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
  it("splits headings into words so lines can rise one by one, bottom to top", () => {
    const html = renderToStaticMarkup(<NeuralHome sections={buildNeuralHomeSections()} data={DATA} />);
    expect(html).toContain('class="nx-w"');
    expect(html).toContain('class="nx-w nx-gradient-text"');
    // Words keep their spaces, so the heading still reads naturally without JS.
    expect(html).toMatch(/<span class="nx-w">Expert<\/span> <span class="nx-w">AI<\/span>/);
    const css = read("src/styles/home-neural.css");
    expect(css).toContain("--nx-l");
    expect(css).toMatch(/\[data-nx-reveal\]:not\(\[data-nx-in="true"\]\) \.nx-w/);
    expect(read("src/components/sections/neural/NeuralClientParts.tsx")).toContain("function measureWords");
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
