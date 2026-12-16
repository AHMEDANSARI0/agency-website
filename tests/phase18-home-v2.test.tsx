import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/database";
import { PUT as putPage } from "@/app/api/admin/pages/route";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { NeuralHome } from "@/components/sections/neural/NeuralHome";
import type { NeuralHomeData } from "@/components/sections/neural/NeuralSectionsB";
import {
  NEURAL_BLOCK_KINDS,
  NEURAL_HOME_SLUG,
  NEURAL_KIND_SCHEMAS,
  neuralBlockKind,
} from "@/features/home-neural/neural-blocks";
import { buildNeuralHomeSections, createNeuralBlock } from "@/features/home-neural/neural-defaults";
import { sanitizeNeuralBlockConfig } from "@/features/home-neural/neural-sanitize";
import { BUILT_IN_PAGE_SLUGS, isCustomPageSlug } from "@/features/pages/custom-pages";
import {
  addNeuralBlock,
  editorAddableTypes,
  isHomeDesignSlug,
  NEURAL_ADD_OPTIONS,
} from "@/features/admin/theme-editor/editor-page-rules";
import { NeuralBlockInspector } from "@/features/admin/theme-editor/NeuralBlockInspector";
import { PREVIEWABLE_SITE_ROUTES } from "@/features/admin/page-builder/studio-routes";
import { SECTION_CATALOG } from "@/features/admin/page-builder/section-catalog";

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");

const DATA: NeuralHomeData = {
  contactEmail: "hello@montolab.com",
  supportHours: "Mon–Fri, 9:00–18:00 GMT",
  caseStudies: [],
  testimonials: [],
};

describe("Phase 18 — new home design model", () => {
  it("ships all 13 blocks in the reference order with real content", () => {
    const sections = buildNeuralHomeSections();
    expect(sections.map(neuralBlockKind)).toEqual([...NEURAL_BLOCK_KINDS]);
    expect(new Set(sections.map((s) => s.id)).size).toBe(13);
    for (const s of sections) {
      expect(s.type).toBe("neural_block");
      expect(s.title.length).toBeGreaterThan(0);
      expect(s.title.length).toBeLessThanOrEqual(160);
      expect((s.subtitle ?? "").length).toBeLessThanOrEqual(300);
    }
    const hero = sections[0];
    expect((hero.config?.items as unknown[]).length).toBe(2);
  });

  it("uses only original images that exist in /public", () => {
    const urls = JSON.stringify(buildNeuralHomeSections()).match(/\/images\/home-neural\/[a-z0-9-]+\.jpg/g) ?? [];
    expect(urls.length).toBeGreaterThanOrEqual(8);
    for (const url of new Set(urls)) {
      expect(fs.existsSync(path.join(process.cwd(), "public", url)), url).toBe(true);
    }
  });

  it("keeps the section catalog and public URLs unchanged", () => {
    expect(SECTION_CATALOG).toHaveLength(9); // Phase 45: Classic home flow removed
    expect(BUILT_IN_PAGE_SLUGS).toContain("home");
    expect(BUILT_IN_PAGE_SLUGS).toContain(NEURAL_HOME_SLUG);
    expect(isCustomPageSlug(NEURAL_HOME_SLUG)).toBe(false);
    const route = PREVIEWABLE_SITE_ROUTES.find((r) => r.slug === NEURAL_HOME_SLUG);
    expect(route?.path).toBe("/page-preview/home-neural");
  });

  it("whitelists block config: text bounded, unsafe links and unknown keys dropped", () => {
    const safe = (v: unknown, max = 240) =>
      typeof v === "string" && (v.startsWith("/") || v.startsWith("https://")) && !v.startsWith("//") ? v.slice(0, max) : undefined;
    const out = sanitizeNeuralBlockConfig(
      {
        block: "hero",
        eyebrow: "<b>Montolab</b>",
        ctaLabel: "Discover",
        ctaHref: "javascript:alert(1)",
        evil: "x",
        items: Array.from({ length: 20 }, (_, i) => ({ id: `s${i}`, title: "T", imageUrl: "javascript:x", href: "/services" })),
      },
      safe
    );
    expect(out.block).toBe("hero");
    expect(out.eyebrow).toBe("Montolab");
    expect(out.ctaLabel).toBe("Discover");
    expect(out.ctaHref).toBe("");
    expect(out).not.toHaveProperty("evil");
    const items = out.items as Record<string, string>[];
    expect(items).toHaveLength(12);
    expect(items[0].imageUrl).toBe("");
    expect(items[0].href).toBe("/services");
    expect(sanitizeNeuralBlockConfig({ block: "nope" }, safe).block).toBe("statement");
  });
});

