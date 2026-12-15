import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PageDocument, SiteSettings } from "@/types/content";
import type { ThemeConfiguration } from "@/types/theme";

vi.mock("@/lib/auth/server", () => ({
  requireAdminApiAuth: vi.fn(),
}));
vi.mock("@/lib/cache/public-cache", () => ({
  getCachedPageBySlug: vi.fn(),
  getCachedBrandAssets: vi.fn(),
  getCachedCardMotion: vi.fn(async () => ({})),
  getCachedPublishedServices: vi.fn(async () => []),
  getCachedPublishedTeamMembers: vi.fn(async () => []),
  getCachedSiteSettings: vi.fn(),
  getCachedThemeConfig: vi.fn(),
  revalidateAllPublicContent: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/contact",
}));

import { requireAdminApiAuth } from "@/lib/auth/server";
import {
  getCachedBrandAssets,
  getCachedPageBySlug,
  getCachedSiteSettings,
  getCachedThemeConfig,
} from "@/lib/cache/public-cache";
import { db } from "@/lib/database";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";
import { CARD_EFFECTS, normalizeCardMotion } from "@/features/card-motion/config";
import {
  POST as themePost,
  PUT as themePut,
} from "@/app/api/admin/theme/route";
import { PUT as pagesPut } from "@/app/api/admin/pages/route";
import { PUT as settingsPut } from "@/app/api/admin/settings/route";
import { PUT as cardMotionPut } from "@/app/api/admin/card-motion/route";
import { buildThemeCssVariables } from "@/features/themes/color-utils";
import { createDefaultThemeConfiguration } from "@/features/themes/presets";
import WebsiteLayout from "@/app/(website)/layout";
import { Footer } from "@/components/layout/Footer";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageConversionBanner } from "@/components/sections/PageConversionBanner";

