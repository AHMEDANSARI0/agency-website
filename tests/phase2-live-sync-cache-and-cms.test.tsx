import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MediaAsset, PageDocument } from "@/types/content";

vi.mock("@/lib/auth/server", () => ({
  requireAdminApiAuth: vi.fn(),
}));
vi.mock("@/lib/cache/public-cache", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/cache/public-cache")>();
  return {
    ...actual,
    revalidateAllPublicContent: vi.fn(() => {
      actual.revalidateAllPublicContent();
    }),
  };
});

import { requireAdminApiAuth } from "@/lib/auth/server";
import {
  CACHE_TAGS,
  getCachedPageBySlug,
  isPageDocumentLive,
  revalidateAllPublicContent,
  revalidatePublicContent,
} from "@/lib/cache/public-cache";
import { db } from "@/lib/database";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";
import { PUT as putPages } from "@/app/api/admin/pages/route";
import {
  DELETE as deleteMedia,
  PATCH as patchMedia,
  POST as postMedia,
} from "@/app/api/admin/media/route";
import { PUT as putSeo } from "@/app/api/admin/seo/route";
import { PageHeader } from "@/components/ui/PageHeader";
import { resolveInnerPageCopy } from "@/features/pages/inner-page-defaults";
import { buildStaticRouteMetadata } from "@/lib/seo/static-route-metadata";
import { lookupEdgeRedirect } from "@/lib/security/edge-redirect-cache";
import { ThemeManagerClient } from "@/features/admin/ThemeManagerClient";
import {
  BUILT_IN_THEME_PRESETS,
  createDefaultThemeConfiguration,
} from "@/features/themes/presets";

const seed = createInitialSeedSnapshot();

