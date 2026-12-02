import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  normalizeHeroCanvasConfig,
  normalizeHeroMediaUrl,
} from "@/types/hero-canvas";
import { PinnedHero } from "@/components/sections/PinnedHero";
import {
  buildThemeCssVariables,
  sanitizeDesignSystemTokens,
} from "@/features/themes/color-utils";
import { createDefaultThemeConfiguration } from "@/features/themes/presets";
import { PUT as putTheme } from "@/app/api/admin/theme/route";
import { PUT as putPage } from "@/app/api/admin/pages/route";
import { requireAdminApiAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";
import type { ThemeConfiguration } from "@/types/theme";

vi.mock("@/components/animations/InteractiveGlobeCanvas", () => ({
  InteractiveGlobeCanvas: () => <div data-globe="" />,
}));
vi.mock("@/lib/auth/server", () => ({ requireAdminApiAuth: vi.fn() }));
vi.mock("@/lib/auth/rbac", () => ({ hasPermission: vi.fn(() => true) }));
vi.mock("@/lib/cache/public-cache", () => ({
  revalidateAllPublicContent: vi.fn(),
}));
afterEach(() => vi.restoreAllMocks());

const req = (data: unknown) =>
  new Request("http://localhost/api/admin/theme", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data),
  });

describe("Home hero admin controls (globe-free)", () => {
  it("keeps defaults unchanged and validates only safe decorative URLs", () => {
    expect(normalizeHeroCanvasConfig({}).showHeroMedia).toBe(true);
    for (const value of [
      "javascript:alert(1)",
      "//evil.example/a",
      "http://example.com/a",
      "https://user:pass@example.com/a",
      "/\\evil.example/a",
      "data:image/svg+xml,x",
      "/image with space.jpg",
    ]) {
      expect(normalizeHeroMediaUrl(value)).toBeNull();
    }
    expect(normalizeHeroMediaUrl("/images/own.png")).toBe("/images/own.png");
    expect(normalizeHeroMediaUrl("https://images.example/own.jpg")).toBe(
      "https://images.example/own.jpg"
    );
    expect(
      normalizeHeroCanvasConfig({ heroMediaUrl: "javascript:x" }).heroMediaUrl
    ).toBe("");
  });

  it("renders optional imagery as decorative while keeping globe removed and links intact", () => {
    let html = renderToStaticMarkup(
      <PinnedHero
        heroCanvas={{ heroMediaUrl: "/images/own.png" }}
        primaryCtaLabel="Call"
        primaryCtaHref="/contact"
      />
    );
    expect(html).toContain("/images/own.png");
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain("data-globe");
    expect(html).toContain('href="/contact"');

    html = renderToStaticMarkup(
      <PinnedHero heroCanvas={{ showHeroMedia: false }} />
    );
    expect(html).not.toContain("neuros-hero-media-wide");
  });

  it("keeps custom hero art in draft without publishing", async () => {
    const existing = {
      id: "home",
      slug: "home",
      title: "Home",
      status: "published",
      sections: [
        {
          id: "old",
          type: "hero",
          title: "Published",
          isVisible: true,
          order: 1,
          config: {},
        },
      ],
      draftSections: [],
      seo: {},
      scheduledFor: null,
    };
    vi.mocked(requireAdminApiAuth).mockResolvedValue({
      ok: true,
      user: {
        id: "admin",
        name: "Admin",
        email: "x@example.invalid",
        role: "SUPER_ADMIN",
      },
      settings: { rolePolicies: {} },
    } as never);
    vi.spyOn(db, "getPageBySlug").mockResolvedValue(existing as never);
    const save = vi.spyOn(db, "savePage").mockImplementation(async (p) => p);
    vi.spyOn(db, "recordAuditLog").mockResolvedValue(undefined as never);

    const section = {
      id: "hero",
      type: "hero",
      title: "Draft",
      isVisible: true,
      order: 1,
      config: {
        heroCanvas: { heroMediaUrl: "/images/own.png", showHeroMedia: false },
      },
    };
    const response = await putPage(
      req({ slug: "home", title: "Home", publish: false, sections: [section] })
    );
    expect(response.status).toBe(200);
    const saved = save.mock.calls[0][0];
    expect(saved.sections).toEqual(existing.sections);
    expect(saved.draftSections[0].config?.heroCanvas).toMatchObject({
      heroMediaUrl: "/images/own.png",
      showHeroMedia: false,
    });
  });

  it("accepts responsive hero size draft, publishes explicitly, rejects invalid input", async () => {
    let stored = createDefaultThemeConfiguration();
    vi.mocked(requireAdminApiAuth).mockResolvedValue({
      ok: true,
      user: { id: "admin", role: "SUPER_ADMIN" },
    } as never);
    vi.spyOn(db, "getThemeConfig").mockImplementation(async () =>
      structuredClone(stored)
    );
    const save = vi.spyOn(db, "saveThemeConfig").mockImplementation(async (v) => {
      stored = structuredClone(v);
      return v;
    });
    vi.spyOn(db, "recordAuditLog").mockResolvedValue(undefined as never);

    const initial = buildThemeCssVariables(stored);
    const sizes = {
      heroTitleSizeMobile: "compact",
      heroTitleSizeTablet: "medium",
      heroTitleSizeDesktop: "referenceTablet",
    };
    const payload = (
      c: ThemeConfiguration,
      publish: boolean,
      design: Record<string, unknown>
    ) => ({
      defaultMode: c.defaultMode,
      activePresetId: c.activePresetId,
      designSystem: { ...c.designSystem, ...design },
      light: c.draft.light,
      dark: c.draft.dark,
      overrides: {},
      publish,
    });

    expect((await putTheme(req(payload(stored, false, sizes)))).status).toBe(
      200
    );
    expect(buildThemeCssVariables(stored)).toBe(initial);
    expect(
      buildThemeCssVariables({
        published: stored.draft,
        designSystem: stored.designSystem,
      })
    ).toContain("--of-hero-title-size-mobile: 2.25rem;");

    expect((await putTheme(req(payload(stored, true, sizes)))).status).toBe(
      200
    );
    expect(buildThemeCssVariables(stored)).toContain(
      "--of-hero-title-size-desktop: 3.75rem;"
    );

    const count = save.mock.calls.length;
    expect(
      (
        await putTheme(
          req(payload(stored, true, { heroTitleSizeMobile: "1000rem" }))
        )
      ).status
    ).toBe(400);
    expect(save.mock.calls.length).toBe(count);
    expect(
      sanitizeDesignSystemTokens({ heroTitleSizeMobile: "hacked" as never })
        .heroTitleSizeMobile
    ).toBeUndefined();
  });
});
