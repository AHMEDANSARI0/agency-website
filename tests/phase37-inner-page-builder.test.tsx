import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Data } from "@puckeditor/core";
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
import type { BuilderFieldSpec } from "@/features/admin/builder/builder-sections";
import { sectionLabels } from "@/features/admin/builder/builder-sections";
import { createBuilderConfig } from "@/features/admin/builder/builder-config";
import { pageDesignHref, usesPageBuilder } from "@/features/admin/builder/builder-routes";
import { sectionsFingerprint, validateBuilderSections } from "@/features/admin/builder/puck-data";
import {
  INNER_BANNER_KEYS,
  INNER_CONTENT_TYPE,
  INNER_HEADER_KEYS,
  innerPuckDataToSections,
  innerSectionsToPuckData,
  normalizeInnerContent,
  type InnerBuilderDefaults,
} from "@/features/admin/builder/inner-puck-data";
import {
  INNER_BANNER_FIELDS,
  innerContentDefaults,
  innerContentFields,
  innerContentKeys,
  innerHeaderFields,
} from "@/features/inner-pages/inner-page-fields";
import {
  BANNER_OFF_BY_DEFAULT,
  INNER_BUILDER_SLUGS,
  type InnerBuilderSlug,
} from "@/features/inner-pages/inner-page-slugs";
import { INNER_PAGE_RENDERERS } from "@/features/inner-pages/registry";
import { BuilderContextProvider } from "@/features/admin/builder/builder-context";
import { InnerBuilderCanvas } from "@/features/admin/builder/InnerBuilderCanvas";
import { BLOCK_PUCK_TYPES } from "@/features/content-blocks/content-blocks";

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");
const seed = () => createInitialSeedSnapshot();
const settings = () => seed().siteSettings;

afterEach(() => {
  vi.restoreAllMocks();
});

function defaultsFor(slug: InnerBuilderSlug): InnerBuilderDefaults {
  const s = settings();
  const parts = INNER_PAGE_RENDERERS[slug]({ settings: s, pageDoc: null, data: {} });
  return {
    slug,
    headerTitle: String(parts.header.title),
    headerDescription: String(parts.header.description ?? ""),
    headerVariant: parts.header.variant === "editorial" ? "editorial" : "image",
    bannerTitle: String(parts.banner.title),
    bannerDescription: String(parts.banner.description),
    bannerVisible: !BANNER_OFF_BY_DEFAULT.includes(slug),
    content: innerContentDefaults(slug, s),
  };
}

/** A non-default sample value of the right shape for each field. */
function sampleFor(spec: BuilderFieldSpec): unknown {
  switch (spec.kind) {
    case "text":
    case "textarea":
      return `v-${spec.key}`.slice(0, 20);
    case "link":
      return "/contact";
    case "image":
      return "/images/sample.jpg";
    case "number":
      return 5;
    case "toggle":
      return !(spec.defaultValue ?? true);
    case "select":
      return spec.options[0].value;
    case "cards":
      return [{ id: "c1", tag: "T1", title: "Card one", description: "Text", ...(spec.bullets ? { bullets: ["A", "B"] } : {}) }];
    case "socialLinks":
      return [{ id: "s1", platform: "linkedin", url: "https://www.linkedin.com/company/montolab" }];
    default:
      return undefined;
  }
}

const valuesOf = (fields: BuilderFieldSpec[]) =>
  Object.fromEntries(fields.filter((f) => f.kind !== "note").map((f) => [f.key, sampleFor(f)]));