beforeEach(() => {
  vi.restoreAllMocks();
  vi.mocked(revalidateAllPublicContent).mockClear();
  vi.mocked(requireAdminApiAuth).mockResolvedValue({
    ok: true,
    user: {
      id: "admin_p2",
      name: "Ahmed Ansari",
      email: "owner@montolab.com",
      role: "SUPER_ADMIN",
    } as never,
    settings: seed.siteSettings,
  });
  vi.spyOn(db, "recordAuditLog").mockResolvedValue(undefined as never);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Phase 2 — Live Storefront Sync, Draft-vs-Publish Isolation, Cache & Theme Cascade", () => {
  it("1. isolates first-time and subsequent page drafts & draftSeo from live public routes until publish=true", async () => {
    const pagesMap = new Map<string, PageDocument>();
    vi.spyOn(db, "getPageBySlug").mockImplementation(async (slug) => {
      const hit = pagesMap.get(slug);
      return hit ? structuredClone(hit) : null;
    });
    vi.spyOn(db, "listPages").mockImplementation(async () =>
      Array.from(pagesMap.values()).map((p) => structuredClone(p))
    );
    vi.spyOn(db, "savePage").mockImplementation(async (doc) => {
      pagesMap.set(doc.slug, structuredClone(doc));
      return structuredClone(doc);
    });

    // 1a. First-ever Save Draft (publish=false) on unseeded inner page "how-it-works"
    const draftRes = await putPages(
      new Request("http://localhost:3000/api/admin/pages", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug: "how-it-works",
          title: "How It Works",
          publish: false,
          seo: {
            seoTitle: "Unpublished Draft SEO Title",
            seoDescription: "Unpublished draft meta description.",
            noIndex: true,
          },
          sections: [
            {
              id: "sec_hiw_hero",
              type: "hero",
              title: "Secret Unpublished Hero Headline",
              subtitle: "Secret Draft Subtitle",
              isVisible: true,
              order: 1,
              config: {
                sectionHeading: "Secret Draft Section Heading",
                innerCards: [
                  {
                    id: "stage_1",
                    tag: "Phase 01",
                    title: "Draft Stage Title",
                    description: "Draft Stage Summary",
                    bullets: ["Draft Output Bullet 1"],
                  },
                ],
              },
            },
          ],
        }),
      })
    );
    expect(draftRes.status).toBe(200);

    // Draft save must NOT flush public caches or leak into public readers
    expect(revalidateAllPublicContent).not.toHaveBeenCalled();
    const savedDraftDoc = pagesMap.get("how-it-works")!;
    expect(savedDraftDoc.status).toBe("draft");
    expect(savedDraftDoc.sections).toEqual([]);
    expect(savedDraftDoc.draftSeo?.seoTitle).toBe("Unpublished Draft SEO Title");
    expect(savedDraftDoc.seo.seoTitle).toBeUndefined();

    expect(await getCachedPageBySlug("how-it-works")).toBeNull();
    const publicCopyDuringDraft = resolveInnerPageCopy(
      savedDraftDoc,
      "how-it-works",
      seed.siteSettings
    );
    expect(publicCopyDuringDraft.sectionHeading).not.toContain("Secret Draft");

    const headerHtmlDuringDraft = renderToStaticMarkup(
      await PageHeader({
        pageSlug: "how-it-works",
        variant: "image",
        breadcrumbs: [{ label: "How It Works" }],
        title: "Default Public Title",
        description: "Default Public Description",
      })
    );
    expect(headerHtmlDuringDraft).toContain("Default Public Title");
    expect(headerHtmlDuringDraft).not.toContain("Secret Unpublished Hero Headline");

    const metaDuringDraft = await buildStaticRouteMetadata("how-it-works");
    expect(metaDuringDraft.title).not.toContain("Unpublished Draft SEO Title");
    expect(metaDuringDraft.robots).toEqual({ index: true, follow: true });

    // 1b. Now Publish (publish=true) -> promotes sections, innerCards.bullets, and SEO to live + revalidates!
    const pubRes = await putPages(
      new Request("http://localhost:3000/api/admin/pages", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug: "how-it-works",
          title: "How It Works",
          publish: true,
          seo: {
            seoTitle: "Published Process Architecture",
            seoDescription: "Live process meta description.",
            noIndex: false,
          },
          sections: [
            {
              id: "sec_hiw_hero",
              type: "hero",
              title: "Live Published Hero Headline",
              subtitle: "Live Subtitle",
              isVisible: true,
              order: 1,
              config: {
                sectionHeading: "Live Published Section Heading",
                innerCards: [
                  {
                    id: "stage_1",
                    tag: "Phase 01",
                    title: "Live Stage Title",
                    description: "Live Stage Summary",
                    bullets: ["Custom Verified Deliverable A", "Custom Deliverable B"],
                  },
                ],
              },
            },
          ],
        }),
      })
    );
    expect(pubRes.status).toBe(200);
    expect(revalidateAllPublicContent).toHaveBeenCalledTimes(1);

    const liveDoc = await getCachedPageBySlug("how-it-works");
    expect(liveDoc?.status).toBe("published");
    const liveCopy = resolveInnerPageCopy(liveDoc, "how-it-works", seed.siteSettings);
    expect(liveCopy.sectionHeading).toBe("Live Published Section Heading");
    expect(liveCopy.innerCards[0]?.bullets).toEqual([
      "Custom Verified Deliverable A",
      "Custom Deliverable B",
    ]);

    const liveMeta = await buildStaticRouteMetadata("how-it-works");
    expect(liveMeta.title).toBe("Published Process Architecture");
  });

  it("2. enforces scheduledFor timestamp gate via isPageDocumentLive", () => {
    const baseTime = Date.parse("2026-12-01T12:00:00.000Z");
    const scheduledDoc: PageDocument = {
      id: "page_sched",
      slug: "solutions",
      title: "Solutions",
      status: "scheduled",
      scheduledFor: "2026-12-02T09:00:00.000Z",
      sections: [],
      draftSections: [],
      seo: {},
      updatedAt: "2026-12-01T12:00:00.000Z",
    };

    expect(isPageDocumentLive(scheduledDoc, baseTime)).toBe(false);
    expect(
      isPageDocumentLive(scheduledDoc, Date.parse("2026-12-02T09:00:00.000Z"))
    ).toBe(true);
    expect(
      isPageDocumentLive({ ...scheduledDoc, status: "draft" }, baseTime + 999_999_999)
    ).toBe(false);
  });

  it("3. invalidates public cache on Media POST, PATCH, and DELETE (and skips on validation/409 errors)", async () => {
    const assets: MediaAsset[] = [];
    vi.spyOn(db, "listMediaAssets").mockImplementation(async () =>
      structuredClone(assets)
    );
    vi.spyOn(db, "saveMediaAsset").mockImplementation(async (a) => {
      assets.push(structuredClone(a));
      return structuredClone(a);
    });
    vi.spyOn(db, "updateMediaAssetMeta").mockImplementation(async (id, meta) => {
      const idx = assets.findIndex((a) => a.id === id);
      if (idx === -1) return null;
      assets[idx] = {
        ...assets[idx]!,
        ...(meta.altText !== undefined ? { altText: meta.altText } : {}),
        ...(meta.category !== undefined ? { category: meta.category } : {}),
      };
      return structuredClone(assets[idx]!);
    });
    vi.spyOn(db, "deleteMediaAsset").mockImplementation(async (id) => {
      const idx = assets.findIndex((a) => a.id === id);
      if (idx === -1) return null;
      const [removed] = assets.splice(idx, 1);
      return removed ?? null;
    });

    // Invalid upload -> 400 -> 0 revalidations
    const badForm = new FormData();
    badForm.append("file", new File(["not-a-png"], "bad.png", { type: "image/png" }));
    const badRes = await postMedia(
      new Request("http://localhost:3000/api/admin/media", {
        method: "POST",
        body: badForm,
      })
    );
    expect(badRes.status).toBe(400);
    expect(revalidateAllPublicContent).not.toHaveBeenCalled();

    // Valid PNG upload -> 201 -> 1 revalidation
    const pngBytes = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a0sAAAAASUVORK5CYII=",
      "base64"
    );
    const okForm = new FormData();
    okForm.append(
      "file",
      new File([pngBytes], "diagram.png", { type: "image/png" })
    );
    okForm.append("altText", "Initial alt");
    const uploadRes = await postMedia(
      new Request("http://localhost:3000/api/admin/media", {
        method: "POST",
        body: okForm,
      })
    );
    expect(uploadRes.status).toBe(201);
    expect(revalidateAllPublicContent).toHaveBeenCalledTimes(1);
    const createdId = ((await uploadRes.json()) as { asset: MediaAsset }).asset.id;

    // PATCH metadata -> 200 -> 1 revalidation
    vi.mocked(revalidateAllPublicContent).mockClear();
    const patchRes = await patchMedia(
      new Request("http://localhost:3000/api/admin/media", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: createdId, altText: "Updated accessible alt" }),
      })
    );
    expect(patchRes.status).toBe(200);
    expect(revalidateAllPublicContent).toHaveBeenCalledTimes(1);

    // DELETE -> 200 -> 1 revalidation
    vi.mocked(revalidateAllPublicContent).mockClear();
    const delRes = await deleteMedia(
      new Request(
        `http://localhost:3000/api/admin/media?id=${encodeURIComponent(createdId)}`,
        { method: "DELETE" }
      )
    );
    expect(delRes.status).toBe(200);
    expect(revalidateAllPublicContent).toHaveBeenCalledTimes(1);
  });

  it("4. flushes edge redirect isolate cache immediately at 0ms when redirects are revalidated", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            rules: [
              { sourcePath: "/legacy-offer", destinationPath: "/pricing", permanent: true },
            ],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            rules: [
              { sourcePath: "/legacy-offer", destinationPath: "/contact", permanent: false },
            ],
          }),
          { status: 200 }
        )
      );
    vi.stubGlobal("fetch", fetcher);

    const first = await lookupEdgeRedirect("https://montolab.example", "/legacy-offer");
    expect(first).toEqual({ destinationPath: "/pricing", permanent: true });
    expect(fetcher).toHaveBeenCalledTimes(1);

    // Without waiting 15s TTL, revalidating redirects flushes the isolate cache immediately
    revalidatePublicContent([CACHE_TAGS.redirects], ["/"]);

    const second = await lookupEdgeRedirect("https://montolab.example", "/legacy-offer");
    expect(second).toEqual({ destinationPath: "/contact", permanent: false });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("5. scopes hardcoded editorial CSS hexes away from data-mt-palette='custom' and exposes preset/rollback controls in ThemeManagerClient", () => {
    const css = fs.readFileSync(
      path.join(process.cwd(), "src/styles/mt-inner-pages.css"),
      "utf8"
    );

    expect(css).toContain('.mt-site-shell:not([data-mt-palette="custom"])');
    expect(css).toContain('.mt-site-shell[data-mt-palette="custom"]');
    expect(css).toContain("background-color: var(--mt-color-bg);");

    const themeConfig = {
      ...createDefaultThemeConfiguration(),
      previousPublished: createDefaultThemeConfiguration().published,
    };
    const html = renderToStaticMarkup(
      <ThemeManagerClient
        initialConfig={themeConfig}
        builtInPresets={BUILT_IN_THEME_PRESETS}
      />
    );
    expect(html).toContain("Publish Live");
    expect(html).toContain("Save Draft");
    expect(html).toContain("Rollback Published");
    // Phase 25: Shopify-style global button colour pickers are intentionally exposed,
    // but only inside the dedicated Buttons panel.
    expect(html).toContain('id="theme-buttons"');
    expect(html.slice(0, html.indexOf('id="theme-buttons"'))).not.toContain('type="color"');
  });

  it("6. initializes published PageDocument SEO via PUT /api/admin/seo on unseeded static inner pages and 404s unknown slugs", async () => {
    const pagesMap = new Map<string, PageDocument>();
    vi.spyOn(db, "getPageBySlug").mockImplementation(async (slug) => {
      const hit = pagesMap.get(slug);
      return hit ? structuredClone(hit) : null;
    });
    vi.spyOn(db, "savePage").mockImplementation(async (doc) => {
      pagesMap.set(doc.slug, structuredClone(doc));
      return structuredClone(doc);
    });

    const okRes = await putSeo(
      new Request("http://localhost:3000/api/admin/seo", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: "page_seo",
          pageSeo: {
            pageSlug: "solutions",
            seoTitle: "Industry Workflow Playbooks",
            seoDescription: "Custom industry solutions meta description.",
            noIndex: false,
          },
        }),
      })
    );
    expect(okRes.status).toBe(200);
    expect(pagesMap.get("solutions")?.status).toBe("published");
    expect(pagesMap.get("solutions")?.seo.seoTitle).toBe(
      "Industry Workflow Playbooks"
    );

    const unknownRes = await putSeo(
      new Request("http://localhost:3000/api/admin/seo", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: "page_seo",
          pageSeo: {
            pageSlug: "non-existent-random-slug-xyz",
            seoTitle: "Should 404",
          },
        }),
      })
    );
    expect(unknownRes.status).toBe(404);
  });
});
