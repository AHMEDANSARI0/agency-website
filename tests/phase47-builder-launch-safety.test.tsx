import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Window } from "happy-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
  SAMPLE_PHRASES,
  findSampleTextInHtml,
  isSampleText,
} from "../scripts/quality/sample-content.mjs";
import { evaluateLivePage } from "../scripts/quality/launch-rules.mjs";
import {
  CONTENT_BLOCKS,
  CONTENT_BLOCK_TYPE,
  blockContactInfo,
  blockPuckType,
  isEmptyRichTextSection,
  resolveContentBlock,
  type ContentBlockKind,
} from "@/features/content-blocks/content-blocks";
import { createBuilderConfig } from "@/features/admin/builder/builder-config";
import { puckDataToSections } from "@/features/admin/builder/puck-data";
import { CONTENT_BLOCK_BUILDER_SPECS, contentBlockFields } from "@/features/admin/builder/builder-blocks";
import type { BuilderFieldSpec } from "@/features/admin/builder/builder-sections";
import { contentBlockLiveGap, findSampleTextSections, sampleTextSummary } from "@/features/admin/builder/sample-check";
import { addButtonLabel, applyBuilderA11yLabels, applyOutlineGaps } from "@/features/admin/builder/builder-a11y";
import { renderCustomPageSection } from "@/features/page-sections/custom-page-sections-view";
import { ContentBlockView } from "@/components/sections/blocks/ContentBlockView";
import { PageConversionBannerView } from "@/components/sections/PageConversionBannerView";
import { BuilderContextProvider } from "@/features/admin/builder/builder-context";
import { BuilderSectionCanvas } from "@/features/admin/builder/BuilderSectionCanvas";
import { normalizeSocialUrl, socialLinkWarning, sanitizeSocialLinks } from "@/features/admin/footer-social";
import { indexNowEligibility, resolveIndexNowHost } from "@/lib/seo/indexnow";
import { fitPageTitle } from "@/lib/seo/title";
import { resolveFooterConfig } from "@/features/admin/footer-style-defaults";
import { Footer } from "@/components/layout/Footer";
import {
  appendAdminApiFailure,
  resetAdminApiFailureBudgetForTests,
  shouldRecordAdminApiStatus,
  summarizeAdminApiFailures,
  takeAdminApiFailureBudget,
  ADMIN_API_FAILURE_WRITES_PER_MINUTE,
  withAdminApiFailureLog,
  type AdminApiFailure,
} from "@/features/system/admin-api-failures";
import {
  checkAuthSecret,
  checkOptionalKeys,
  checkSiteUrl,
  checkWriteHosts,
  overallStatus,
  redactSecrets,
  runBuilderSelfTest,
  verifyPublishingProbe,
} from "@/features/system/self-test";

const ROOT = path.resolve(__dirname, "..");
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const seed = () => createInitialSeedSnapshot();
const settings = () => seed().siteSettings;
const EMPTY_COLLECTIONS = { pillars: [], services: [], caseStudies: [], blogPosts: [], faqs: [], testimonials: [], team: [] };
const html = (node: React.ReactNode) => renderToStaticMarkup(<>{node}</>);
function makeDom(body: string) {
  const window = new Window();
  window.document.body.innerHTML = body.replace(/^<body>|<\/body>$/g, "");
  return { window: window as unknown as { document: Document } };
}

const ENV_KEYS = [
  "AUTH_SECRET",
  "NEXT_PUBLIC_SITE_URL",
  "INDEXNOW_KEY",
  "INDEXNOW_HOST",
  "RESEND_API_KEY",
  "NOTIFICATION_TO_EMAIL",
  "TURNSTILE_SECRET_KEY",
  "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
];
const savedEnv: Record<string, string | undefined> = {};
beforeEach(() => {
  for (const k of ENV_KEYS) savedEnv[k] = process.env[k];
});
afterEach(() => {
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k];
    else process.env[k] = savedEnv[k];
  }
  vi.restoreAllMocks();
});

/** Every text the builder may show as example (placeholder) text. */
function placeholderStrings(): string[] {
  const out: string[] = [];
  for (const meta of CONTENT_BLOCKS) {
    const p = meta.placeholder;
    out.push(p.title);
    if (p.subtitle) out.push(p.subtitle);
    if (p.markdown) out.push(p.markdown);
    for (const it of p.items ?? []) {
      if (it.title) out.push(it.title);
      if (it.text) out.push(it.text);
    }
  }
  return out;
}

/**
 * Short generic labels that are real copy on many sites. They are never stored
 * (only shown as grey placeholders), so they are deliberately NOT in the list.
 */