describe("Phase 37 — inner page builder fields", () => {
  it("every page has fields, unique keys and no clash between header, content and banner", () => {
    const header = innerHeaderFields("editorial").filter((f) => f.kind !== "note").map((f) => f.key);
    for (const slug of INNER_BUILDER_SLUGS) {
      const content = innerContentKeys(slug);
      expect(new Set(content).size, slug).toBe(content.length);
      expect(content.filter((k) => header.includes(k)), slug).toEqual([]);
      for (const f of innerContentFields(slug)) expect(f.label.length, `${slug}.${f.key}`).toBeGreaterThan(0);
    }
    expect(INNER_BANNER_KEYS).toEqual(["badgeLabel", "ctaLabel", "ctaHref", "secondaryCtaLabel", "secondaryCtaHref"]);
  });

  it("content defaults come from the built-in page texts", () => {
    const about = innerContentDefaults("about", settings());
    expect(typeof about.sectionHeading).toBe("string");
    expect(Array.isArray(about.innerCards)).toBe(true);
    expect(innerContentDefaults("contact", settings()).socialLinks).toEqual([]);
  });
});

describe("Phase 37 — builder data adapter for inner pages", () => {
  it("a page without saved edits opens with header, content and banner, in that order", () => {
    for (const slug of INNER_BUILDER_SLUGS) {
      const d = defaultsFor(slug);
      const data = innerSectionsToPuckData([], d);
      expect(data.content.map((c) => c.type), slug).toEqual(["hero", INNER_CONTENT_TYPE, "cta_banner"]);
      expect(data.content[0].props.title).toBe(d.headerTitle);
      expect(data.content[2].props.visible).toBe(d.bannerVisible);
    }
  });

  it("saving without changes stores no copy of the built-in texts", () => {
    for (const slug of INNER_BUILDER_SLUGS) {
      const d = defaultsFor(slug);
      const out = innerPuckDataToSections(innerSectionsToPuckData([], d), [], d, d.headerDescription);
      expect(out, slug).toHaveLength(1);
      expect(out[0].type).toBe("hero");
      expect(out[0].config, slug).toEqual({});
      expect(out[0].subtitle).toBeUndefined();
      expect(validateBuilderSections(out)).toBeNull();
    }
  });

  it("opening and saving the seeded pages changes nothing", () => {
    const pages = seed().pages;
    for (const slug of INNER_BUILDER_SLUGS) {
      const doc = pages.find((p) => p.slug === slug);
      const stored = doc?.draftSections?.length ? doc.draftSections : doc?.sections ?? [];
      if (!stored.length) continue;
      const d = defaultsFor(slug);
      const first = innerPuckDataToSections(innerSectionsToPuckData(stored, d), stored, d, d.headerDescription);
      const second = innerPuckDataToSections(innerSectionsToPuckData(first, d), first, d, d.headerDescription);
      expect(sectionsFingerprint(second), slug).toBe(sectionsFingerprint(first));
    }
  });

  it("text blocks keep their order, the fixed items stay in place", () => {
    const d = defaultsFor("about");
    const data = innerSectionsToPuckData([], d);
    const text = (id: string) => ({ type: "rich_text", props: { id, title: id, subtitle: "", visible: true, markdown: "Hi" } });
    const dragged: Data["content"] = [text("t1"), data.content[2], data.content[0], text("t2"), data.content[1]];
    const fixed = normalizeInnerContent(dragged)!;
    expect(fixed.map((c) => (c.type === "rich_text" ? c.props.id : c.type))).toEqual([
      "hero",
      INNER_CONTENT_TYPE,
      "t1",
      "t2",
      "cta_banner",
    ]);
    expect(normalizeInnerContent(fixed)).toBeNull();
    const out = innerPuckDataToSections({ content: fixed }, [], d, d.headerDescription);
    // Untouched header + banner are not stored; the text blocks are.
    expect(out.map((s) => s.id)).toEqual(["t1", "t2"]);
  });

  it("an edited value is stored, the default value is dropped again", () => {
    const d = defaultsFor("about");
    const data = innerSectionsToPuckData([], d);
    data.content[1].props.sectionHeading = "Our own heading";
    const out = innerPuckDataToSections(data, [], d, d.headerDescription);
    expect(out[0].config.sectionHeading).toBe("Our own heading");
    data.content[1].props.sectionHeading = d.content.sectionHeading;
    const back = innerPuckDataToSections(data, out, d, d.headerDescription);
    expect(back[0].config.sectionHeading).toBeUndefined();
  });

  it("keeps hero settings it does not edit and soft-removed blocks", () => {
    const d = defaultsFor("services");
    const stored: PageSectionBlock[] = [
      { id: "h", type: "hero", title: "Services", isVisible: true, order: 1, config: { designNote: { x: 1 } as never } },
      { id: "old", type: "rich_text", title: "Old", isVisible: false, order: 2, config: { removed: true, markdown: "x" } },
    ];
    const out = innerPuckDataToSections(innerSectionsToPuckData(stored, d), stored, d, d.headerDescription);
    expect(out.find((s) => s.id === "h")?.config.designNote).toEqual({ x: 1 });
    expect(out.find((s) => s.id === "old")?.config.removed).toBe(true);
  });
});

