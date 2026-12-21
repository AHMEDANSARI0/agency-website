import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { PageDocument, ServiceItem } from "@/types/content";
import {
  PAGE_LABEL_GROUPS,
  PAGE_LABEL_HREF_KEYS,
  PAGE_LABEL_TEXT_LIMITS,
  fillLabel,
  resolvePageLabels,
} from "@/features/pages/page-labels";
import { EXTRA_ASSET_KEYS, EXTRA_TEXT_LIMITS } from "@/features/pages/inner-page-extras";
import { sanitizeExtraSectionConfig } from "@/lib/pages/section-config-extras";
import { getServiceConversionBlueprint } from "@/features/services/blueprint";
import {
  serviceDetailFormToPayload,
  serviceDetailToForm,
} from "@/features/admin/cms/service-detail-form";
import { servicePayloadSchema } from "@/features/admin/cms/cms-payload-schemas";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";
import { SimpleContactForm } from "@/components/sections/SimpleContactForm";
import { PageLabelsControls } from "@/features/admin/page-builder/PageLabelsControls";
import { readRouteSource } from "./helpers/inner-route-source";

delete process.env.DATABASE_URL;

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");

function pageWithHero(slug: string, config: Record<string, unknown>): PageDocument {
  return {
    id: `page_${slug}`,
    slug,
    title: slug,
    status: "published",
    sections: [
      { id: "h", type: "hero", title: "", subtitle: "", isVisible: true, order: 0, config },
    ],
  } as unknown as PageDocument;
}

describe("Phase 22 — editable Blog / Contact / Services pages", () => {
  it("defaults equal the old fixed texts, so nothing changes before editing", () => {
    const blog = resolvePageLabels(null, "blog");
    expect(blog.blogRssLabel).toBe("Subscribe via RSS");
    expect(blog.postBackLabel).toBe("Back to all insights");
    expect(blog.postBannerTitle).toBe("Ready to turn manual processes into reliable infrastructure?");
    const contact = resolvePageLabels(null, "contact");
    expect(contact.formNamePlaceholder).toBe("Full name");
    expect(contact.formAgainLabel).toBe("Send another message");
    const svc = resolvePageLabels(null, "services");
    expect(svc.svcSpecLabel).toBe("Full Specification");
    expect(svc.sdCallLabel).toBe("Book a Free Discovery Call");
    expect(fillLabel(svc.sdFaqTitle, { service: "X" })).toBe("Common Questions About X");
    expect(fillLabel(svc.sdAllLabel, { count: 8 })).toBe("All 8 Services");
  });

  it("owner values win and blanks fall back", () => {
    const doc = pageWithHero("services", { sdCallLabel: "  Talk to us ", sdS1Title: "   " });
    const L = resolvePageLabels(doc, "services");
    expect(L.sdCallLabel).toBe("Talk to us");
    expect(L.sdS1Title).toBe("The Business Problem We Eliminate");
    const draft = { ...doc, status: "draft" } as PageDocument;
    expect(resolvePageLabels(draft, "services").sdCallLabel).toBe("Book a Free Discovery Call");
  });

  it("every label key is sanitized server-side (text limits + safe links)", () => {
    for (const groups of Object.values(PAGE_LABEL_GROUPS)) {
      for (const f of groups.flatMap((g) => g.fields)) {
        if (f.href) expect(EXTRA_ASSET_KEYS).toContain(f.key);
        else expect(EXTRA_TEXT_LIMITS[f.key]).toBe(f.max);
      }
    }
    expect(Object.keys(PAGE_LABEL_TEXT_LIMITS).length).toBeGreaterThan(50);
    expect(PAGE_LABEL_HREF_KEYS).toEqual(expect.arrayContaining(["postCtaSecondaryHref", "svcScopesHref", "svcDemoHref"]));
    expect(new Set(PAGE_LABEL_HREF_KEYS).size).toBe(PAGE_LABEL_HREF_KEYS.length);
    const out = sanitizeExtraSectionConfig(
      {
        sdCallLabel: "<b>Call</b> now",
        blogRssLabel: "x".repeat(500),
        svcDemoHref: "javascript:alert(1)",
        postCtaSecondaryHref: "/demos",
        hideHeaderButtons: true,
      },
      (v) => (typeof v === "string" && v.startsWith("/") ? v : undefined)
    );
    expect(String(out.sdCallLabel)).not.toContain("<");
    expect(String(out.blogRssLabel).length).toBeLessThanOrEqual(60);
    expect(out.svcDemoHref).toBeUndefined();
    expect(out.postCtaSecondaryHref).toBe("/demos");
    expect(out.hideHeaderButtons).toBe(true);
  });

  it("public pages no longer hardcode the template texts", () => {
    const detail = read("src/app/(website)/services/[slug]/page.tsx");
    for (const s of ["Book a Free Discovery Call", "All 8 Services", "Proposed Montolab Architecture", "Kept Human-Approved"]) {
      expect(detail).not.toContain(s);
    }
    expect(detail).toContain('resolvePageLabels(servicesPageDoc, "services")');
    const post = read("src/app/(website)/blog/[slug]/page.tsx");
    for (const s of ["Back to all insights", "On This Page", "Further Engineering Reading", "Try Interactive Demos"]) {
      expect(post).not.toContain(s);
    }
    expect(readRouteSource("src/app/(website)/blog/page.tsx")).not.toContain("Subscribe via RSS");
    expect(readRouteSource("src/app/(website)/services/page.tsx")).not.toContain("View Engagement Scopes");
    expect(read("src/components/sections/BlogFilterList.tsx")).not.toContain("No articles matched your filter.");
    expect(read("src/components/ui/PageHeader.tsx")).toContain("hideHeaderButtons");
  });

  it("contact form placeholders are editable", () => {
    const html = renderToStaticMarkup(
      <SimpleContactForm
        title="T"
        subtitle=""
        buttonLabel="Send"
        successMessage="ok"
        consentNote="I agree"
        labels={{ name: "Aapka naam", privacy: "Privacy" }}
      />
    );
    expect(html).toContain('placeholder="Aapka naam"');
    expect(html).toContain('placeholder="Email"');
    expect(html).toContain(">Privacy</a>");
  });

  it("admin shows a Page texts panel for blog, contact and services only", () => {
    const html = renderToStaticMarkup(
      <PageLabelsControls pageSlug="services" config={{ sdCallLabel: "Hi" }} onChange={() => undefined} />
    );
    expect(html).toContain("Page texts");
    expect(html).toContain("Every service detail page");
    expect(html).toContain('value="Hi"');
    expect(renderToStaticMarkup(<PageLabelsControls pageSlug="about" config={{}} onChange={() => undefined} />)).toBe("");
    expect(read("src/features/admin/page-builder/SectionInlineEditor.tsx")).toContain("<PageLabelsControls");
  });

  it("per-service detail content round-trips through the CMS form and overrides the blueprint", () => {
    const svc = createInitialSeedSnapshot().services[0] as ServiceItem;
    const form = serviceDetailToForm(svc);
    const payload = serviceDetailFormToPayload(form);
    expect(payload.processSteps).toEqual(svc.processSteps);
    expect(payload.useCases).toEqual(svc.useCases);
    expect(payload.faqs).toEqual(svc.faqs);
    const before = getServiceConversionBlueprint(svc);
    const same = getServiceConversionBlueprint({ ...svc, detail: payload.detail });
    expect(same.whatGetsAutomated).toEqual(before.whatGetsAutomated);
    expect(same.integrations).toEqual(before.integrations);
    expect(same.demo).toEqual(before.demo);

    const edited = serviceDetailFormToPayload({
      ...form,
      outcomeHeadline: "New headline",
      integrationsText: "CRM: HubSpot, Zoho",
      demoCtaLabel: "Open demo",
    });
    const bp = getServiceConversionBlueprint({ ...svc, detail: edited.detail });
    expect(bp.outcomeHeadline).toBe("New headline");
    expect(bp.integrations).toEqual([{ category: "CRM", tools: ["HubSpot", "Zoho"] }]);
    expect(bp.demo.ctaLabel).toBe("Open demo");
    expect(bp.demo.tabId).toBe(before.demo.tabId);
  });

  it("service payload schema accepts the new optional fields", () => {
    const svc = createInitialSeedSnapshot().services[0] as ServiceItem;
    const base = {
      entity: "service",
      slug: svc.slug,
      title: svc.title,
      categorySlug: svc.categorySlug,
      categoryName: svc.categoryName,
      isFlagshipPriority: svc.isFlagshipPriority,
      badgeLabel: svc.badgeLabel,
      shortSummary: svc.shortSummary,
      problemStatement: svc.problemStatement,
      solutionOverview: svc.solutionOverview,
      benefits: svc.benefits,
      ctaLabel: svc.ctaLabel,
      ctaHref: svc.ctaHref,
      order: 1,
      status: "draft",
    };
    expect(servicePayloadSchema.safeParse(base).success).toBe(true);
    expect(
      servicePayloadSchema.safeParse({ ...base, ...serviceDetailFormToPayload(serviceDetailToForm(svc)) }).success
    ).toBe(true);
    expect(read("src/features/admin/cms/ServiceEditorPanel.tsx")).toContain("<ServiceDetailFields");
  });
});

