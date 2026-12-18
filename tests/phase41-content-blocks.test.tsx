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
import {
  BLOCK_PUCK_TYPES,
  CONTENT_BLOCKS,
  CONTENT_BLOCK_KINDS,
  CONTENT_BLOCK_TYPE,
  MAX_BLOCK_ITEMS,
  blockContactInfo,
  blockPuckType,
  kindFromPuckType,
  normalizeBlockItems,
  puckTypeForSection,
  resolveContentBlock,
  safeBlockHref,
  safeBlockImage,
  telHref,
  type ContentBlockKind,
} from "@/features/content-blocks/content-blocks";
import { CONTENT_BLOCK_BUILDER_SPECS, contentBlockFields } from "@/features/admin/builder/builder-blocks";
import type { BuilderFieldSpec } from "@/features/admin/builder/builder-sections";
import { createBuilderConfig } from "@/features/admin/builder/builder-config";
import { puckDataToSections, sectionsToPuckData } from "@/features/admin/builder/puck-data";
import {
  INNER_CONTENT_TYPE,
  innerPuckDataToSections,
  innerSectionsToPuckData,
  type InnerBuilderDefaults,
} from "@/features/admin/builder/inner-puck-data";
import { innerContentDefaults } from "@/features/inner-pages/inner-page-fields";
import { BANNER_OFF_BY_DEFAULT } from "@/features/inner-pages/inner-page-slugs";
import { INNER_PAGE_RENDERERS } from "@/features/inner-pages/registry";
import { ContentBlockView, contentBlockOrNull } from "@/components/sections/blocks/ContentBlockView";
import { PageConversionBannerView } from "@/components/sections/PageConversionBannerView";
import { renderCustomPageSection, visibleCustomPageSections } from "@/features/page-sections/custom-page-sections-view";
import { BuilderContextProvider } from "@/features/admin/builder/builder-context";
import { BuilderSectionCanvas } from "@/features/admin/builder/BuilderSectionCanvas";
import { InnerBuilderCanvas } from "@/features/admin/builder/InnerBuilderCanvas";

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");
const seed = () => createInitialSeedSnapshot();
const settings = () => seed().siteSettings;
const EMPTY_COLLECTIONS = { pillars: [], services: [], caseStudies: [], blogPosts: [], faqs: [], testimonials: [], team: [] };

afterEach(() => {
  vi.restoreAllMocks();
});

const block = (
  kind: ContentBlockKind,
  config: Record<string, unknown> = {},
  extra: Partial<PageSectionBlock> = {}
): PageSectionBlock => ({
  id: `cb_${kind}`,
  type: CONTENT_BLOCK_TYPE,
  title: `Heading ${kind}`,
  isVisible: true,
  order: 1,
  config: { block: kind, ...config },
  ...extra,
});
const html = (node: React.ReactNode) => renderToStaticMarkup(<>{node}</>);
const CONTACT = { email: "hello@montolab.com", hours: "Monday–Friday", contactHref: "/contact", primaryLabel: "Book a call", primaryHref: "/contact" };