describe("Phase 37 — every inner page setting is kept by the pages API", () => {
  for (const slug of INNER_BUILDER_SLUGS) {
    it(`${slug}: saves every header, content and banner field`, async () => {
      vi.mocked(requireAdminApiAuth).mockResolvedValue({
        ok: true,
        user: { id: "usr_1", email: "o@montolab.com", name: "Owner", role: "SUPER_ADMIN" } as never,
        settings: settings(),
      });
      let saved: PageDocument | null = null;
      vi.spyOn(db, "getPageBySlug").mockResolvedValue(null);
      vi.spyOn(db, "listPages").mockResolvedValue([]);
      vi.spyOn(db, "savePage").mockImplementation(async (doc) => {
        saved = structuredClone(doc);
        return doc;
      });
      vi.spyOn(db, "recordAuditLog").mockResolvedValue(undefined as never);

      const d = defaultsFor(slug);
      const headerValues = valuesOf(innerHeaderFields(d.headerVariant));
      const contentValues = valuesOf(innerContentFields(slug));
      const bannerValues = valuesOf(INNER_BANNER_FIELDS);
      const data: Pick<Data, "content"> = {
        content: [
          { type: "hero", props: { id: "h", title: "Header", subtitle: "Sub", visible: true, ...headerValues } },
          { type: INNER_CONTENT_TYPE, props: { id: INNER_CONTENT_TYPE, ...contentValues } },
          { type: "rich_text", props: { id: "t1", title: "Text", subtitle: "", visible: true, markdown: "Hello" } },
          { type: "cta_banner", props: { id: "c", title: "Banner", subtitle: "Go", visible: true, ...bannerValues } },
        ],
      };
      const sections = innerPuckDataToSections(data, [], d, d.headerDescription);
      const res = await PUT(
        new Request("http://localhost/api/admin/pages", {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ slug, title: "P", sections, publish: false }),
        })
      );
      expect(res.status).toBe(200);
      const persisted = (saved as PageDocument | null)!.draftSections;
      expect(persisted.map((s) => s.type)).toEqual(["hero", "rich_text", "cta_banner"]);
      const dropped: string[] = [];
      const check = (cfg: Record<string, unknown>, values: Record<string, unknown>, where: string) => {
        for (const [key, sent] of Object.entries(values)) {
          const got = cfg[key];
          // Phase 48: a value equal to the page default is not stored (the page shows it anyway).
          if (where === "content" && got === undefined && sent === d.content[key]) continue;
          const same = Array.isArray(sent)
            ? Array.isArray(got) && got.length === sent.length && JSON.stringify(got).includes(JSON.stringify((sent[0] as { id: string }).id))
            : got === sent;
          if (!same) dropped.push(`${where}.${key} (sent ${JSON.stringify(sent)}, saved ${JSON.stringify(got)})`);
        }
      };
      check(persisted[0].config, headerValues, "header");
      check(persisted[0].config, contentValues, "content");
      check(persisted[2].config, bannerValues, "banner");
      expect(dropped).toEqual([]);
    });
  }
});