const sampleBrand = createInitialSeedSnapshot().brandAssets;

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Montolab Phase 4 — End-to-End Admin Control-to-Component Matrix & Release Readiness", () => {
  it("1. Theme Studio: draft isolation -> publish -> custom SSR variables + WebsiteLayout custom palette mode -> rollback", async () => {
    let storedTheme: ThemeConfiguration = createDefaultThemeConfiguration();
    storedTheme.updatedBy = "system";

    const seed = createInitialSeedSnapshot();
    vi.mocked(requireAdminApiAuth).mockResolvedValue({
      ok: true,
      user: {
        id: "admin_1",
        name: "Ahmed Ansari",
        email: "admin@montolab.test",
        role: "SUPER_ADMIN",
      },
      settings: seed.siteSettings,
    } as never);
    vi.spyOn(db, "getThemeConfig").mockImplementation(async () =>
      structuredClone(storedTheme)
    );
    vi.spyOn(db, "saveThemeConfig").mockImplementation(async (next) => {
      storedTheme = structuredClone(next);
      return structuredClone(next);
    });
    vi.spyOn(db, "recordAuditLog").mockResolvedValue(undefined as never);
    vi.spyOn(db, "getCardMotion").mockResolvedValue(
      normalizeCardMotion(undefined)
    );
    vi.mocked(getCachedBrandAssets).mockResolvedValue(sampleBrand);
    vi.mocked(getCachedSiteSettings).mockResolvedValue(seed.siteSettings);
    vi.mocked(getCachedThemeConfig).mockImplementation(async () =>
      structuredClone(storedTheme)
    );

    // Initial out-of-the-box system palette uses Montolab default mode
    const initialShellHtml = renderToStaticMarkup(
      await WebsiteLayout({ children: <div>Child</div> })
    );
    expect(initialShellHtml).toContain('data-mt-palette="default"');
    const baselineCss = buildThemeCssVariables(storedTheme);

    // Draft edit: must NOT leak into public CSS or flip WebsiteLayout palette mode
    const customLight = structuredClone(storedTheme.draft.light);
    customLight.colors.primary = "#0F766E";
    const draftRes = await themePut(
      new Request("http://localhost/api/admin/theme", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          defaultMode: "light",
          activePresetId: storedTheme.activePresetId,
          designSystem: {
            ...storedTheme.designSystem,
            animationIntensity: "minimal",
          },
          light: customLight,
          dark: storedTheme.draft.dark,
          overrides: {},
          publish: false,
        }),
      })
    );
    expect(draftRes.status).toBe(200);
    expect(buildThemeCssVariables(storedTheme)).toEqual(baselineCss);

    // Publish edit: updates public CSS + switches WebsiteLayout to data-mt-palette="custom"
    const pubRes = await themePut(
      new Request("http://localhost/api/admin/theme", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          defaultMode: "light",
          activePresetId: storedTheme.activePresetId,
          designSystem: {
            ...storedTheme.designSystem,
            animationIntensity: "minimal",
          },
          light: customLight,
          dark: storedTheme.draft.dark,
          overrides: {},
          publish: true,
        }),
      })
    );
    expect(pubRes.status).toBe(200);
    const publishedCss = buildThemeCssVariables(storedTheme);
    expect(publishedCss.toLowerCase()).toContain("#0f766e");
    expect(publishedCss).toContain("--mt-motion-scale: 0;");

    const customShellHtml = renderToStaticMarkup(
      await WebsiteLayout({ children: <div>Child</div> })
    );
    expect(customShellHtml).toContain('data-mt-palette="custom"');

    // Rollback restores prior published colors & motion scale
    const rbRes = await themePost(
      new Request("http://localhost/api/admin/theme", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "rollback" }),
      })
    );
    expect(rbRes.status).toBe(200);
    expect(buildThemeCssVariables(storedTheme)).toEqual(baselineCss);
  });

  it("2. Settings Studio: draft isolation -> publish -> Footer & contact SSR output", async () => {
    const seed = createInitialSeedSnapshot();
    let publishedSettings: SiteSettings = structuredClone(seed.siteSettings);
    let draftSettings: SiteSettings = structuredClone(seed.siteSettings);

    vi.mocked(requireAdminApiAuth).mockImplementation(
      async () =>
        ({
          ok: true,
          user: {
            id: "admin_1",
            name: "Ahmed Ansari",
            email: "admin@montolab.test",
            role: "SUPER_ADMIN",
          },
          settings: structuredClone(publishedSettings),
        }) as never
    );
    vi.spyOn(db, "saveSiteSettingsDraft").mockImplementation(async (next) => {
      draftSettings = structuredClone(next);
      return structuredClone(next);
    });
    vi.spyOn(db, "saveSiteSettings").mockImplementation(async (next) => {
      publishedSettings = structuredClone(next);
      return structuredClone(next);
    });
    vi.spyOn(db, "recordAuditLog").mockResolvedValue(undefined as never);

    // Save draft only -> public Footer stays on seed values
    const draftPayload = {
      ...publishedSettings,
      contactEmail: "draft-only@montolab.com",
      primaryCtaLabel: "Draft Only CTA",
      publish: false,
    };
    const resDraft = await settingsPut(
      new Request("http://localhost/api/admin/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(draftPayload),
      })
    );
    expect(resDraft.status).toBe(200);
    expect(draftSettings.primaryCtaLabel).toBe("Draft Only CTA");
    const prePubFooter = renderToStaticMarkup(
      <Footer brand={sampleBrand} settings={publishedSettings} />
    );
    expect(prePubFooter).not.toContain("Draft Only CTA");
    expect(prePubFooter).not.toContain("draft-only@montolab.com");

    // Publish -> public Footer renders updated CTA and contact email
    const resPub = await settingsPut(
      new Request("http://localhost/api/admin/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...draftPayload,
          contactEmail: "team@montolab.com",
          primaryCtaLabel: "Book Principal Review",
          publish: true,
        }),
      })
    );
    expect(resPub.status).toBe(200);
    const postPubFooter = renderToStaticMarkup(
      <Footer brand={sampleBrand} settings={publishedSettings} />
    );
    expect(postPubFooter).toContain("Book Principal Review");
    expect(postPubFooter).toContain("team@montolab.com");
  });

  it("3. Pages Studio & VE Hooks: draft isolation -> publish -> PageHeader & PageConversionBanner SSR + VE data attributes", async () => {
    let storedPage: PageDocument | null = null;
    const seed = createInitialSeedSnapshot();

    vi.mocked(requireAdminApiAuth).mockResolvedValue({
      ok: true,
      user: {
        id: "admin_1",
        name: "Ahmed Ansari",
        email: "admin@montolab.test",
        role: "SUPER_ADMIN",
      },
      settings: seed.siteSettings,
    } as never);
    vi.spyOn(db, "getPageBySlug").mockImplementation(async () =>
      storedPage ? structuredClone(storedPage) : null
    );
    vi.spyOn(db, "savePage").mockImplementation(async (doc) => {
      storedPage = structuredClone(doc);
      return structuredClone(doc);
    });
    vi.spyOn(db, "recordAuditLog").mockResolvedValue(undefined as never);
    vi.mocked(getCachedPageBySlug).mockImplementation(async () =>
      storedPage ? structuredClone(storedPage) : null
    );

    // Seed an initial published page
    await pagesPut(
      new Request("http://localhost/api/admin/pages", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug: "services",
          title: "Services",
          publish: true,
          sections: [
            {
              id: "sec_services_hero",
              type: "hero",
              title: "Initial Services Title",
              subtitle: "Initial Subtitle",
              isVisible: true,
              order: 1,
              config: {
                bannerVariant: "image",
                badgeLabel: "Live Badge",
                watermarkLabel: "Services",
              },
            },
            {
              id: "sec_services_cta",
              type: "cta_banner",
              title: "Initial Closing CTA",
              subtitle: "Closing Lead",
              isVisible: true,
              order: 2,
              config: { ctaLabel: "Scope Workflow", ctaHref: "/contact" },
            },
          ],
        }),
      })
    );

    // Save unpublished draft -> must NOT leak to public PageHeader
    await pagesPut(
      new Request("http://localhost/api/admin/pages", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug: "services",
          title: "Services",
          publish: false,
          sections: [
            {
              id: "sec_services_hero",
              type: "hero",
              title: "Unpublished Draft Secret Title",
              subtitle: "Draft Subtitle",
              isVisible: true,
              order: 1,
              config: {
                bannerVariant: "editorial",
                badgeLabel: "Draft Badge",
                watermarkLabel: "DraftMark",
              },
            },
          ],
        }),
      })
    );

    const draftCheckHtml = renderToStaticMarkup(
      await PageHeader({
        pageSlug: "services",
        variant: "image",
        breadcrumbs: [{ label: "Services" }],
        badge: "Fallback",
        title: "Fallback",
        description: "Fallback",
      })
    );
    expect(draftCheckHtml).toContain("Initial Services Title");
    expect(draftCheckHtml).not.toContain("Unpublished Draft Secret Title");
    expect(draftCheckHtml).toContain('data-default-banner-variant="image"');
    expect(draftCheckHtml).toContain("data-ve-watermark=");
    expect(draftCheckHtml).toContain("data-ve-badge=");

    // Now publish the editorial banner + ordered rich_text + closing CTA
    await pagesPut(
      new Request("http://localhost/api/admin/pages", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug: "services",
          title: "Services",
          publish: true,
          sections: [
            {
              id: "sec_services_hero",
              type: "hero",
              title: "Published Editorial Services",
              subtitle: "Updated Subtitle",
              isVisible: true,
              order: 1,
              config: {
                bannerVariant: "editorial",
                badgeLabel: "Updated Practice",
                watermarkLabel: "Catalog",
                ctaLabel: "Explore Catalog",
                ctaHref: "/demos",
              },
            },
            {
              id: "sec_services_rt",
              type: "rich_text",
              title: "Delivery SLA Note",
              subtitle: "Included on every scope",
              isVisible: true,
              order: 2,
              config: {
                markdown: "Every deployment includes staging validation.",
                ctaLabel: "Read Process",
                ctaHref: "/how-it-works",
              },
            },
            {
              id: "sec_services_cta",
              type: "cta_banner",
              title: "Ready to Scope?",
              subtitle: "One business day turnaround.",
              isVisible: true,
              order: 3,
              config: { ctaLabel: "Start Review", ctaHref: "/contact" },
            },
          ],
        }),
      })
    );

    const pubHeaderHtml = renderToStaticMarkup(
      await PageHeader({
        pageSlug: "services",
        variant: "image",
        breadcrumbs: [{ label: "Services" }],
        badge: "Fallback",
        title: "Fallback",
        description: "Fallback",
      })
    );
    expect(pubHeaderHtml).toContain(
      "mt-inner-header-editorial mt-light-surface"
    );
    expect(pubHeaderHtml).toContain("Updated Practice");
    expect(pubHeaderHtml).toContain(">Catalog<");
    expect(pubHeaderHtml).toContain("Explore Catalog");

    const pubBannerHtml = renderToStaticMarkup(
      await PageConversionBanner({
        pageSlug: "services",
        title: "Fallback CTA",
        description: "Fallback Desc",
        primaryLabel: "Fallback",
        primaryHref: "/contact",
      })
    );
    expect(pubBannerHtml).toContain("Delivery SLA Note");
    expect(pubBannerHtml).toContain("Ready to Scope?");
    expect(pubBannerHtml).toContain("Start Review");
    expect(pubBannerHtml).toContain("data-ve-cta-slot=");
  });

  it("4. Card Motion Studio: draft vs publish isolation -> CardMotionRuntime output", async () => {
    const seed = createInitialSeedSnapshot();
    let liveMotion = normalizeCardMotion(undefined);
    let draftMotion = structuredClone(liveMotion);

    vi.mocked(requireAdminApiAuth).mockResolvedValue({
      ok: true,
      user: {
        id: "admin_1",
        name: "Ahmed Ansari",
        email: "admin@montolab.test",
        role: "SUPER_ADMIN",
      },
      settings: seed.siteSettings,
    } as never);
    vi.spyOn(db, "getCardMotion").mockImplementation(async () =>
      structuredClone(liveMotion)
    );
    vi.spyOn(db, "getCardMotionDraft").mockImplementation(async () =>
      structuredClone(draftMotion)
    );
    vi.spyOn(db, "saveCardMotionDraft").mockImplementation(async (next, rev) => {
      if (draftMotion.revision !== rev) return false;
      draftMotion = structuredClone(next);
      return true;
    });
    vi.spyOn(db, "saveCardMotion").mockImplementation(async (next, rev) => {
      if (liveMotion.revision !== rev) return false;
      liveMotion = structuredClone(next);
      return true;
    });
    vi.spyOn(db, "recordAuditLog").mockResolvedValue(undefined as never);

    const effectChoice = CARD_EFFECTS[0];
    // Draft change
    const draftRes = await cardMotionPut(
      new Request("http://localhost/api/admin/card-motion", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          enabled: false,
          defaultEffect: effectChoice,
          durationMs: 320,
          overrides: {},
          revision: draftMotion.revision,
          publish: false,
        }),
      })
    );
    expect(draftRes.status).toBe(200);
    expect(liveMotion.enabled).toBe(true);

    // Publish change
    const pubRes = await cardMotionPut(
      new Request("http://localhost/api/admin/card-motion", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          enabled: true,
          defaultEffect: effectChoice,
          durationMs: 320,
          overrides: {},
          revision: draftMotion.revision,
          publish: true,
        }),
      })
    );
    expect(pubRes.status).toBe(200);
    const normalizedLive = normalizeCardMotion(liveMotion);
    expect(normalizedLive.durationMs).toBe(320);
    expect(normalizedLive.defaultEffect).toBe(effectChoice);

    // Concurrent stale-revision write is rejected with 409
    const staleRes = await cardMotionPut(
      new Request("http://localhost/api/admin/card-motion", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          enabled: true,
          defaultEffect: effectChoice,
          durationMs: 400,
          overrides: {},
          revision: "00000000-0000-0000-0000-000000000000",
          publish: true,
        }),
      })
    );
    expect(staleRes.status).toBe(409);
  });

  it("5. VisualEditorCanvasBridge & Production Preflight CLI pass cleanly", () => {
    const bridgeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        "src/components/visual-editor/VisualEditorCanvasBridge.tsx"
      ),
      "utf8"
    );
    expect(bridgeSrc).toContain("syncInnerPageSectionDom");
    expect(bridgeSrc).toContain('setAttribute("data-mt-palette", "custom")');

    const preflightOut = execFileSync(
      process.execPath,
      [path.join(process.cwd(), "scripts/preflight-check.mjs")],
      { cwd: process.cwd(), encoding: "utf8", env: { ...process.env, NODE_ENV: "test" } }
    );
    expect(preflightOut).toContain("0 failed");
  });
});
