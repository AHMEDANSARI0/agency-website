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
import {
  INNER_CONTENT_TYPE,
  innerPuckDataToSections,
  innerSectionsToPuckData,
  type InnerBuilderDefaults,
} from "@/features/admin/builder/inner-puck-data";
import { seoTitleToSave } from "@/features/admin/builder/PageBuilderShell";
import { createBuilderConfig, SEO_TITLE_PROP } from "@/features/admin/builder/builder-config";
import { innerContentDefaults, innerContentFields } from "@/features/inner-pages/inner-page-fields";
import { BANNER_OFF_BY_DEFAULT, INNER_BUILDER_SLUGS, type InnerBuilderSlug } from "@/features/inner-pages/inner-page-slugs";
import { INNER_PAGE_RENDERERS } from "@/features/inner-pages/registry";
import { InnerPageView } from "@/features/inner-pages/InnerPageView";
import { PAGE_LABEL_GROUPS } from "@/features/pages/page-labels";
import { HIDDEN_TEXTS_KEY, sanitizeHiddenTexts } from "@/features/pages/hidden-texts";

const settings = () => createInitialSeedSnapshot().siteSettings;

afterEach(() => {
  vi.restoreAllMocks();
});

/** The same defaults the builder page builds (src/app/admin/builder/page.tsx). */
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
    header: {
      badge: String(parts.header.badge ?? ""),
      watermark: String(parts.header.breadcrumbs[parts.header.breadcrumbs.length - 1]?.label || slug),
      buttons: (parts.header.buttons ?? []).map((b) => ({ label: b.label, href: b.href })),
    },
    banner: {
      eyebrow: parts.banner.eyebrow ?? "/ free 25-minute workflow review /",
      primaryLabel: parts.banner.primaryLabel,
      primaryHref: parts.banner.primaryHref,
      secondaryLabel: parts.banner.secondaryLabel ?? "See live demo",
      secondaryHref: parts.banner.secondaryHref ?? "/demos",
    },
  };
}

function page(slug: string, sections: PageSectionBlock[]): PageDocument {
  return { id: `p_${slug}`, slug, title: slug, status: "published", sections, draftSections: sections } as unknown as PageDocument;
}

function html(slug: InnerBuilderSlug, sections: PageSectionBlock[] | null): string {
  return renderToStaticMarkup(
    <InnerPageView
      render={INNER_PAGE_RENDERERS[slug]}
      settings={settings()}
      pageDoc={sections ? page(slug, sections) : null}
      data={{}}
      path={`/${slug}`}
    />
  );
}

const text = (markup: string) => markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

function item(data: Data, type: string) {
  return data.content.find((c) => c.type === type)!.props as Record<string, unknown>;
}

async function putSections(slug: string, sections: PageSectionBlock[]): Promise<PageSectionBlock[]> {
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
  const res = await PUT(
    new Request("http://localhost/api/admin/pages", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug, title: "P", sections, publish: true, seo: { seoTitle: "My tab title" } }),
    })
  );
  expect(res.status).toBe(200);
  const doc = saved as PageDocument | null;
  expect(doc?.seo?.seoTitle).toBe("My tab title");
  return doc!.sections;
}

describe("Phase 48 — every inner page opens in the builder with what the page shows", () => {
  for (const slug of INNER_BUILDER_SLUGS) {
    it(`${slug}: no edits = nothing stored, and every page text has a field`, () => {
      const d = defaultsFor(slug);
      const data = innerSectionsToPuckData([], d);
      const hero = item(data, "hero");
      expect(hero.badgeLabel ?? "").toBe(d.header!.badge);
      expect(hero.ctaLabel ?? "").toBe(d.header!.buttons[0]?.label ?? "");
      expect(hero.secondaryCtaLabel ?? "").toBe(d.header!.buttons[1]?.label ?? "");
      const banner = item(data, "cta_banner");
      expect(banner.badgeLabel).toBe(d.banner!.eyebrow);
      expect(banner.secondaryCtaLabel).toBe(d.banner!.secondaryLabel);

      // Saving untouched data stores no hero / banner edits at all.
      const sections = innerPuckDataToSections(data, [], d, d.headerDescription);
      for (const s of sections) {
        if (s.type === "hero" || s.type === "cta_banner") {
          expect(s.config?.[HIDDEN_TEXTS_KEY], `${slug} ${s.type}`).toBeUndefined();
        }
      }
      const heroSec = sections.find((s) => s.type === "hero");
      expect(Object.keys(heroSec?.config ?? {}), slug).toEqual([]);

      const keys = innerContentFields(slug).map((f) => f.key);
      for (const g of PAGE_LABEL_GROUPS[slug]) {
        for (const f of g.fields) {
          if (["blogRssLabel", "svcDemoLabel", "svcDemoHref"].includes(f.key)) continue;
          expect(keys, `${slug}.${f.key}`).toContain(f.key);
        }
      }
    });
  }
});