describe("Phase 22.1 — hidden page header keeps exactly one h1", () => {
  it("every inner page renders the fallback title next to its header", () => {
    const pages = [
      "about", "blog", "case-studies", "contact", "cookie-policy", "demos", "faq",
      "how-it-works", "pricing", "privacy-policy", "services", "solutions", "team", "terms-of-service",
    ];
    for (const slug of pages) {
      const src = readRouteSource(`src/app/(website)/${slug}/page.tsx`);
      // Phase 37: the shared InnerPageView renders the hidden-header h1 for every inner page.
      expect(src, slug).toContain("<InnerPageView");
      expect(src, slug).toContain("<HiddenHeaderTitle pageDoc={pageDoc} />");
      expect(src, slug).toContain(`pageSlug: "${slug}"`);
    }
  });

  it("renders a visually hidden h1 only when the live header is hidden", async () => {
    const cache = await import("@/lib/cache/public-cache");
    const { PageHeaderFallbackTitle } = await import("@/components/ui/PageHeader");
    const spy = vi.spyOn(cache, "getCachedPageBySlug");
    spy.mockResolvedValueOnce(pageWithHeroVisible("contact", false));
    const hiddenHtml = renderToStaticMarkup(
      (await PageHeaderFallbackTitle({ pageSlug: "contact" })) as React.ReactElement
    );
    expect(hiddenHtml).toBe('<h1 class="sr-only" data-page-header-hidden="">Contact Montolab</h1>');
    spy.mockResolvedValueOnce(pageWithHeroVisible("contact", true));
    expect(await PageHeaderFallbackTitle({ pageSlug: "contact" })).toBeNull();
    spy.mockResolvedValueOnce(null);
    expect(await PageHeaderFallbackTitle({ pageSlug: "contact" })).toBeNull();
    spy.mockRestore();
  });
});

function pageWithHeroVisible(slug: string, isVisible: boolean): PageDocument {
  const doc = pageWithHero(slug, {});
  return {
    ...doc,
    title: "Contact",
    sections: doc.sections.map((s) => ({ ...s, title: "Contact Montolab", isVisible })),
  } as PageDocument;
}