const GENERIC = new Set([
  "What you get", "How it works", "Free review", "Build", "Launch & handover", "By the numbers",
  "Tools we work with", "Talk to us", "Timeline", "Kick-off", "Week 1", "Build & test", "Weeks 2–3",
  "Go live", "Week 4", "Downloads", "PDF",
]);

describe("Phase 47 — one shared list of sample text", () => {
  it("covers every distinctive example text the builder shows", () => {
    expect(Object.isFrozen(SAMPLE_PHRASES)).toBe(true);
    const missing = placeholderStrings().filter((s) => !isSampleText(s) && !GENERIC.has(s));
    expect(missing).toEqual([]);
  });

  it("is used by the builder, the public render and launch:check (no second list)", () => {
    expect(read("src/features/admin/builder/sample-check.ts")).toContain("scripts/quality/sample-content.mjs");
    expect(read("src/features/content-blocks/content-blocks.ts")).toContain("scripts/quality/sample-content.mjs");
    expect(read("scripts/quality/launch-rules.mjs")).toContain('from "./sample-content.mjs"');
  });

  it("finds sample text in public HTML, but not generic words or text inside scripts", () => {
    expect(findSampleTextInHtml("<h3>First benefit</h3>")).toEqual(["First benefit"]);
    expect(findSampleTextInHtml("<p>We build, test and document the system with your team.</p>")).toHaveLength(1);
    expect(findSampleTextInHtml("<p>Our first benefit is speed</p>")).toEqual([]);
    expect(findSampleTextInHtml('<script>self.__next_f.push(["First benefit"])</script><p>Real copy</p>')).toEqual([]);
    expect(findSampleTextInHtml('<img alt="New card"><h2>Timeline</h2>')).toEqual([]);
  });

  it("launch:check FAILS a public page that shows sample text", () => {
    const page = (body: string) =>
      `<html><head><link rel="canonical" href="https://www.montolab.com/x"></head><body><main><h1>X</h1>${body}<a href="/contact">Contact</a></main></body></html>`;
    const bad = evaluateLivePage({ path: "/x", status: 200, html: page("<h3>Edit this number and label</h3>"), canonicalOrigin: "https://www.montolab.com" });
    expect(bad.some((f: { id?: string; rule?: string; message?: string }) => JSON.stringify(f).includes("sample-text"))).toBe(true);
    const good = evaluateLivePage({ path: "/x", status: 200, html: page("<h3>48h average reply</h3>"), canonicalOrigin: "https://www.montolab.com" });
    expect(good.some((f: unknown) => JSON.stringify(f).includes("sample-text"))).toBe(false);
  });
});

