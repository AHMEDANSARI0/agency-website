import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PageDocument, PageSectionBlock } from "@/types/content";

vi.mock("@/lib/cache/public-cache", () => ({
  revalidateAllPublicContent: vi.fn(),
  revalidateCustomPagePaths: vi.fn(),
}));
vi.mock("@/lib/auth/server", () => ({ requireAdminApiAuth: vi.fn() }));
vi.mock("@/lib/security/rate-limit", () => ({ extractClientIp: () => "127.0.0.1" }));

import { requireAdminApiAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";
import { PUT } from "@/app/api/admin/pages/route";
import { CLEAN_HOME_9_SECTIONS } from "@/features/admin/page-builder/section-catalog";
import {
  MAX_BUILDER_SECTIONS,
  builderPropsToConfig,
  builderPropsToSection,
  initialBuilderSections,
  puckDataToSections,
  sectionsFingerprint,
  sectionsToPuckData,
  validateBuilderSections,
} from "@/features/admin/builder/puck-data";
import {
  HOME_BUILDER_SECTIONS,
  HOME_CORE_TYPES,
  builderSectionsFor,
  sectionLabels,
  type BuilderFieldSpec,
} from "@/features/admin/builder/builder-sections";
import { createBuilderConfig, BUILDER_CANVAS_CSS } from "@/features/admin/builder/builder-config";
import { pageDesignHref, usesPageBuilder } from "@/features/admin/builder/builder-routes";
import { CUSTOM_PAGE_SECTION_TYPES } from "@/features/pages/custom-pages";
import { BuilderContextProvider } from "@/features/admin/builder/builder-context";
import { BuilderSectionCanvas } from "@/features/admin/builder/BuilderSectionCanvas";
import { BLOCK_PUCK_TYPES } from "@/features/content-blocks/content-blocks";

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");
const seed = () => createInitialSeedSnapshot();

afterEach(() => {
  vi.restoreAllMocks();
});

const sec = (
  id: string,
  type: PageSectionBlock["type"],
  order: number,
  extra: Partial<PageSectionBlock> = {}
): PageSectionBlock => ({ id, type, title: `T ${id}`, isVisible: true, order, config: {}, ...extra });

describe("Phase 36 — Puck data adapter", () => {
  it("round-trips sections (order, visibility, subtitle and config) through Puck data", () => {
    const stored: PageSectionBlock[] = [
      sec("b", "flagship_systems", 2, { subtitle: "Sub", config: { ctaLabel: "Go", ctaHref: "/services" } }),
      sec("a", "hero", 1, { config: { secondaryCtaLabel: "Watch" } }),
      sec("c", "cta_banner", 3, { isVisible: false, config: { showStandaloneCta: true } }),
    ];
    const data = sectionsToPuckData(stored);
    expect(data.content.map((c) => c.type)).toEqual(["hero", "flagship_systems", "cta_banner"]);
    expect(data.content[1].props).toMatchObject({ id: "b", title: "T b", subtitle: "Sub", visible: true, ctaLabel: "Go" });
    expect(data.content[2].props.visible).toBe(false);

    const back = puckDataToSections(data, stored);
    expect(back.map((s) => [s.id, s.order, s.isVisible])).toEqual([
      ["a", 1, true],
      ["b", 2, true],
      ["c", 3, false],
    ]);
    expect(back[1]).toMatchObject({ subtitle: "Sub", config: { ctaLabel: "Go", ctaHref: "/services" } });
    expect(back[2].config).toEqual({ showStandaloneCta: true });
  });

  it("uses the Puck array order as the page order (drag-and-drop reorder)", () => {
    const data = sectionsToPuckData([sec("a", "hero", 1), sec("b", "faq_section", 2), sec("c", "cta_banner", 3)]);
    const reordered = { ...data, content: [data.content[2], data.content[0], data.content[1]] };
    expect(puckDataToSections(reordered).map((s) => `${s.id}:${s.order}`)).toEqual(["c:1", "a:2", "b:3"]);
  });

  it("keeps soft-removed sections (never loses saved data) and hides them from the builder", () => {
    const stored = [sec("a", "hero", 1), sec("gone", "rich_text", 2, { config: { removed: true, markdown: "x" } })];
    const data = sectionsToPuckData(stored);
    expect(data.content.map((c) => c.props.id)).toEqual(["a"]);
    const back = puckDataToSections(data, stored);
    expect(back.map((s) => s.id)).toEqual(["a", "gone"]);
    expect(back[1].config).toMatchObject({ removed: true, markdown: "x" });
  });

  it("strips Puck internals / editor helpers and falls back to a default title", () => {
    expect(
      builderPropsToConfig({ id: "x", title: "t", subtitle: "", visible: true, puck: {}, editMode: true, _note_hero: 1, ctaLabel: "A", gone: undefined })
    ).toEqual({ ctaLabel: "A" });
    const back = puckDataToSections({ content: [{ type: "faq_section", props: { id: "f", title: "  " } }] });
    expect(back[0].title.length).toBeGreaterThan(0);
    expect(back[0].subtitle).toBeUndefined();
  });

  it("regenerates missing or duplicate ids (duplicated sections stay separate)", () => {
    const back = puckDataToSections({
      content: [
        { type: "hero", props: { id: "same", title: "A" } },
        { type: "hero", props: { id: "same", title: "B" } },
        { type: "rich_text", props: { id: "", title: "C" } },
      ],
    });
    const ids = back.map((s) => s.id);
    expect(new Set(ids).size).toBe(3);
    expect(ids[0]).toBe("same");
    ids.forEach((id) => expect(id.length).toBeLessThanOrEqual(80));
  });

  it("starts an empty home from the standard 9 sections and upgrades the legacy 6-section seed", () => {
    expect(initialBuilderSections("home", []).map((s) => s.type)).toEqual(CLEAN_HOME_9_SECTIONS.map((s) => s.type));
    const legacy = ["hero", "flagship_systems", "interactive_demos_preview", "case_studies_highlight", "how_it_works", "cta_banner"].map(
      (t, i) => sec(`l${i}`, t as PageSectionBlock["type"], i + 1, { isVisible: t !== "how_it_works" })
    );
    const upgraded = initialBuilderSections("home", legacy);
    expect(upgraded).toHaveLength(9);
    expect(upgraded.map((s) => s.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    // Hidden sections are kept (the owner can switch them back on).
    expect(upgraded.find((s) => s.type === "how_it_works")?.isVisible).toBe(false);
    expect(upgraded.find((s) => s.type === "hero")?.id).toBe("l0");
    // A custom page keeps exactly what it has.
    expect(initialBuilderSections("custom", [sec("z", "rich_text", 2), sec("y", "hero", 1)]).map((s) => s.id)).toEqual(["y", "z"]);
  });

  it("shows the headline visitors really see instead of an old hidden seed title", () => {
    const opened = initialBuilderSections("home", [
      sec("h", "hero", 1, { title: "Automate the work. Accelerate the business." }),
      sec("s", "flagship_systems", 2, { title: "My own services heading" }),
    ]);
    expect(opened[0].title).toContain("Deterministic AI Workflows");
    expect(opened[0].title).toContain("\n");
    expect(opened[1].title).toBe("My own services heading");
    const hero = createBuilderConfig("home").components.hero.fields?.title as { type: string };
    expect(hero.type).toBe("textarea");
  });

  it("carries the classic editor's bento image key over to the key the site reads", () => {
    const data = sectionsToPuckData([sec("t", "trust_strip", 1, { config: { bentoArchitectImageUrl: "/images/a.jpg" } })]);
    expect(data.content[0].props.bentoLeftImageUrl).toBe("/images/a.jpg");
    const kept = sectionsToPuckData([
      sec("t", "trust_strip", 1, { config: { bentoArchitectImageUrl: "/old.jpg", bentoLeftImageUrl: "/new.jpg" } }),
    ]);
    expect(kept.content[0].props.bentoLeftImageUrl).toBe("/new.jpg");
  });

  it("validates before saving and fingerprints changes", () => {
    expect(validateBuilderSections([])).toMatch(/at least one/i);
    expect(validateBuilderSections([sec("gone", "hero", 1, { config: { removed: true } })])).toMatch(/at least one/i);
    const many = Array.from({ length: MAX_BUILDER_SECTIONS + 1 }, (_, i) => sec(`s${i}`, "rich_text", i + 1));
    expect(validateBuilderSections(many)).toMatch(/at most 30/);
    expect(validateBuilderSections([sec("a", "hero", 1)])).toBeNull();
    const a = [sec("a", "hero", 1)];
    expect(sectionsFingerprint(a)).toBe(sectionsFingerprint(structuredClone(a)));
    expect(sectionsFingerprint(a)).not.toBe(sectionsFingerprint([{ ...a[0], title: "changed" }]));
  });

  it("builds a canvas section from component props", () => {
    expect(builderPropsToSection("hero", { id: "h", title: "Hi", subtitle: "", visible: false, ctaLabel: "Go" }, 3)).toEqual({
      id: "h",
      type: "hero",
      title: "Hi",
      isVisible: false,
      order: 3,
      config: { ctaLabel: "Go" },
    });
  });
});

/** A sample value of the right shape for each builder field kind. */
function sampleFor(spec: BuilderFieldSpec): unknown {
  switch (spec.kind) {
    case "text":
    case "textarea":
      return spec.key === "markdown" ? "## Hello\n\nBody" : `v-${spec.key}`.slice(0, 20);
    case "link":
      return "/contact";
    case "image":
      return "/images/sample.jpg";
    case "number":
      return 7;
    case "toggle":
      return !spec.defaultValue;
    case "select":
      return spec.options[spec.options.length - 1].value;
    case "partners":
      return [{ id: "p1", name: "Acme", subtext: "CRM", badge: "AC", logoUrl: "/images/acme.svg" }];
    case "capabilities":
      return [{ id: "c1", tag: "01", title: "Leads", description: "Fast replies" }];
    case "projectCards":
      return [
        { id: "pc1", title: "Card", summary: "Summary", imageUrl: "/images/c.jpg", imageAlt: "c", href: "/work", linkLabel: "View", isVisible: true },
      ];
    case "note":
      return undefined;
  }
}

describe("Phase 36 — every builder setting is kept by the pages API", () => {
  function authAs(role: "SUPER_ADMIN" | "EDITOR" = "SUPER_ADMIN") {
    vi.mocked(requireAdminApiAuth).mockResolvedValue({
      ok: true,
      user: { id: "usr_1", email: "o@montolab.com", name: "Owner", role } as never,
      settings: seed().siteSettings,
    });
  }

  for (const kind of ["home", "custom"] as const) {
    it(`${kind}: saves every field of every section without dropping it`, async () => {
      authAs();
      let saved: PageDocument | null = null;
      vi.spyOn(db, "getPageBySlug").mockResolvedValue(null);
      vi.spyOn(db, "listPages").mockResolvedValue([]);
      vi.spyOn(db, "savePage").mockImplementation(async (doc) => {
        saved = structuredClone(doc);
        return doc;
      });
      vi.spyOn(db, "recordAuditLog").mockResolvedValue(undefined as never);

      const specs = builderSectionsFor(kind);
      const sections = puckDataToSections({
        content: specs.map((spec, i) => ({
          type: spec.type,
          props: {
            id: `sec_${spec.type}_${i}`,
            title: `Title ${i}`,
            subtitle: `Sub ${i}`,
            visible: true,
            ...Object.fromEntries(spec.fields.map((f) => [f.key, sampleFor(f)])),
          },
        })),
      });
      const res = await PUT(
        new Request("http://localhost/api/admin/pages", {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ slug: kind === "home" ? "home" : "projects", title: "P", sections, publish: false }),
        })
      );
      expect(res.status).toBe(200);
      const doc = saved as PageDocument | null;
      expect(doc).not.toBeNull();
      const persisted = doc!.draftSections;
      expect(persisted).toHaveLength(specs.length);
      const dropped: string[] = [];
      specs.forEach((spec, i) => {
        const cfg = persisted[i].config as Record<string, unknown>;
        expect(persisted[i].type).toBe(spec.type);
        expect(persisted[i].subtitle).toBe(`Sub ${i}`);
        for (const field of spec.fields) {
          if (field.kind === "note") continue;
          const expected = sampleFor(field);
          const got = cfg[field.key];
          const same =
            field.kind === "partners" || field.kind === "capabilities" || field.kind === "projectCards"
              ? Array.isArray(got) && got.length === 1 && JSON.stringify(got).includes(field.kind === "projectCards" ? "Card" : field.kind === "partners" ? "Acme" : "Leads")
              : field.key === "markdown"
                ? typeof got === "string" && got.includes("Hello")
                : got === expected;
          if (!same) dropped.push(`${spec.type}.${field.key} (sent ${JSON.stringify(expected)}, saved ${JSON.stringify(got)})`);
        }
      });
      expect(dropped).toEqual([]);
    });
  }
});

describe("Phase 36 — builder section catalogue", () => {
  it("covers all home section types and only the types a created page can render", () => {
    const homeTypes = HOME_BUILDER_SECTIONS.map((s) => s.type);
    expect(new Set(homeTypes).size).toBe(homeTypes.length);
    CLEAN_HOME_9_SECTIONS.forEach((s) => expect(homeTypes).toContain(s.type));
    HOME_CORE_TYPES.forEach((t) => expect(homeTypes).toContain(t));
    const customTypes = builderSectionsFor("custom").map((s) => s.type);
    expect([...customTypes].sort()).toEqual([...CUSTOM_PAGE_SECTION_TYPES].sort());
  });

  it("gives every section a plain-language label and unique field keys", () => {
    for (const kind of ["home", "custom"] as const) {
      const labels = sectionLabels(kind);
      for (const spec of builderSectionsFor(kind)) {
        expect(labels[spec.type]).toBe(spec.label);
        expect(spec.label).not.toMatch(/_/);
        const keys = spec.fields.map((f) => f.key);
        expect(new Set(keys).size).toBe(keys.length);
        keys.forEach((k) => expect(["id", "title", "subtitle", "visible"]).not.toContain(k));
      }
    }
  });

  it("creates a Puck config with one component per section, the shared fields and grouped categories", () => {
    for (const kind of ["home", "custom"] as const) {
      const config = createBuilderConfig(kind);
      const specs = builderSectionsFor(kind);
      // Phase 41: plus one component per content-block design.
      expect(Object.keys(config.components).sort()).toEqual([...specs.map((s) => s.type), ...BLOCK_PUCK_TYPES].sort());
      for (const spec of specs) {
        const comp = config.components[spec.type];
        expect(comp.label).toBe(spec.label);
        const fieldKeys = Object.keys(comp.fields ?? {});
        expect(fieldKeys).toEqual(expect.arrayContaining(["visible", "title", "subtitle"]));
        spec.fields.forEach((f) => expect(fieldKeys).toContain(f.key));
        expect(typeof comp.defaultProps?.title).toBe("string");
        expect(comp.defaultProps?.visible).toBe(true);
      }
      const grouped = Object.values(config.categories ?? {}).flatMap((c) => c.components ?? []);
      expect([...grouped].sort()).toEqual([...specs.map((s) => s.type), ...BLOCK_PUCK_TYPES].sort());
    }
    expect(createBuilderConfig("home").components.cta_banner.defaultProps).toMatchObject({ showStandaloneCta: true });
  });

  it("canvas CSS reveals scroll-animated content inside the builder", () => {
    expect(BUILDER_CANVAS_CSS).toContain("[data-reveal]");
    expect(BUILDER_CANVAS_CSS).toContain("opacity:1!important");
  });
});

describe("Phase 36 — builder canvas renders the live-site markup", () => {
  const settings = seed().siteSettings;
  const collections = {
    pillars: [],
    services: [],
    caseStudies: [],
    blogPosts: [],
    faqs: [],
    testimonials: [],
    team: [],
  };

  function renderCanvas(kind: "home" | "custom", type: PageSectionBlock["type"], props: Record<string, unknown>) {
    const sections = [builderPropsToSection(type, props)];
    return renderToStaticMarkup(
      <BuilderContextProvider
        value={{
          preview: { kind, slug: kind === "home" ? "home" : "projects", pageTitle: "Projects", settings, collections },
          live: { visibleSections: sections.filter((s) => s.isVisible), allDefinedTypes: new Set(sections.map((s) => s.type)) },
        }}
      >
        <BuilderSectionCanvas type={type} label="Section" props={props} />
      </BuilderContextProvider>
    );
  }

  it("home hero renders the real hero with the edited headline", () => {
    const html = renderCanvas("home", "hero", { id: "h1", title: "Builder Headline 36", subtitle: "", visible: true });
    expect(html).toContain('data-ve-section-id="h1"');
    expect(html).toContain("Builder Headline 36");
  });

  it("hidden sections stay visible in the builder with a badge", () => {
    const html = renderCanvas("custom", "rich_text", { id: "r1", title: "Notes", subtitle: "", visible: false, markdown: "Hello builder" });
    expect(html).toContain("Hidden on live site");
  });

  it("custom page rich text renders the markdown", () => {
    const html = renderCanvas("custom", "rich_text", { id: "r2", title: "Notes", subtitle: "", visible: true, markdown: "Hello builder text" });
    expect(html).toContain("Hello builder text");
  });

  it("sections that need content show a helpful empty state instead of nothing", () => {
    const html = renderCanvas("custom", "faq_section", { id: "f1", title: "FAQ", subtitle: "", visible: true });
    expect(html).toContain("No published FAQs yet");
  });
});

describe("Phase 36 — routes and wiring", () => {
  it("opens home + created pages (and since Phase 37 the inner pages) in the page builder", () => {
    expect(usesPageBuilder("home")).toBe(true);
    expect(usesPageBuilder("projects")).toBe(true);
    expect(usesPageBuilder("about")).toBe(true);
    expect(usesPageBuilder("home-neural")).toBe(false);
    expect(pageDesignHref("home")).toBe("/admin/builder?page=home");
    expect(pageDesignHref("my-offer")).toBe("/admin/builder?page=my-offer");
    expect(pageDesignHref("services")).toBe("/admin/builder?page=services");
    expect(pageDesignHref("home-neural")).toBe("/admin/editor?page=home-neural");
  });

  it("admin route is auth-gated, dynamic and redirects built-in pages", () => {
    const src = read("src/app/admin/builder/page.tsx");
    expect(src).toContain('export const dynamic = "force-dynamic"');
    expect(src).toContain("requireAdminPageAuth");
    expect(src).toContain('can("content:edit_any")');
    expect(src).toContain('can("content:publish")');
    expect(src).toMatch(/redirect\(`\/admin\/editor\?page=/);
    // Article bodies never reach the browser.
    expect(src).toContain('contentMarkdown: ""');
  });

  it("builder shell saves through the pages API and confirms the publish is live", () => {
    const src = read("src/features/admin/builder/PageBuilderShell.tsx");
    expect(src).toContain('"/api/admin/pages"');
    expect(src).toContain('method: "PUT"');
    expect(src).toContain("validateBuilderSections");
    expect(src).toContain("useLivePublishCheck");
    expect(src).toContain("beforeunload");
    expect(src).toContain("@puckeditor/core/no-external.css");
    expect(src).not.toContain("@puckeditor/core/puck.css");
    expect(src).toContain("SiteLinksDatalist");
  });

  it("Pages list, theme editor and sidebar link to the builder", () => {
    expect(read("src/features/admin/pages/PagesManagerClient.tsx")).toContain("pageDesignHref(row.slug)");
    expect(read("src/features/admin/theme-editor/ThemeEditorClient.tsx")).toContain("builderHref=");
    expect(read("src/components/admin/AdminShell.tsx")).toContain('href: "/admin/builder"');
  });

  it("Puck is pinned to an exact MIT version", () => {
    const pkg = JSON.parse(read("package.json")) as { dependencies: Record<string, string> };
    expect(pkg.dependencies["@puckeditor/core"]).toBe("0.24.2");
    const lic = JSON.parse(read("node_modules/@puckeditor/core/package.json")) as { license: string };
    expect(lic.license).toBe("MIT");
  });
});