describe("Phase 41 — block catalogue", () => {
  it("offers the 8 designs, each with a unique builder component and a plain label", () => {
    expect([...CONTENT_BLOCK_KINDS]).toEqual([
      "feature_grid",
      "process_steps",
      "stats_row",
      "image_text",
      "logo_strip",
      "contact_card",
      "timeline",
      "downloads",
    ]);
    expect(CONTENT_BLOCKS.map((b) => b.kind)).toEqual([...CONTENT_BLOCK_KINDS]);
    expect(new Set(BLOCK_PUCK_TYPES).size).toBe(8);
    for (const spec of CONTENT_BLOCK_BUILDER_SPECS) {
      expect(spec.label).not.toMatch(/_/);
      const keys = spec.fields.map((f) => f.key);
      expect(new Set(keys).size).toBe(keys.length);
      keys.forEach((k) => expect(["id", "title", "subtitle", "visible", "block"]).not.toContain(k));
      expect(kindFromPuckType(spec.puckType)).toBe(spec.kind);
    }
    expect(kindFromPuckType("rich_text")).toBeNull();
    expect(kindFromPuckType("block_unknown")).toBeNull();
  });

  it("adds every design to the builder of created pages and built-in pages", () => {
    for (const kind of ["custom"] as const) {
      const config = createBuilderConfig(kind);
      for (const t of BLOCK_PUCK_TYPES) expect(config.components[t]).toBeDefined();
      expect(config.categories?.blocks?.title).toBe("Content blocks");
      expect(config.categories?.blocks?.components).toEqual(BLOCK_PUCK_TYPES);
    }
    const inner = createBuilderConfig("inner", { slug: "about", headerVariant: "editorial" });
    expect(inner.categories?.blocks?.components).toEqual(["rich_text", ...BLOCK_PUCK_TYPES]);
    for (const t of BLOCK_PUCK_TYPES) {
      expect(inner.components[t]).toBeDefined();
      // Content blocks can be moved and removed (unlike the fixed header/banner).
      expect(inner.components[t].permissions).toBeUndefined();
    }
  });

  it("new blocks start EMPTY; the sample text is only a (never stored) placeholder", () => {
    // Phase 47: no sample text in the stored defaults — it can never be published by accident.
    const config = createBuilderConfig("custom");
    for (const meta of CONTENT_BLOCKS) {
      const dp = config.components[blockPuckType(meta.kind)].defaultProps as Record<string, unknown>;
      expect(dp.block).toBe(meta.kind);
      expect(dp.visible).toBe(true);
      expect(String(dp.title ?? "")).toBe("");
      expect(meta.placeholder.title.length).toBeGreaterThan(0);
    }
    // Sample stats never claim real results.
    const stats = CONTENT_BLOCKS.find((b) => b.kind === "stats_row")!;
    expect(JSON.stringify(stats.defaults.config)).not.toContain("Edit this number");
    expect(JSON.stringify(stats.placeholder)).toContain("Edit this number");
  });
});

describe("Phase 41 — builder <-> stored sections", () => {
  it("stores every design as one content_block section and opens it as its own component", () => {
    const stored = [
      { id: "h", type: "hero", title: "Hi", isVisible: true, order: 1, config: {} },
      block("process_steps", { items: [{ id: "s1", title: "Review" }] }, { order: 2 }),
    ] as PageSectionBlock[];
    const data = sectionsToPuckData(stored);
    expect(data.content.map((c) => c.type)).toEqual(["hero", "block_process_steps"]);
    expect(puckTypeForSection(stored[1])).toBe("block_process_steps");

    const back = puckDataToSections(data, stored);
    expect(back[1].type).toBe(CONTENT_BLOCK_TYPE);
    expect(back[1].config.block).toBe("process_steps");
    expect(back[1].config.items).toEqual([{ id: "s1", title: "Review" }]);
  });

  it("a new block without a heading saves without one (Phase 47); the design always comes from the component", () => {
    const out = puckDataToSections({
      content: [{ type: "block_timeline", props: { id: "t1", title: "  ", visible: true, block: "stats_row" } }],
    });
    expect(out[0]).toMatchObject({ type: CONTENT_BLOCK_TYPE, title: "", config: { block: "timeline" } });
  });

  function aboutDefaults(): InnerBuilderDefaults {
    const s = settings();
    const parts = INNER_PAGE_RENDERERS.about({ settings: s, pageDoc: null, data: {} });
    return {
      slug: "about",
      headerTitle: String(parts.header.title),
      headerDescription: String(parts.header.description ?? ""),
      headerVariant: parts.header.variant === "editorial" ? "editorial" : "image",
      bannerTitle: String(parts.banner.title),
      bannerDescription: String(parts.banner.description),
      bannerVisible: !BANNER_OFF_BY_DEFAULT.includes("about"),
      content: innerContentDefaults("about", s),
    };
  }

  it("built-in pages: blocks sit between the page content and the closing banner, in the owner's order", () => {
    const d = aboutDefaults();
    const data = innerSectionsToPuckData([], d);
    const content = [...data.content];
    content.splice(2, 0,
      { type: "rich_text", props: { id: "r1", title: "Notes", subtitle: "", visible: true, markdown: "Hi" } },
      { type: "block_stats_row", props: { id: "s1", title: "Numbers", subtitle: "", visible: true, items: [{ id: "a", value: "3", title: "Weeks" }] } }
    );
    const saved = innerPuckDataToSections({ content }, [], d, d.headerDescription);
    expect(saved.filter((s) => s.type !== "cta_banner" && s.type !== "hero").map((s) => s.type)).toEqual(["rich_text", CONTENT_BLOCK_TYPE]);
    const blockSaved = saved.find((s) => s.type === CONTENT_BLOCK_TYPE)!;
    expect(blockSaved.config.block).toBe("stats_row");

    const reopened = innerSectionsToPuckData(saved, d);
    expect(reopened.content.map((c) => c.type)).toEqual(["hero", INNER_CONTENT_TYPE, "rich_text", "block_stats_row", "cta_banner"]);
    // Saving again changes nothing.
    const again = innerPuckDataToSections(reopened, saved, d, d.headerDescription);
    expect(again).toEqual(saved);
  });
});