describe("Phase 47 — new blocks start empty and never publish sample text", () => {
  function authAs() {
    vi.mocked(requireAdminApiAuth).mockResolvedValue({
      ok: true,
      user: { id: "usr_1", email: "o@montolab.com", name: "Owner", role: "SUPER_ADMIN" } as never,
      settings: seed().siteSettings,
    });
  }

  it("each block type, dropped and published unedited, stores no sample text and renders nothing sample on the live page", async () => {
    authAs();
    let saved: PageDocument | null = null;
    vi.spyOn(db, "getPageBySlug").mockResolvedValue(null);
    vi.spyOn(db, "listPages").mockResolvedValue([]);
    vi.spyOn(db, "savePage").mockImplementation(async (doc) => {
      saved = structuredClone(doc);
      return doc;
    });
    vi.spyOn(db, "recordAuditLog").mockResolvedValue(undefined as never);

    const config = createBuilderConfig("custom");
    const content = [
      ...CONTENT_BLOCKS.map((meta, i) => ({
        type: blockPuckType(meta.kind),
        props: { ...(config.components[blockPuckType(meta.kind)].defaultProps as object), id: `cb_${i}` },
      })),
      { type: "rich_text", props: { ...(config.components.rich_text.defaultProps as object), id: "rt_1" } },
    ];
    const sections = puckDataToSections({ content } as never);
    const res = await PUT(
      new Request("http://localhost/api/admin/pages", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug: "projects", title: "Projects", sections, publish: true }),
      })
    );
    expect(res.status).toBe(200);
    const live = (saved as PageDocument | null)!.sections;
    expect(live.length).toBe(CONTENT_BLOCKS.length + 1);
    // Nothing stored is sample text.
    expect(findSampleTextSections(live)).toEqual([]);
    expect(JSON.stringify(live)).not.toMatch(/First benefit|Edit this number|Document title|New text block|Write your text here/);

    const s = settings();
    const ctx = { settings: s, pageTitle: "Projects", collections: EMPTY_COLLECTIONS };
    const out = html(live.map((sec) => <React.Fragment key={sec.id}>{renderCustomPageSection(sec, ctx as never)}</React.Fragment>));
    expect(findSampleTextInHtml(out)).toEqual([]);
    // Blocks without content are skipped entirely (the contact card may show the real site email).
    for (const sec of live) {
      const kind = sec.config?.block as ContentBlockKind | undefined;
      if (kind === "contact_card") continue;
      expect(html(renderCustomPageSection(sec, ctx as never)), String(kind ?? sec.type)).toBe("");
    }
  });

  it("blocks saved by an older build with the old sample text: the sample parts are skipped on the live site", () => {
    const legacy: PageSectionBlock[] = [
      {
        id: "old_grid",
        type: CONTENT_BLOCK_TYPE,
        title: "What you get",
        isVisible: true,
        order: 1,
        config: {
          block: "feature_grid",
          items: [
            { id: "1", title: "First benefit", text: "Describe what this does for the client in one or two sentences." },
            { id: "2", title: "Faster replies", text: "Every enquiry is answered within one hour." },
          ],
        },
      },
      {
        id: "old_stats",
        type: CONTENT_BLOCK_TYPE,
        title: "In numbers",
        isVisible: true,
        order: 2,
        config: { block: "stats_row", items: [{ id: "1", value: "1", title: "Edit this number and label" }] },
      },
      { id: "old_text", type: "rich_text", title: "New text block", isVisible: true, order: 3, config: { markdown: "Write your text here.\n\n- A list item" } },
    ];
    const ctx = { settings: settings(), pageTitle: "P", collections: EMPTY_COLLECTIONS };
    const out = html(legacy.map((sec) => <React.Fragment key={sec.id}>{renderCustomPageSection(sec, ctx as never)}</React.Fragment>));
    expect(findSampleTextInHtml(out)).toEqual([]);
    expect(out).toContain("Faster replies");
    expect(out).not.toContain('data-content-block="stats_row"');
    expect(isEmptyRichTextSection(legacy[2])).toBe(true);
    // The builder lists them before Save / Publish.
    const findings = findSampleTextSections(legacy);
    expect(findings.map((f) => f.id)).toEqual(["old_grid", "old_stats", "old_text"]);
    expect(sampleTextSummary(findings)).toBe("3 blocks still contain sample text");
    expect(sampleTextSummary(findings.slice(0, 1))).toBe("1 block still contains sample text");
    // Hidden sections are not listed (they are not published).
    expect(findSampleTextSections([{ ...legacy[0], isVisible: false }])).toEqual([]);
  });

  it("built-in pages: an empty or sample-only text block is skipped in the closing area", () => {
    const parts = { eyebrow: "", title: "Banner", description: "D", primaryLabel: "Go", primaryHref: "/contact" };
    const doc = (sec: PageSectionBlock) => ({ id: "p", slug: "about", title: "About", status: "published", scheduledFor: null, sections: [sec], draftSections: [], seo: {}, updatedAt: "" }) as PageDocument;
    const empty = html(<PageConversionBannerView {...parts} pageDoc={doc({ id: "t", type: "rich_text", title: "", isVisible: true, order: 1, config: { markdown: "" } })} />);
    const sample = html(<PageConversionBannerView {...parts} pageDoc={doc({ id: "t", type: "rich_text", title: "New text block", isVisible: true, order: 1, config: { markdown: "Write your text here." } })} />);
    const real = html(<PageConversionBannerView {...parts} pageDoc={doc({ id: "t", type: "rich_text", title: "Our promise", isVisible: true, order: 1, config: { markdown: "We reply fast." } })} />);
    expect(findSampleTextInHtml(empty + sample)).toEqual([]);
    expect(empty).not.toMatch(/<h2[^>]*data-ve-title=""[^>]*>\s*<\/h2>/);
    expect(real).toContain("Our promise");
  });

  it("the canvas shows a grey example (never stored) and why the block is hidden", () => {
    const s = settings();
    const render = (props: Record<string, unknown>) =>
      renderToStaticMarkup(
        <BuilderContextProvider
          value={{ preview: { kind: "custom", slug: "projects", pageTitle: "Projects", settings: s, collections: EMPTY_COLLECTIONS }, live: {} }}
        >
          <BuilderSectionCanvas type={CONTENT_BLOCK_TYPE} label="Feature grid" props={props} />
        </BuilderContextProvider>
      );
    const empty = render({ id: "g", title: "", visible: true, block: "feature_grid", items: [] });
    expect(empty).toContain('data-builder-block-preview="example"');
    expect(empty).toContain("First benefit"); // grey example only
    expect(empty).toContain("Example text only");
    expect(empty).toContain("Hidden on live site");
  });
});

