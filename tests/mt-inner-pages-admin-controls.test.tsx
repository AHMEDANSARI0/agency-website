import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PageDocument } from "@/types/content";

vi.mock("@/lib/cache/public-cache", () => ({
  getCachedPageBySlug: vi.fn(),
  getCachedSiteSettings: vi.fn(),
  getCachedPublishedServices: vi.fn(),
  getCachedServicePillars: vi.fn(),
  getCachedPublishedFaqs: vi.fn(),
  getCachedPublishedCaseStudies: vi.fn(),
  getCachedPublishedTeamMembers: vi.fn(),
  revalidateAllPublicContent: vi.fn(),
}));
vi.mock("@/lib/auth/server", () => ({
  requireAdminApiAuth: vi.fn(),
}));
vi.mock("@/lib/security/rate-limit", () => ({
  extractClientIp: () => "127.0.0.1",
}));

import { getCachedPageBySlug } from "@/lib/cache/public-cache";
import { requireAdminApiAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";
import { PUT } from "@/app/api/admin/pages/route";
import { PageHeader } from "@/components/ui/PageHeader";
import { resolveInnerPageCopy } from "@/features/pages/inner-page-defaults";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Inner Pages Full Admin Control & 2-Row Navbar Clearance", () => {
  it("resolves default and Admin-overridden inner page sections and cards without hardcoding", () => {
    const defaults = resolveInnerPageCopy(null, "about", {
      companyName: "Montolab",
      founderName: "Ahmed Ansari",
    });
    expect(defaults.innerCards).toHaveLength(4);
    expect(defaults.cardTitle).toBe("Why Montolab Exists");

    const customDoc: PageDocument = {
      id: "page_about",
      slug: "about",
      title: "About",
      status: "published",
      scheduledFor: null,
      draftSections: [],
      seo: {},
      updatedAt: "2026-11-22T00:00:00.000Z",
      sections: [
        {
          id: "sec_about_hero",
          type: "hero",
          title: "Custom About Hero",
          subtitle: "Custom Subtitle",
          isVisible: true,
          order: 1,
          config: {
            sectionEyebrow: "/ custom story /",
            sectionHeading: "Custom Editorial Statement",
            accentPhrase: "custom gradient",
            cardTitle: "Custom Mission Card",
            bodyParagraph1: "Admin paragraph one.",
            secondaryHeading: "Custom Accountability Island",
            innerCards: [
              {
                id: "c1",
                tag: "A1",
                title: "Custom Principle One",
                description: "Controlled from Admin Pages Studio.",
              },
            ],
          },
        },
      ],
    };

    const resolved = resolveInnerPageCopy(customDoc, "about");
    expect(resolved.sectionEyebrow).toBe("/ custom story /");
    expect(resolved.sectionHeading).toBe("Custom Editorial Statement");
    expect(resolved.accentPhrase).toBe("custom gradient");
    expect(resolved.cardTitle).toBe("Custom Mission Card");
    expect(resolved.secondaryHeading).toBe("Custom Accountability Island");
    expect(resolved.innerCards).toEqual([
      {
        id: "c1",
        tag: "A1",
        title: "Custom Principle One",
        description: "Controlled from Admin Pages Studio.",
      },
    ]);
  });

  it("renders 2-row Navbar top clearance, custom bannerImageUrl, and secondary CTA in PageHeader", async () => {
    vi.mocked(getCachedPageBySlug).mockResolvedValueOnce({
      id: "page_services",
      slug: "services",
      title: "Services",
      status: "published",
      scheduledFor: null,
      draftSections: [],
      seo: {},
      updatedAt: "2026-11-22T00:00:00.000Z",
      sections: [
        {
          id: "sec_services_hero",
          type: "hero",
          title: "Admin Services Title",
          subtitle: "Admin Services Subtitle",
          isVisible: true,
          order: 1,
          config: {
            bannerVariant: "image",
            bannerImageUrl: "/images/mt-systems-core.jpg",
            ctaLabel: "Primary Admin Action",
            ctaHref: "/contact",
            secondaryCtaLabel: "Secondary Admin Action",
            secondaryCtaHref: "/pricing",
          },
        },
      ],
    } as PageDocument);

    const html = renderToStaticMarkup(
      await PageHeader({
        pageSlug: "services",
        variant: "image",
        breadcrumbs: [{ label: "Services" }],
        title: "Fallback",
        description: "Fallback",
      })
    );

    expect(html).toContain("lg:pt-36");
    expect(html).toContain("/images/mt-systems-core.jpg");
    expect(html).toContain("Primary Admin Action");
    expect(html).toContain("Secondary Admin Action");
    expect(html).toContain('href="/pricing"');
  });

  it("persists innerCards, sectionEyebrow, sectionHeading, and secondaryCtaLabel via PUT /api/admin/pages", async () => {
    let savedDoc: PageDocument | null = null;
    vi.mocked(requireAdminApiAuth).mockResolvedValue({
      ok: true,
      user: {
        id: "u1",
        name: "Admin",
        email: "admin@montolab.com",
        role: "SUPER_ADMIN",
      },
      settings: { rolePolicies: undefined },
    } as never);
    vi.spyOn(db, "getPageBySlug").mockResolvedValue(null);
    vi.spyOn(db, "savePage").mockImplementation(async (doc) => {
      savedDoc = structuredClone(doc);
      return doc;
    });
    vi.spyOn(db, "recordAuditLog").mockResolvedValue(undefined as never);

    const res = await PUT(
      new Request("http://localhost/api/admin/pages", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug: "pricing",
          title: "Pricing",
          publish: true,
          sections: [
            {
              id: "sec_pricing_hero",
              type: "hero",
              title: "Custom Pricing Title",
              subtitle: "Custom Subtitle",
              isVisible: true,
              order: 1,
              config: {
                secondaryCtaLabel: "Try ROI Calculator",
                secondaryCtaHref: "/demos",
                sectionEyebrow: "Custom Scope Rules",
                sectionHeading: "Custom Proposal Factors",
                showBodySection: true,
                showSecondarySection: false,
                innerCards: [
                  {
                    id: "p1",
                    tag: "01",
                    title: "Custom Factor",
                    description: "Custom factor detail.",
                  },
                ],
              },
            },
          ],
        }),
      })
    );

    expect(res.status).toBe(200);
    const persisted = savedDoc as PageDocument | null;
    expect(persisted?.sections[0]?.config).toMatchObject({
      secondaryCtaLabel: "Try ROI Calculator",
      secondaryCtaHref: "/demos",
      sectionEyebrow: "Custom Scope Rules",
      sectionHeading: "Custom Proposal Factors",
      showBodySection: true,
      showSecondarySection: false,
      innerCards: [
        {
          id: "p1",
          tag: "01",
          title: "Custom Factor",
          description: "Custom factor detail.",
        },
      ],
    });
  });
});