/** A sample value for each field of a content block. */
function sampleFor(spec: BuilderFieldSpec): unknown {
  switch (spec.kind) {
    case "text":
    case "textarea":
      return spec.key === "markdown" ? "## Hello\n\nBody" : `v-${spec.key}`.slice(0, 20);
    case "link":
      return "/contact";
    case "image":
      return "/images/sample.jpg";
    case "toggle":
      return !spec.defaultValue;
    case "select":
      return spec.options[spec.options.length - 1].value;
    case "items":
      return [
        { id: "i1", title: "First", text: "Body", value: "12", tag: "PDF", imageUrl: "/images/logo.svg", href: "/files/guide.pdf", icon: "bot" },
      ];
    default:
      return undefined;
  }
}

describe("Phase 41 — the pages API keeps every block setting", () => {
  function authAs() {
    vi.mocked(requireAdminApiAuth).mockResolvedValue({
      ok: true,
      user: { id: "usr_1", email: "o@montolab.com", name: "Owner", role: "SUPER_ADMIN" } as never,
      settings: seed().siteSettings,
    });
  }
  function captureSave() {
    let saved: PageDocument | null = null;
    vi.spyOn(db, "getPageBySlug").mockResolvedValue(null);
    vi.spyOn(db, "listPages").mockResolvedValue([]);
    vi.spyOn(db, "savePage").mockImplementation(async (doc) => {
      saved = structuredClone(doc);
      return doc;
    });
    vi.spyOn(db, "recordAuditLog").mockResolvedValue(undefined as never);
    return () => saved as PageDocument | null;
  }
  const put = (sections: unknown[]) =>
    PUT(
      new Request("http://localhost/api/admin/pages", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug: "projects", title: "P", sections, publish: false }),
      })
    );

  it("saves every field of every design without dropping it", async () => {
    authAs();
    const get = captureSave();
    const sections = puckDataToSections({
      content: CONTENT_BLOCK_BUILDER_SPECS.map((spec, i) => ({
        type: spec.puckType,
        props: {
          id: `cb_${i}`,
          title: `Title ${i}`,
          subtitle: `Sub ${i}`,
          visible: true,
          ...Object.fromEntries(spec.fields.map((f) => [f.key, sampleFor(f)])),
        },
      })),
    });
    const res = await put(sections);
    expect(res.status).toBe(200);
    const persisted = get()!.draftSections;
    const dropped: string[] = [];
    CONTENT_BLOCK_BUILDER_SPECS.forEach((spec, i) => {
      const cfg = persisted[i].config as Record<string, unknown>;
      expect(persisted[i].type).toBe(CONTENT_BLOCK_TYPE);
      expect(cfg.block).toBe(spec.kind);
      for (const field of spec.fields) {
        if (field.kind === "note") continue;
        const expected = sampleFor(field);
        const got = cfg[field.key];
        const same = field.kind === "items" || field.key === "markdown" ? JSON.stringify(got).includes(field.kind === "items" ? "First" : "Hello") : got === expected;
        if (!same) dropped.push(`${spec.kind}.${field.key} (sent ${JSON.stringify(expected)}, saved ${JSON.stringify(got)})`);
      }
    });
    expect(dropped).toEqual([]);
  });

  it("refuses unknown designs and cleans unsafe links, images and empty rows", async () => {
    authAs();
    const get = captureSave();
    const bad = await put([{ id: "x", type: "content_block", title: "X", isVisible: true, order: 1, config: { block: "carousel" } }]);
    expect(bad.status).toBe(400);
    const missing = await put([{ id: "x", type: "content_block", title: "X", isVisible: true, order: 1, config: {} }]);
    expect(missing.status).toBe(400);

    const items = [
      { id: "a", title: "<b>Safe</b>", href: "javascript:alert(1)", imageUrl: "/images/a.png\" onerror=\"x" },
      { id: "b", title: "", text: "", value: "" },
      { id: "c", title: "Mail", href: "mailto:hi@montolab.com", icon: "rocket" },
      ...Array.from({ length: 20 }, (_, i) => ({ id: `n${i}`, title: `Row ${i}` })),
    ];
    const ok = await put([
      {
        id: "cb",
        type: "content_block",
        title: "Grid",
        isVisible: true,
        order: 1,
        config: { block: "feature_grid", items, columns: "7", imageSide: "top", blockImageUrl: "//evil.example/x.png" },
      },
    ]);
    expect(ok.status).toBe(200);
    const cfg = get()!.draftSections[0].config as Record<string, unknown>;
    const saved = cfg.items as Array<Record<string, string>>;
    expect(saved.length).toBeLessThanOrEqual(MAX_BLOCK_ITEMS);
    expect(saved[0]).toMatchObject({ title: "Safe", href: "", imageUrl: "" });
    expect(saved.find((it) => it.id === "b")).toBeUndefined();
    expect(saved.find((it) => it.id === "c")).toMatchObject({ href: "mailto:hi@montolab.com", icon: "" });
    expect(cfg.columns).toBeUndefined();
    expect(cfg.imageSide).toBeUndefined();
    expect(cfg.blockImageUrl).toBe("");
  });
});