describe("Phase 18 — rendering", () => {
  const html = renderToStaticMarkup(<NeuralHome sections={buildNeuralHomeSections()} data={DATA} />);

  it("renders every block with editor hooks inside the current site layout", () => {
    expect(html).toContain('class="nx-home"');
    for (const kind of NEURAL_BLOCK_KINDS) {
      expect(html, kind).toContain(`data-ve-section-id="nx_${kind}"`);
    }
    expect(html.match(/<h1/g)?.length).toBe(1);
    expect(html).not.toContain("<header");
    expect(html).not.toContain("<footer");
  });

  it("matches the reference details: slider arrows, ribbons, outline counters, pricing tab, form", () => {
    for (const needle of [
      "nx-hero-arrows",
      'aria-label="Next slide"',
      "nx-banner-notch",
      "nx-outline nx-stat-value",
      "nx-gradient-text",
      "nx-ribbon nx-ribbon-red",
      "nx-ribbon nx-ribbon-dark",
      "nx-watermark",
      "nx-gallery-label",
      "nx-feature-icon",
      "nx-plan nx-plan-popular",
      "nx-plan-tab",
      "nx-logos",
      "nx-form-card",
      "Send a message",
      'name="contact_reference"',
      'aria-label="Back to top"',
    ]) {
      expect(html, needle).toContain(needle);
    }
  });

  it("fills contact placeholders and hides hidden blocks from visitors", () => {
    expect(html).toContain("hello@montolab.com");
    expect(html).not.toContain("{{");
    const sections = buildNeuralHomeSections().map((s) => (neuralBlockKind(s) === "pricing" ? { ...s, isVisible: false } : s));
    const live = renderToStaticMarkup(<NeuralHome sections={sections} data={DATA} />);
    expect(live).not.toContain("nx_pricing");
    const preview = renderToStaticMarkup(<NeuralHome sections={sections} data={DATA} showHidden />);
    expect(preview).toContain('data-ve-section-id="nx_pricing"');
  });

  it("prefers published testimonials and case studies over fallback content", () => {
    const withData = renderToStaticMarkup(
      <NeuralHome
        sections={buildNeuralHomeSections()}
        data={{
          ...DATA,
          testimonials: [{ id: "t1", quote: "They automated our intake in two weeks.", author: "Sara, COO" }],
          caseStudies: [{ id: "c1", title: "Lead routing for a clinic", href: "/case-studies/clinic", tags: ["Client project"], date: "2026-05-04T00:00:00.000Z", imageUrl: "" }],
        }}
      />
    );
    expect(withData).toContain("They automated our intake in two weeks.");
    expect(withData).toContain('href="/case-studies/clinic"');
    expect(withData).toContain("May / 26");
    // Phase 39: these blocks only exist when real, published entries exist.
    expect(withData).toContain("nx-testi-card");
    expect(withData).toContain("nx-case-grid");
  });

  it("styles live in one scoped stylesheet with reduced-motion support", () => {
    const css = read("src/styles/home-neural.css");
    expect(css).toContain(".nx-home");
    expect(css).toContain("prefers-reduced-motion");
    expect(read("src/components/sections/neural/NeuralHome.tsx")).toContain('import "@/styles/home-neural.css"');
  });
});

