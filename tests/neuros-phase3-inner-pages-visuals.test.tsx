import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BlogPost, CaseStudyItem, PageDocument } from "@/types/content";

vi.mock("@/lib/cache/public-cache", () => ({
  getCachedPageBySlug: vi.fn(),
  revalidateAllPublicContent: vi.fn(),
}));
vi.mock("@/lib/auth/server", () => ({
  requireAdminApiAuth: vi.fn(),
}));

import { getCachedPageBySlug } from "@/lib/cache/public-cache";
import { requireAdminApiAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";
import { PUT } from "@/app/api/admin/pages/route";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageConversionBanner } from "@/components/sections/PageConversionBanner";
import { WorkFilterGrid } from "@/components/sections/WorkFilterGrid";
import { BlogFilterList } from "@/components/sections/BlogFilterList";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Neuros Phase 3 inner pages visual architecture & admin controls", () => {
  it("wraps public website layout in Neuros light editorial surface and keeps PageBuilderClient < 1500 lines", () => {
    const layoutSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/(website)/layout.tsx"),
      "utf8"
    );
    expect(layoutSrc).toContain("neuros-site-shell neuros-light-surface");

    const builderLines = fs
      .readFileSync(
        path.join(process.cwd(), "src/features/admin/PageBuilderClient.tsx"),
        "utf8"
      )
      .split("\n").length;
    expect(builderLines).toBeLessThan(1500);
  });

  it("renders bottom-docked white breadcrumb pill, vertical watermark, and honors Admin bannerVariant/badge/watermark overrides", async () => {
    const doc = {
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
          title: "Published About Headline",
          subtitle: "Published About Lead",
          isVisible: true,
          order: 1,
          config: {
            bannerVariant: "image",
            badgeLabel: "Admin Custom Badge",
            watermarkLabel: "Company",
          },
        },
      ],
    } as unknown as PageDocument;

    vi.mocked(getCachedPageBySlug).mockResolvedValueOnce(doc);

    const view = await PageHeader({
      pageSlug: "about",
      variant: "editorial",
      breadcrumbs: [{ label: "About" }],
      badge: "Default Badge",
      title: "Default Title",
      description: "Default Description",
    });

    const html = renderToStaticMarkup(<>{view}</>);
    expect(html).toContain("neuros-inner-header-image neuros-dark-surface");
    expect(html).toContain("neuros-breadcrumb-dock neuros-light-surface");
    expect(html).toContain(">Company<");
    expect(html).toContain("Admin Custom Badge");
    expect(html).toContain("Published About Headline");
    expect(html).toContain(">Home<");
    expect(html).toContain(">About<");
  });

  it("renders PageConversionBanner as a rounded #1F1F1F dark island", async () => {
    vi.mocked(getCachedPageBySlug).mockResolvedValueOnce(null);
    const view = await PageConversionBanner({
      pageSlug: "services",
      title: "Begin with one high-friction bottleneck",
      description: "Start small and expand with confidence.",
      primaryLabel: "Book Review",
      primaryHref: "/contact",
    });
    const html = renderToStaticMarkup(<>{view}</>);
    expect(html).toContain("neuros-closing-banner neuros-dark-surface");
  });

  it("persists bannerVariant, badgeLabel, and watermarkLabel via PUT /api/admin/pages", async () => {
    let savedDoc: PageDocument | null = null;
    vi.mocked(requireAdminApiAuth).mockResolvedValue({
      ok: true,
      user: {
        id: "u1",
        name: "Admin",
        email: "admin@omniflow.test",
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
          slug: "contact",
          title: "Contact",
          publish: true,
          sections: [
            {
              id: "sec_contact_hero",
              type: "hero",
              title: "Get in Touch",
              subtitle: "Direct principal review",
              isVisible: true,
              order: 1,
              config: {
                bannerVariant: "editorial",
                badgeLabel: "Direct Intake",
                watermarkLabel: "Contacts",
              },
            },
          ],
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(savedDoc).not.toBeNull();
    expect(savedDoc!.sections[0]?.config).toMatchObject({
      bannerVariant: "editorial",
      badgeLabel: "Direct Intake",
      watermarkLabel: "Contacts",
    });
  });

  it("renders dark #1F1F1F portfolio cards in WorkFilterGrid and dated cards in BlogFilterList", () => {
    const sampleStudy = {
      id: "cs_1",
      slug: "lead-router",
      title: "Inbound Lead Router",
      industry: "B2B Services",
      businessType: "Consultancy",
      workType: "internal_experiment",
      problemSummary: "Slow manual lead triage.",
      proposedAutomation: "Deterministic scoring + CRM sync.",
      manualWorkflowBefore: ["Manual copy-paste"],
      automatedWorkflowAfter: [
        "Webhook validation",
        "CRM enrichment",
        "Owner Slack brief",
      ],
      humanCheckpoints: ["Quote sign-off"],
      expectedImpactSummary: "Zero dropped leads.",
      technologiesUsed: ["Next.js", "PostgreSQL"],
      relatedServiceSlugs: [],
      projectDuration: "2 weeks",
      isPublished: true,
    } as unknown as CaseStudyItem;

    const workHtml = renderToStaticMarkup(
      <WorkFilterGrid items={[sampleStudy]} />
    );
    expect(workHtml).toContain("neuros-portfolio-card neuros-dark-surface");
    expect(workHtml).toContain("/Next.js/");
    expect(workHtml).toContain("Inspect Blueprint");

    const emptyWorkHtml = renderToStaticMarkup(<WorkFilterGrid items={[]} />);
    expect(emptyWorkHtml).toContain(
      "No items currently published in this category."
    );

    const samplePost = {
      id: "post_1",
      slug: "workflow-guardrails",
      title: "Designing Deterministic AI Guardrails",
      excerpt: "How to separate strict business logic from LLM prompts.",
      contentMarkdown: "Body",
      category: "Architecture",
      tags: ["guardrails"],
      authorName: "Ahmed Ansari",
      readingTimeMinutes: 5,
      publishedAt: "2026-11-15T00:00:00.000Z",
      isPublished: true,
    } as unknown as BlogPost;

    const blogHtml = renderToStaticMarkup(
      <BlogFilterList posts={[samplePost]} />
    );
    expect(blogHtml).toContain("neuros-blog-index-card");
    expect(blogHtml).toContain(">15<");
    expect(blogHtml).toContain("/ Architecture /");
  });
});