describe("Phase 41 — safe values", () => {
  it("allows only site paths, http(s), mailto, tel and #anchors as links", () => {
    expect(safeBlockHref("/contact")).toBe("/contact");
    expect(safeBlockHref("https://example.com/a")).toBe("https://example.com/a");
    expect(safeBlockHref("#faq")).toBe("#faq");
    expect(safeBlockHref("tel:+15550100")).toBe("tel:+15550100");
    expect(safeBlockHref("javascript:alert(1)")).toBe("");
    expect(safeBlockHref("//evil.com")).toBe("");
    expect(safeBlockHref("data:text/html,x")).toBe("");
    expect(safeBlockImage("/uploads/a.png")).toBe("/uploads/a.png");
    expect(safeBlockImage("https://cdn.example.com/a.png")).toBe("https://cdn.example.com/a.png");
    expect(safeBlockImage("/a.png') url(evil")).toBe("");
    expect(telHref("+1 (555) 010-0000")).toBe("tel:+15550100000");
    expect(normalizeBlockItems("nope")).toEqual([]);
  });

  it("the contact card never shows placeholder emails or {{TOKENS}}", () => {
    const s = settings();
    const info = blockContactInfo({ ...s, contactEmail: "{{CONTACT_EMAIL}}", supportHours: "Mon–Fri. Call {{WHATSAPP_NUMBER}} anytime." });
    expect(info.email).toBe("");
    expect(info.hours).toBe("Mon–Fri.");
    expect(blockContactInfo({ ...s, contactEmail: "team@montolab.local" }).email).toBe("");
    expect(blockContactInfo({ ...s, contactEmail: "hello@montolab.com" }).email).toBe("hello@montolab.com");
  });
});