describe("Phase 37 — builder config and canvas", () => {
  it("header, content and banner are fixed; only text blocks (and Phase 41 content blocks) can be added", () => {
    const config = createBuilderConfig("inner", { slug: "about", headerVariant: "editorial" });
    for (const type of ["hero", INNER_CONTENT_TYPE, "cta_banner"]) {
      expect(config.components[type].permissions).toEqual({ drag: false, duplicate: false, delete: false, insert: false });
    }
    expect(config.components.rich_text.permissions).toBeUndefined();
    expect(config.categories?.blocks?.components).toEqual(["rich_text", ...BLOCK_PUCK_TYPES]);
    expect(config.categories?.other?.visible).toBe(false);
    expect(sectionLabels("inner")[INNER_CONTENT_TYPE]).toBe("Page content");
    expect(Object.keys(config.components[INNER_CONTENT_TYPE].fields ?? {})).toEqual(
      innerContentFields("about").map((f) => f.key)
    );
    expect(INNER_HEADER_KEYS).toContain("bannerVariant");
  });

  it("canvas renders the page's own header, content and banner from the edits", () => {
    const s = settings();
    const d = defaultsFor("about");
    const parts = INNER_PAGE_RENDERERS.about({ settings: s, pageDoc: null, data: {} });
    const value = {
      preview: { kind: "inner" as const, slug: "about", pageTitle: "About", settings: s, collections: {} as never, innerDefaults: d },
      live: { visibleSections: [], allDefinedTypes: new Set<never>(), innerParts: parts },
    };
    const render = (type: string, props: Record<string, unknown>) =>
      renderToStaticMarkup(
        <BuilderContextProvider value={value}>
          <InnerBuilderCanvas type={type} label={type} props={props} />
        </BuilderContextProvider>
      );
    expect(render("hero", { id: "h", title: "Hello there", subtitle: "", visible: true })).toContain("Hello there");
    expect(render("cta_banner", { id: "c", title: "Last call", subtitle: "", visible: false })).toContain("Hidden on live site");
    expect(render("rich_text", { id: "t", title: "My block", subtitle: "", visible: true, markdown: "- one" })).toContain("<li>one</li>");
  });
});

describe("Phase 37 — routes and theme editor", () => {
  it("inner pages open in the page builder; the new home design stays in the theme editor", () => {
    for (const slug of INNER_BUILDER_SLUGS) {
      expect(usesPageBuilder(slug)).toBe(true);
      expect(pageDesignHref(slug)).toBe(`/admin/builder?page=${slug}`);
    }
    expect(usesPageBuilder("home-neural")).toBe(false);
  });

  it("public routes render through the shared inner page view", () => {
    for (const slug of INNER_BUILDER_SLUGS) {
      const src = read(`src/app/(website)/${slug}/page.tsx`);
      expect(src, slug).toContain("InnerPageView");
      const fn = /render=\{(render\w+Page)\}/.exec(src)?.[1];
      expect(fn, slug).toBeTruthy();
      // The builder canvas uses exactly the same renderer.
      expect(INNER_PAGE_RENDERERS[slug].name, slug).toBe(fn);
    }
  });

  it("theme editor no longer edits sections of builder pages (old editor kept as fallback)", () => {
    const client = read("src/features/admin/theme-editor/ThemeEditorClient.tsx");
    expect(client).toContain("sectionsInBuilder");
    expect(client).toContain("sectionEditing: !sectionsInBuilder");
    expect(read("src/features/admin/theme-editor/ThemeLayerTree.tsx")).toContain("Edit sections in the page builder");
    expect(read("src/components/visual-editor/VisualEditorCanvasBridge.tsx")).toContain("sectionEditingRef");
    expect(read("src/features/admin/theme-editor/ThemeInspector.tsx")).toContain("Page sections live in the page builder");
    expect(fs.existsSync(path.join(process.cwd(), "src/features/admin/page-builder/SectionInlineEditor.tsx"))).toBe(true);
  });

  it("builder route opens inner pages with their data and still sends the new home design away", () => {
    const src = read("src/app/admin/builder/page.tsx");
    expect(src).toContain("loadInnerPageData");
    expect(src).toContain("isInnerBuilderSlug(requested)");
    expect(read("src/features/inner-pages/load-inner-page-data.ts")).toContain('contentMarkdown: ""');
  });
});