describe("Phase 48 — an emptied field hides the text on the live page", () => {
  it("about: emptied eyebrow, badge, a card button and the banner second button stay hidden after save", async () => {
    const d = defaultsFor("about");
    const data = innerSectionsToPuckData([], d);
    const before = text(html("about", null));
    const content = item(data, INNER_CONTENT_TYPE);
    const eyebrow = String(content.sectionEyebrow);
    const cardBtn = String(content.aboutCardBtn1Label);
    expect(eyebrow.length).toBeGreaterThan(0);
    expect(before).toContain(eyebrow);
    expect(before).toContain(cardBtn);
    expect(before).toContain(d.banner!.secondaryLabel);

    content.sectionEyebrow = "";
    content.aboutCardBtn1Label = "";
    item(data, "hero").badgeLabel = "";
    item(data, "cta_banner").secondaryCtaLabel = "";
    const sections = innerPuckDataToSections(data, [], d, d.headerDescription);
    const stored = await putSections("about", sections);
    const hero = stored.find((s) => s.type === "hero")!;
    expect(hero.config?.[HIDDEN_TEXTS_KEY]).toEqual(
      expect.arrayContaining(["sectionEyebrow", "aboutCardBtn1Label", "badgeLabel"])
    );
    const cta = stored.find((s) => s.type === "cta_banner")!;
    expect(cta.config?.[HIDDEN_TEXTS_KEY]).toEqual(["secondaryCtaLabel"]);

    const after = text(html("about", stored));
    expect(after).not.toContain(eyebrow);
    expect(after).not.toContain(cardBtn);
    expect(after).not.toContain(d.header!.badge);
    expect(after).not.toContain(d.banner!.secondaryLabel);
    expect(after).toContain(d.banner!.primaryLabel);

    // Reopening the builder shows the emptied fields empty (not the default again).
    const reopened = innerSectionsToPuckData(stored, d);
    expect(item(reopened, INNER_CONTENT_TYPE).sectionEyebrow).toBe("");
    expect(item(reopened, "hero").badgeLabel).toBe("");
    expect(item(reopened, "cta_banner").secondaryCtaLabel).toBe("");
  });

  it("contact: emptied hours heading and form title disappear; an edited heading shows", async () => {
    const d = defaultsFor("contact");
    const data = innerSectionsToPuckData([], d);
    const content = item(data, INNER_CONTENT_TYPE);
    const hours = String(content.hoursHeading);
    const before = html("contact", null);
    expect(before).toContain(`>${hours}</h3>`);
    expect(before).toContain(`>${String(d.content.formTitle)}</h2>`);
    content.hoursHeading = "";
    content.formTitle = "";
    content.contactHeading = "We reply within a day";
    const stored = await putSections("contact", innerPuckDataToSections(data, [], d, d.headerDescription));
    const raw = html("contact", stored);
    expect(text(raw)).toContain("We reply within a day");
    expect(raw).not.toContain(`>${hours}</h3>`);
    expect(raw).not.toContain(`>${String(d.content.formTitle)}</h2>`);
  });

  it("header buttons: edited text is kept, both emptied = no buttons", () => {
    const d = defaultsFor("pricing");
    const data = innerSectionsToPuckData([], d);
    const hero = item(data, "hero");
    hero.secondaryCtaLabel = "Try the calculator";
    let sections = innerPuckDataToSections(data, [], d, d.headerDescription);
    expect(text(html("pricing", sections))).toContain("Try the calculator");
    hero.ctaLabel = "";
    hero.secondaryCtaLabel = "";
    sections = innerPuckDataToSections(data, [], d, d.headerDescription);
    expect(sections.find((s) => s.type === "hero")?.config?.hideHeaderButtons).toBe(true);
  });

  it("old saves with blank values still show the built-in text", () => {
    const out = text(
      html("about", [
        { id: "h", type: "hero", title: "", isVisible: true, order: 1, config: { sectionEyebrow: "", badgeLabel: "" } },
      ])
    );
    expect(out).toContain(String(defaultsFor("about").content.sectionEyebrow));
  });

  it("hidden-text lists are sanitized", () => {
    expect(sanitizeHiddenTexts(["badgeLabel", "badgeLabel", "<x>", 5, "ok_key"])).toEqual(["badgeLabel", "ok_key"]);
  });
});

describe("Phase 48 — browser tab title in Page settings", () => {
  it("both builder configs have the tab title field", () => {
    expect(Object.keys(createBuilderConfig("custom").root?.fields ?? {})).toContain(SEO_TITLE_PROP);
    expect(
      Object.keys(createBuilderConfig("inner", { slug: "about", headerVariant: "editorial" }).root?.fields ?? {})
    ).toContain(SEO_TITLE_PROP);
  });

  it("the standard title is saved as empty (keeps following the default)", () => {
    expect(seoTitleToSave("About Montolab", "About Montolab")).toBe("");
    expect(seoTitleToSave("  Contact   us ", "Contact")).toBe("Contact us");
    expect(seoTitleToSave("", "Contact")).toBe("");
    expect(seoTitleToSave("x".repeat(200), "Contact")).toHaveLength(120);
  });
});