describe("Phase 41 — public markup of each design", () => {
  it("feature grid: a list of cards with icons, columns and accessible links", () => {
    const out = html(
      <ContentBlockView
        section={block("feature_grid", {
          columns: "4",
          badgeLabel: "/ benefits /",
          items: [
            { id: "a", icon: "bot", title: "Replies", text: "Answers in seconds.", href: "/services" },
            { id: "b", title: "Owned", text: "You keep the accounts.", href: "https://example.com", tag: "Read more" },
          ],
        })}
      />
    );
    expect(out).toContain('data-content-block="feature_grid"');
    expect(out).toContain("mt-cb-grid--4");
    expect(out).toContain('role="list"');
    expect((out.match(/<li /g) ?? []).length).toBe(2);
    expect(out).toContain("<svg");
    expect(out).toContain("/ benefits /");
    expect(out).toMatch(/href="\/services"[^>]*>Learn more/);
    expect(out).toContain('target="_blank"');
    expect(out).toContain('rel="noopener noreferrer"');
    expect(out).toContain("Read more");
  });

  it("process steps: an ordered list with step numbers for screen readers", () => {
    const out = html(<ContentBlockView section={block("process_steps", { items: [{ id: "1", title: "Review" }, { id: "2", title: "Build", tag: "2 weeks" }] })} />);
    expect(out).toContain("<ol");
    expect(out).toContain("Step 1: </span>Review");
    expect(out).toContain(">01<");
    expect(out).toContain("2 weeks");
  });

  it("stats row: a description list; a number without a label is skipped", () => {
    const out = html(
      <ContentBlockView section={block("stats_row", { items: [{ id: "1", value: "4", title: "Delivery phases" }, { id: "2", value: "99%" }] })} />
    );
    expect(out).toContain("<dl");
    expect(out).toContain("Delivery phases");
    expect(out).not.toContain("99%");
    expect(html(contentBlockOrNull(block("stats_row", { items: [{ id: "2", value: "99%" }] })))).toBe("");
  });

  it("image + text: image with alt text on the chosen side; text only without an image", () => {
    const out = html(
      <ContentBlockView
        section={block("image_text", { blockImageUrl: "/uploads/team.jpg", imageAlt: "Team at work", imageSide: "left", markdown: "Intro\n\n- One\n- Two", ctaLabel: "Talk to us", ctaHref: "/contact" })}
      />
    );
    expect(out).toContain('alt="Team at work"');
    expect(out).toContain("mt-cb-split--image-left");
    expect(out).toContain("<li");
    expect(out).toContain("Talk to us");
    const textOnly = html(<ContentBlockView section={block("image_text", { markdown: "Only text" })} />);
    expect(textOnly).toContain("mt-cb-split--text-only");
    expect(textOnly).not.toContain("<img");
  });

  it("logo strip: logos use the name as alt text; names without a logo show as text", () => {
    const out = html(
      <ContentBlockView section={block("logo_strip", { items: [{ id: "1", title: "HubSpot", imageUrl: "/uploads/hubspot.svg" }, { id: "2", title: "Zapier" }] })} />
    );
    expect(out).toContain('alt="HubSpot"');
    expect(out).toContain('loading="lazy"');
    expect(out).toContain(">Zapier<");
  });

  it("contact card: email / phone / hours rows only when they have a value", () => {
    const full = html(<ContentBlockView section={block("contact_card", { contactPhone: "+1 555 010 0000" })} contact={CONTACT} />);
    expect(full).toContain('href="mailto:hello@montolab.com"');
    expect(full).toContain('href="tel:+15550100000"');
    expect(full).toContain('data-contact-row="hours"');
    expect(full).toContain("Book a call");

    const bare = html(
      <ContentBlockView section={block("contact_card", { showHours: false })} contact={{ ...CONTACT, email: "" }} />
    );
    expect(bare).not.toContain("mailto:");
    expect(bare).not.toContain("tel:");
    expect(bare).not.toContain('data-contact-row="hours"');
    expect(bare).toContain("mt-cb-contact--solo");
    // Still a way to get in touch.
    expect(bare).toContain('href="/contact"');
  });

  it("timeline: an ordered list of dated milestones", () => {
    const out = html(<ContentBlockView section={block("timeline", { items: [{ id: "1", tag: "Week 1", title: "Kick-off", text: "Goals" }] })} />);
    expect(out).toContain('<ol class="mt-cb-timeline"');
    expect(out).toContain("Week 1");
  });

  it("downloads: same-site files download, external files open safely, files without a link are skipped", () => {
    const out = html(
      <ContentBlockView
        section={block("downloads", {
          items: [
            { id: "1", title: "Checklist", href: "/uploads/checklist.pdf", tag: "PDF · 1 MB" },
            { id: "2", title: "Guide", href: "https://cdn.example.com/guide.pdf" },
            { id: "3", title: "No link" },
          ],
        })}
      />
    );
    expect(out).toMatch(/href="\/uploads\/checklist.pdf"[^>]*download=""/);
    expect(out).toMatch(/href="https:\/\/cdn.example.com\/guide.pdf"[^>]*target="_blank"/);
    expect(out).toContain('aria-label="Download Checklist"');
    expect(out).toContain('aria-label="Download Guide"');
    const page = html(<ContentBlockView section={block("downloads", { items: [{ id: "1", title: "Security", href: "https://example.com/security" }] })} />);
    expect(page).toContain('aria-label="Open Security"');
    expect(page).not.toContain("download=");
    expect(out).not.toContain("No link");
  });

  it("empty blocks render nothing; admin hints and {{TOKENS}} never reach the page", () => {
    for (const kind of ["feature_grid", "process_steps", "logo_strip", "timeline", "downloads"] as const) {
      expect(html(contentBlockOrNull(block(kind, { items: [] })))).toBe("");
    }
    const out = html(
      <ContentBlockView
        section={block(
          "feature_grid",
          { items: [{ id: "1", title: "Fast", text: "Replies in minutes. Edit this in Admin → Pages. Email {{CONTACT_EMAIL}} today." }] },
          { subtitle: "Price from {{PRICE_FROM}}. Built for service teams." }
        )}
      />
    );
    expect(out).toContain("Replies in minutes.");
    expect(out).toContain("Built for service teams.");
    expect(out).not.toContain("Admin →");
    expect(out).not.toContain("{{");
    expect(resolveContentBlock({ ...block("feature_grid"), type: "rich_text" })).toBeNull();
  });
});