describe("Phase 47 — stats row editor", () => {
  it("has number, suffix and label fields in the right panel", () => {
    const items = contentBlockFields("stats_row").find((f) => f.kind === "items") as Extract<BuilderFieldSpec, { kind: "items" }>;
    expect(items.itemFields.value).toMatch(/Number/);
    expect(items.itemFields.tag).toMatch(/Suffix/);
    expect(items.itemFields.title).toBe("Label");
    expect(items.itemPlaceholders?.value).toMatch(/^e\.g\./);
    const config = createBuilderConfig("custom");
    const field = (config.components[blockPuckType("stats_row")].fields as Record<string, { type: string; arrayFields?: Record<string, unknown>; defaultItemProps?: (i: number) => Record<string, unknown> }>).items;
    expect(field.type).toBe("array");
    expect(Object.keys(field.arrayFields ?? {})).toEqual(["value", "tag", "title", "text"]);
    // "+ Add" starts with an empty item (no "New number" text).
    expect(field.defaultItemProps?.(0)).toMatchObject({ title: "" });
  });

  it("renders the optional suffix after the number; empty items hide the block (and the canvas says why)", () => {
    const sec: PageSectionBlock = {
      id: "st",
      type: CONTENT_BLOCK_TYPE,
      title: "In numbers",
      isVisible: true,
      order: 1,
      config: { block: "stats_row", items: [{ id: "1", value: "48", tag: "h", title: "Average reply time" }, { id: "2", value: "", title: "No number" }] },
    };
    const out = html(<ContentBlockView section={sec} />);
    expect(out).toMatch(/48<span class="mt-cb-stat-suffix">h<\/span>/);
    expect(out).not.toContain("No number");
    expect(read("src/styles/mt-content-blocks.css")).toContain(".mt-cb-stat-suffix");
    expect(contentBlockLiveGap(sec.config, { title: sec.title }, blockContactInfo(settings()))).toMatch(/1 number.*hidden/i);
    expect(resolveContentBlock({ ...sec, config: { block: "stats_row", items: [] } })).toBeTruthy();
    expect(contentBlockLiveGap({ block: "stats_row", items: [] }, { title: "x" }, blockContactInfo(settings()))).toBe(
      "Hidden on live site: add a number with a label"
    );
  });
});

describe("Phase 47 — builder accessibility", () => {
  it("names the Puck add buttons after their list ('Add card', 'Add step', 'Add logo')", () => {
    expect(addButtonLabel("Cards")).toBe("Add card");
    expect(addButtonLabel("Steps")).toBe("Add step");
    expect(addButtonLabel("Logos")).toBe("Add logo");
    expect(addButtonLabel("Numbers (max 6)")).toBe("Add number");
    expect(addButtonLabel("Capabilities")).toBe("Add capability");

    const dom = makeDom(`<body>
      <div class="_ArrayField_1"><div class="_Input-label_x">Cards</div><div><button class="_ArrayField-addButton_abc"><svg></svg></button></div></div>
      <button title="Duplicate"><svg></svg></button>
      <button title="Has text">Text</button>
    </body>`);
    applyBuilderA11yLabels(dom.window.document);
    const add = dom.window.document.querySelector('button[class*="ArrayField-addButton"]')!;
    expect(add.getAttribute("aria-label")).toBe("Add card");
    expect(dom.window.document.querySelector('button[title="Duplicate"]')!.getAttribute("aria-label")).toBe("Duplicate");
    expect(dom.window.document.querySelector('button[title="Has text"]')!.hasAttribute("aria-label")).toBe(false);
  });

  it("writes 'Hidden on live site' notes onto Outline rows", () => {
    const dom = makeDom(`<body><div data-testid="builder-puck">
      <li data-puck-layer-tree-id="cb_1"><div><button class="_Layer-clickable_1"><div class="_Layer-title_1"><div class="_Layer-icon_1"></div><div class="_Layer-name_1">Contact card</div></div></button></div></li>
    </div></body>`);
    applyOutlineGaps(dom.window.document, { cb_1: "Hidden on live site: add an email, phone or address" });
    const title = dom.window.document.querySelector('[class*="Layer-title"]')!;
    expect(title.getAttribute("data-mt-gap")).toMatch(/Hidden on live site/);
    applyOutlineGaps(dom.window.document, {});
    expect(title.hasAttribute("data-mt-gap")).toBe(false);
  });

  it("gives the gap text for contact cards, downloads without a link and stats without numbers", () => {
    const none = { email: "", hours: "", contactHref: "/contact", primaryLabel: "", primaryHref: "/contact" };
    expect(contentBlockLiveGap({ block: "contact_card", showEmail: true, showHours: true }, { title: "" }, none)).toMatch(/hidden on live site/i);
    expect(contentBlockLiveGap({ block: "downloads", items: [{ id: "1", title: "Guide", href: "" }] }, { title: "Files" }, none)).toMatch(/link/i);
    expect(contentBlockLiveGap({ block: "stats_row", items: [{ id: "1", title: "Label only", value: "" }] }, { title: "N" }, none)).toMatch(/number/i);
  });

  it("icon-only buttons in the builder and theme editor have accessible names", () => {
    for (const rel of [
      "src/features/admin/footer-editor/FooterLinkColumns.tsx",
      "src/features/admin/footer-editor/FooterSocialLinksEditor.tsx",
      "src/features/admin/InnerPageBannerControls.tsx",
    ]) {
      const src = read(rel);
      for (const m of src.matchAll(/<button\b([^>]*?)title="(Move up|Move down|Remove link|Remove card)"/g)) {
        const tag = src.slice(m.index!, src.indexOf(">", m.index! + m[0].length) + 200);
        expect(tag, `${rel}: ${m[2]}`).toMatch(/aria-label=/);
      }
    }
    expect(read("src/features/admin/builder/PageBuilderShell.tsx")).toContain("useBuilderA11y(");
  });
});