describe("Phase 18 — editor", () => {
  it("the home design gets the full editor with its own block designs (Phase 45: Classic removed)", () => {
    expect(isHomeDesignSlug("home")).toBe(false);
    expect(isHomeDesignSlug(NEURAL_HOME_SLUG)).toBe(true);
    expect(isHomeDesignSlug("about")).toBe(false);
    expect(editorAddableTypes(NEURAL_HOME_SLUG, false, [])).toEqual(["neural_block"]);
    expect(NEURAL_ADD_OPTIONS).toHaveLength(13);
    const base = buildNeuralHomeSections();
    const added = addNeuralBlock("features", base);
    expect(added?.id).toBe("nx_features_1");
    expect(added?.sections).toHaveLength(14);
    expect(addNeuralBlock("unknown", base)).toBeNull();
  });

  it("the inspector shows schema fields, image pickers and item lists", () => {
    const block = createNeuralBlock("pricing", "nx_pricing", 1);
    const out = renderToStaticMarkup(<NeuralBlockInspector section={block} index={0} onUpdateSection={() => undefined} />);
    expect(out).toContain('data-testid="neural-block-inspector"');
    expect(out).toContain(NEURAL_KIND_SCHEMAS.pricing.items!.label);
    expect(out).toContain("Price suffix");
  });

  it("the theme editor and site only know the one home design (Phase 45)", () => {
    const client = read("src/features/admin/theme-editor/ThemeEditorClient.tsx");
    expect(client).not.toContain("HomeDesignSwitcher");
    expect(client).not.toContain("homeFrameOverride");
    expect(read("src/app/(website)/page.tsx")).toContain("NeuralHomePage");
    const preview = read("src/app/(website)/page-preview/[pageSlug]/page.tsx");
    expect(preview).toContain("NeuralLivePreview");
    expect(preview).not.toContain("forceClassicHomeForThisRequest");
  });
});

describe("Phase 18 — pages API", () => {
  let tempDir = "";
  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "montolab-p18-"));
    process.env.MONTOLAB_LOCAL_DB_PATH = path.join(tempDir, "db.json");
    delete process.env.DATABASE_URL;
  });
  afterEach(() => {
    delete process.env.MONTOLAB_LOCAL_DB_PATH;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  async function headers(withOrigin = true): Promise<Record<string, string>> {
    const users = await db.listUsers();
    const admin = users.find((u) => u.role === "SUPER_ADMIN") ?? users[0]!;
    const token = createSessionToken({
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
      sessionVersion: admin.sessionVersion ?? 1,
    });
    return {
      "Content-Type": "application/json",
      ...(withOrigin ? { Origin: "http://localhost:3000" } : {}),
      Host: "localhost:3000",
      Cookie: `${SESSION_COOKIE_NAME}=${token}`,
    };
  }

  it("saves the new design's blocks through the normal pages API", async () => {
    const h = await headers();
    const sections = buildNeuralHomeSections();
    const res = await putPage(
      new Request("http://localhost:3000/api/admin/pages", {
        method: "PUT",
        headers: h,
        body: JSON.stringify({ slug: NEURAL_HOME_SLUG, title: "Home (new design)", sections, publish: false }),
      })
    );
    expect(res.status).toBe(200);
    const saved = await db.getPageBySlug(NEURAL_HOME_SLUG);
    const draft = saved?.draftSections ?? [];
    expect(draft).toHaveLength(13);
    const hero = draft.find((s) => neuralBlockKind(s) === "hero")!;
    expect(hero.config?.ctaHref).toBe("/services");
    expect((hero.config?.items as { imageUrl: string }[])[0].imageUrl).toMatch(/^\/images\/home-neural\//);
    expect(draft.find((s) => neuralBlockKind(s) === "cases")?.title).toContain("\n");
  });
});