describe("Phase 41 — blocks on live pages", () => {
  it("created pages render content blocks (and skip empty ones)", () => {
    const s = settings();
    const sections = [block("timeline", { items: [{ id: "1", title: "Go" }] }), { ...block("downloads", { items: [] }), id: "empty", order: 2 }];
    expect(visibleCustomPageSections(sections).map((x) => x.id)).toEqual(["cb_timeline", "empty"]);
    const ctx = { settings: s, pageTitle: "P", collections: EMPTY_COLLECTIONS };
    expect(html(renderCustomPageSection(sections[0], ctx))).toContain('data-content-block="timeline"');
    expect(renderCustomPageSection(sections[1], ctx)).toBeNull();
  });

  it("built-in pages render text blocks and content blocks in order, with section markers", () => {
    const pageDoc = {
      id: "p",
      slug: "about",
      title: "About",
      status: "published",
      sections: [
        { id: "cta", type: "cta_banner", title: "Ready?", isVisible: true, order: 4, config: {} },
        block("contact_card", {}, { id: "cc", order: 3 }),
        { id: "rt", type: "rich_text", title: "Notes", isVisible: true, order: 1, config: { markdown: "Hello" } },
        block("stats_row", { items: [{ id: "1", value: "4", title: "Phases" }] }, { id: "st", order: 2 }),
        block("timeline", { items: [{ id: "1", title: "Hidden" }] }, { id: "hid", order: 2, isVisible: false }),
      ],
      draftSections: [],
    } as unknown as PageDocument;
    const out = html(
      <PageConversionBannerView title="T" description="D" primaryLabel="Go" primaryHref="/contact" pageDoc={pageDoc} blockContact={CONTACT} />
    );
    const ids = [...out.matchAll(/data-ve-section-id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toEqual(["rt", "st", "cc", "cta"]);
    expect(out).toContain("mailto:hello@montolab.com");
    expect(out).not.toContain("Hidden");
  });

  it("InnerPageView and the async banner pass the public contact details to contact cards", () => {
    expect(read("src/features/inner-pages/InnerPageView.tsx")).toContain("blockContact={blockContactInfo(settings)}");
    expect(read("src/components/sections/PageConversionBanner.tsx")).toContain('s.config?.block === "contact_card"');
  });
});

describe("Phase 41 — builder canvas", () => {
  const s = settings();

  it("created pages: the canvas shows the live block, or a hint when it is still empty", () => {
    const render = (props: Record<string, unknown>) =>
      renderToStaticMarkup(
        <BuilderContextProvider
          value={{
            preview: { kind: "custom", slug: "projects", pageTitle: "Projects", settings: s, collections: EMPTY_COLLECTIONS },
            live: {},
          }}
        >
          <BuilderSectionCanvas type={CONTENT_BLOCK_TYPE} label="Stats row" props={props} />
        </BuilderContextProvider>
      );
    const filled = render({ id: "s", title: "Numbers", visible: true, block: "stats_row", items: [{ id: "1", value: "4", title: "Phases" }] });
    expect(filled).toContain('data-content-block="stats_row"');
    const empty = render({ id: "s", title: "Numbers", visible: true, block: "stats_row", items: [] });
    // Phase 47: a grey example + why it is hidden on the live site.
    expect(empty).toContain('data-builder-block-preview="example"');
    expect(empty).toContain("Hidden on live site: add a number with a label");
  });

  it("built-in pages: content blocks render in the inner canvas", () => {
    const d = {
      slug: "about",
      headerTitle: "About",
      headerDescription: "",
      headerVariant: "editorial",
      bannerTitle: "B",
      bannerDescription: "",
      bannerVisible: true,
      content: {},
    } as InnerBuilderDefaults;
    const parts = INNER_PAGE_RENDERERS.about({ settings: s, pageDoc: null, data: {} });
    const out = renderToStaticMarkup(
      <BuilderContextProvider
        value={{
          preview: { kind: "inner", slug: "about", pageTitle: "About", settings: s, collections: EMPTY_COLLECTIONS, innerDefaults: d } as never,
          live: { visibleSections: [], allDefinedTypes: new Set(), innerParts: parts } as never,
        }}
      >
        <InnerBuilderCanvas type="block_timeline" label="Timeline" props={{ id: "t", title: "Plan", visible: true, items: [{ id: "1", title: "Kick-off" }] }} />
      </BuilderContextProvider>
    );
    expect(out).toContain('data-content-block="timeline"');
    expect(out).toContain("Kick-off");
  });
});

describe("Phase 41 — panel fields", () => {
  it("each design shows only the item fields it uses, plus its own options", () => {
    const keys = (kind: ContentBlockKind) => contentBlockFields(kind).map((f) => f.key);
    expect(keys("feature_grid")).toEqual(expect.arrayContaining(["badgeLabel", "columns", "items", "ctaLabel", "ctaHref"]));
    expect(keys("image_text")).toEqual(expect.arrayContaining(["blockImageUrl", "imageAlt", "imageSide", "markdown"]));
    expect(keys("image_text")).not.toContain("items");
    expect(keys("contact_card")).toEqual(expect.arrayContaining(["showEmail", "showHours", "contactPhone"]));
    const items = contentBlockFields("stats_row").find((f) => f.kind === "items") as Extract<BuilderFieldSpec, { kind: "items" }>;
    expect(Object.keys(items.itemFields)).toEqual(["value", "tag", "title", "text"]);
    expect(contentBlockFields("stats_row")[0]).toMatchObject({ kind: "note" });
  });
});