describe("Phase 47 — small fixes", () => {
  it("navbar fallback says 'Contact'", () => {
    const nav = read("src/components/layout/Navbar.tsx");
    expect(nav).not.toMatch(/label: "Contacts"/);
    expect(nav).toMatch(/label: "Contact"/);
  });

  it("a fresh install gets a full neutral footer; a saved footer is untouched", () => {
    const base = settings();
    const fresh = resolveFooterConfig({ ...base, footerConfig: undefined });
    expect([fresh.servicesHeading, fresh.solutionsHeading, fresh.companyHeading, fresh.resourcesHeading, fresh.legalHeading]).toEqual([
      "Services",
      "Industries",
      "Company",
      "Resources",
      "Legal",
    ]);
    const out = renderToStaticMarkup(<Footer brand={seed().brandAssets} settings={{ ...base, footerConfig: undefined }} />);
    for (const h of ["Services", "Industries", "Company", "Resources", "Legal"]) expect(out).toContain(`>${h}</h2>`);
    expect(JSON.stringify([fresh.solutionsLinks, fresh.resourcesLinks])).not.toMatch(/hvac|plumb|dental|law|clinic/i);
    // Every starter link is a real page (not a redirect like /work → /case-studies).
    const appDir = path.join(ROOT, "src/app/(website)");
    for (const link of [...(fresh.solutionsLinks ?? []), ...(fresh.resourcesLinks ?? [])]) {
      const seg = link.href.split(/[?#]/)[0].replace(/^\//, "");
      const pageFile = path.join(appDir, seg, "page.tsx");
      expect(fs.existsSync(pageFile), link.href).toBe(true);
      expect(read(path.relative(ROOT, pageFile)), link.href).not.toMatch(/permanentRedirect\(|redirect\(/);
    }

    const saved = resolveFooterConfig({ ...base, footerConfig: { companyHeading: "Company & proof", legalHeading: "Governance" } as never });
    expect(saved.companyHeading).toBe("Company & proof");
    expect(saved.resourcesLinks).toEqual([]);
    const savedOut = renderToStaticMarkup(<Footer brand={seed().brandAssets} settings={{ ...base, footerConfig: { companyHeading: "Company & proof" } as never }} />);
    expect(savedOut).not.toContain(">Resources</h2>");
  });

  it("normalizes social links: LinkedIn admin URL → public company page, tracking removed, personal profile warned", () => {
    expect(normalizeSocialUrl("https://www.linkedin.com/company/12345678/admin/dashboard/")).toBe("https://www.linkedin.com/company/12345678/");
    expect(normalizeSocialUrl("https://in.linkedin.com/company/montolab/about/?viewAsMember=true")).toBe("https://www.linkedin.com/company/montolab/");
    expect(normalizeSocialUrl("https://www.instagram.com/montolab/?igsh=abc123&utm_source=qr")).toBe("https://www.instagram.com/montolab/");
    expect(normalizeSocialUrl("https://x.com/montolab?s=20&t=xyz")).toBe("https://x.com/montolab");
    expect(normalizeSocialUrl("https://www.youtube.com/watch?v=abc&si=track")).toBe("https://www.youtube.com/watch?v=abc");
    expect(socialLinkWarning({ url: "https://www.linkedin.com/in/someone" })).toMatch(/personal LinkedIn profile/);
    expect(socialLinkWarning({ url: "https://www.linkedin.com/in/someone", label: "Founder on LinkedIn" })).toBe("");
    expect(socialLinkWarning({ url: "https://www.linkedin.com/company/montolab/" })).toBe("");
    expect(sanitizeSocialLinks([{ platform: "linkedin", url: "linkedin.com/company/montolab/admin/" }])[0].url).toBe(
      "https://www.linkedin.com/company/montolab/"
    );
  });

  it("IndexNow host comes from NEXT_PUBLIC_SITE_URL, INDEXNOW_HOST overrides it, previews never ping", () => {
    const base = { key: "db8ea402-3f42-4674-b660-432f29c844bc", nodeEnv: "production" };
    expect(resolveIndexNowHost("https://www.example-agency.com")).toBe("www.example-agency.com");
    expect(resolveIndexNowHost("https://www.example-agency.com", "https://example-agency.com/")).toBe("example-agency.com");
    expect(indexNowEligibility({ ...base, siteUrl: "https://www.example-agency.com", requestHost: "www.example-agency.com" })).toEqual({
      ok: true,
      origin: "https://www.example-agency.com",
    });
    expect(indexNowEligibility({ ...base, siteUrl: "https://www.example-agency.com", requestHost: "www.example-agency.com", productionHost: "other.com" })).toEqual({
      ok: false,
      reason: "non-canonical-host",
    });
    expect(indexNowEligibility({ ...base, siteUrl: "https://agency.netlify.app", requestHost: "agency.netlify.app" })).toEqual({ ok: false, reason: "non-canonical-host" });
  });

  it("titles never repeat the brand", () => {
    expect(fitPageTitle("About Montolab", "Montolab")).toEqual({ title: { absolute: "About Montolab" }, display: "About Montolab", fit: "full" });
    expect(fitPageTitle("Pricing | Montolab", "Montolab").display).toBe("Pricing | Montolab");
    expect(fitPageTitle("Montolab pricing and plans", "Montolab").display).toBe("Montolab pricing and plans");
  });
});

describe("Phase 47 — Admin API failure log", () => {
  it("records 4xx/5xx except 401, keeps 24h summaries and caps writes", () => {
    expect(shouldRecordAdminApiStatus(400)).toBe(true);
    expect(shouldRecordAdminApiStatus(500)).toBe(true);
    expect(shouldRecordAdminApiStatus(401)).toBe(false);
    expect(shouldRecordAdminApiStatus(200)).toBe(false);
    const now = Date.parse("2026-11-22T12:00:00Z");
    let list: AdminApiFailure[] = [];
    list = appendAdminApiFailure(list, { route: "/api/admin/pages", method: "PUT", status: 500, at: "2026-11-22T11:00:00Z" }, now);
    list = appendAdminApiFailure(list, { route: "/api/admin/media", method: "POST", status: 413, at: "2026-11-22T10:00:00Z" }, now);
    list = appendAdminApiFailure(list, { route: "/api/admin/media", method: "POST", status: 413, at: "2026-11-20T10:00:00Z" }, now);
    const sum = summarizeAdminApiFailures(list, now);
    expect(sum.total).toBe(2);
    expect(sum.server).toBe(1);
    resetAdminApiFailureBudgetForTests();
    for (let i = 0; i < ADMIN_API_FAILURE_WRITES_PER_MINUTE; i++) expect(takeAdminApiFailureBudget(now)).toBe(true);
    expect(takeAdminApiFailureBudget(now)).toBe(false);
    expect(takeAdminApiFailureBudget(now + 61_000)).toBe(true);
  });

  it("the wrapper returns the response unchanged and logs failures", async () => {
    resetAdminApiFailureBudgetForTests();
    const save = vi.spyOn(db, "saveAdminKvRecord").mockResolvedValue([] as never);
    vi.spyOn(db, "getAdminKvRecord").mockResolvedValue(null);
    const ok = withAdminApiFailureLog("/api/admin/x", async () => new Response("ok", { status: 200 }));
    const bad = withAdminApiFailureLog("/api/admin/x", async () => new Response("no", { status: 422 }));
    expect((await ok(new Request("http://l/api/admin/x"))).status).toBe(200);
    expect(save).not.toHaveBeenCalled();
    expect((await bad(new Request("http://l/api/admin/x", { method: "POST" }))).status).toBe(422);
    expect(save).toHaveBeenCalledWith("admin_api_failures", [expect.objectContaining({ route: "/api/admin/x", method: "POST", status: 422 })]);
    for (const rel of ["src/app/api/admin/pages/route.ts", "src/app/api/admin/media/route.ts", "src/app/api/admin/settings/route.ts", "src/app/api/admin/auth/login/route.ts"]) {
      expect(read(rel)).toContain("withAdminApiFailureLog(");
    }
  });
});

describe("Phase 47 — Builder & publishing self-test", () => {
  const SECRET = "Zx9!qT4#mL2@vB7$kP5^wR8&nC3*yH6(jD1)";

  it("checks AUTH_SECRET, site address, write hosts and optional keys without showing values", () => {
    process.env.AUTH_SECRET = SECRET;
    expect(checkAuthSecret().status).toBe("pass");
    process.env.AUTH_SECRET = "short";
    expect(checkAuthSecret().status).toBe("fail");

    const env = { NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://www.montolab.com" };
    process.env.NEXT_PUBLIC_SITE_URL = "https://www.montolab.com";
    expect(checkSiteUrl("www.montolab.com", env).status).toBe("pass");
    expect(checkSiteUrl("montolab.netlify.app", env).status).toBe("warn");
    expect(checkSiteUrl("x", { NODE_ENV: "production" }).status).toBe("fail");

    expect(checkWriteHosts("localhost:3000", { NODE_ENV: "development" }).status).toBe("pass");

    const keys = checkOptionalKeys("https://www.montolab.com", { TURNSTILE_SECRET_KEY: "secret-only-value-123", NEXT_PUBLIC_SITE_URL: "https://www.montolab.com" });
    expect(keys.find((k) => k.id === "turnstile")!.status).toBe("fail");
    expect(keys.find((k) => k.id === "email")!.status).toBe("warn");
    expect(keys.find((k) => k.id === "indexnow")!.status).toBe("warn");
    expect(JSON.stringify(keys)).not.toContain("secret-only-value-123");
    expect(overallStatus(keys)).toBe("fail");
  });

  it("redacts any secret value that slips into a message", () => {
    const env = { AUTH_SECRET: SECRET, DATABASE_URL: "postgresql://postgres.abc:SuperSecretPw123@db.example.com:6543/postgres" };
    const out = redactSecrets({ a: `boom ${SECRET}`, b: ["postgresql://postgres.abc:SuperSecretPw123@db.example.com:6543/postgres"] }, env);
    expect(JSON.stringify(out)).not.toContain(SECRET);
    expect(JSON.stringify(out)).not.toContain("SuperSecretPw123");
  });

  it("runs end to end (local store): DB round trip, upload, publish → 200 → unpublish → 404, cleans up, no secrets", async () => {
    process.env.AUTH_SECRET = SECRET;
    process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
    process.env.INDEXNOW_KEY = "db8ea402-3f42-4674-b660-432f29c844bc";
    const requested: string[] = [];
    const fakeFetch = (async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      requested.push(url.pathname);
      if (url.pathname === "/sitemap.xml") return new Response("<urlset></urlset>", { status: 200 });
      if (url.pathname.startsWith("/uploads/")) return new Response("png", { status: 200 });
      const slug = url.pathname.slice(1);
      const page = await db.getPageBySlug(slug);
      if (!page || page.sections.length === 0) return new Response("", { status: 404 });
      const md = String(page.sections[0].config?.markdown ?? "");
      return new Response(`<html><head><meta name="robots" content="noindex, nofollow"></head><body>${md}</body></html>`, { status: 200 });
    }) as typeof fetch;

    const report = await runBuilderSelfTest({ origin: "http://localhost:3000", requestHost: "localhost:3000", fetchImpl: fakeFetch });
    const byId = Object.fromEntries(report.checks.map((c) => [c.id, c]));
    expect(byId.database.status).toBe("warn"); // local file store, not production
    expect(byId.storage.status).toBe("warn"); // local uploads (development only)
    // Step 1: published → 200, sitemap OK, unpublished; the 404 check is step 2
    // (a new request — Next.js applies the cache refresh after a request ends).
    expect(byId.publishing.status).toBe("pass");
    expect(byId.publishing.detail).toMatch(/200.*sitemap OK/);
    expect(report.pendingProbe).toMatch(/^self-test-[0-9a-f]{8}$/);
    const probe = await db.getPageBySlug(report.pendingProbe!);
    expect(probe?.status).toBe("draft");
    expect(probe?.seo?.noIndex).toBe(true);
    // Step 2: unpublished → 404, then the test page is deleted.
    const step2 = await verifyPublishingProbe(report.pendingProbe!, { origin: "http://localhost:3000", fetchImpl: fakeFetch, previous: byId.publishing });
    expect(step2.status).toBe("pass");
    expect(step2.detail).toMatch(/200.*sitemap OK.*404.*deleted/);
    expect(byId["auth-secret"].status).toBe("pass");
    expect(byId["admin-api"]).toBeDefined();
    for (const c of report.checks) {
      expect(["pass", "warn", "fail"]).toContain(c.status);
      if (c.status !== "pass") expect(c.fix, c.id).toBeTruthy();
    }
    // The test page is gone afterwards.
    const slugs = requested.filter((p) => p.startsWith("/self-test-"));
    expect(slugs.length).toBe(2);
    expect(await db.getPageBySlug(slugs[0].slice(1))).toBeNull();
    // No secret value anywhere in the answer.
    const json = JSON.stringify(report);
    expect(json).not.toContain(SECRET);
    expect(json).not.toContain("db8ea402-3f42-4674-b660-432f29c844bc");
  });

  it("step 2 only touches its own test page; a page left behind is removed on the next run", async () => {
    // Never acts on an owner page or an unknown address.
    expect((await verifyPublishingProbe("about", { origin: "http://localhost:3000" })).status).toBe("fail");
    expect((await verifyPublishingProbe("self-test-00000000", { origin: "http://localhost:3000" })).detail).toMatch(/already removed/);
    // A stale test page (older than 10 minutes) is cleaned up by the next run.
    await db.savePage({ id: "page_self-test-0badc0de", slug: "self-test-0badc0de", title: "Publishing self-test", status: "draft", scheduledFor: null, sections: [], draftSections: [], seo: { noIndex: true }, updatedAt: new Date().toISOString() } as never);
    // An owner page that merely starts with "self-test" is never touched.
    await db.savePage({ id: "page_self-test-notes", slug: "self-test-notes", title: "Self-test notes", status: "draft", scheduledFor: null, sections: [], draftSections: [], seo: {}, updatedAt: new Date().toISOString() } as never);
    const fakeFetch = (async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname === "/sitemap.xml") return new Response("<urlset></urlset>", { status: 200 });
      return new Response("", { status: 404 });
    }) as typeof fetch;
    // A fresh one (an Admin still running step 2) is kept …
    await runBuilderSelfTest({ origin: "http://localhost:3000", requestHost: "localhost:3000", fetchImpl: fakeFetch });
    expect(await db.getPageBySlug("self-test-0badc0de")).not.toBeNull();
    // … one from an hour ago is removed.
    await runBuilderSelfTest({ origin: "http://localhost:3000", requestHost: "localhost:3000", fetchImpl: fakeFetch, nowMs: Date.now() + 60 * 60_000 });
    expect(await db.getPageBySlug("self-test-0badc0de")).toBeNull();
    expect(await db.getPageBySlug("self-test-notes")).not.toBeNull();
  });

  it("the route is super-admin only, same-origin, and shown on Admin → Diagnostics", () => {
    const route = read("src/app/api/admin/system/self-test/route.ts");
    expect(route).toContain('requireAdminApiAuth(request, "settings:manage")');
    expect(route).toContain("verifySameOriginRequest(request)");
    expect(read("src/app/admin/(protected)/diagnostics/page.tsx")).toContain("<SelfTestPanel");
    // The self-test writes pages straight through the database (no IndexNow ping).
    expect(read("src/features/system/self-test.ts")).not.toContain("pingPageChange");
  });
});

describe("Phase 47 — builder tests and docs", () => {
  it("npm run test:builder exists, is documented, and is not part of verify", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts["test:builder"]).toMatch(/builder-e2e/);
    expect(pkg.scripts.verify).not.toContain("test:builder");
    expect(read("README.md")).toContain("npm run test:builder");
  });

  it("every builder spec still lists only real item fields", () => {
    for (const spec of CONTENT_BLOCK_BUILDER_SPECS) {
      for (const f of spec.fields) {
        if (f.kind !== "items") continue;
        for (const key of Object.keys(f.itemPlaceholders ?? {})) expect(Object.keys(f.itemFields)).toContain(key);
      }
    }
  });
});
