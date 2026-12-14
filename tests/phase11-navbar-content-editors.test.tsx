import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { BlogPost, NavItem, PageDocument, SiteSettings } from "@/types/content";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";
import {
  linkTargetProps,
  resolveDropdownChildren,
  selectVisibleHeaderLinks,
  splitHeaderWings,
} from "@/components/layout/navbar-links";
import {
  moveChildTo,
  nestUnder,
  promoteChild,
} from "@/features/admin/site-settings/navigation-menu-operations";
import { normalizeProjectCards, visibleProjectCards } from "@/features/home/project-cards";
import { sanitizeExtraSectionConfig } from "@/lib/pages/section-config-extras";
import {
  normalizeSocialLinks,
  resolveBlogSidebarContent,
  resolveContactPageContent,
  resolveFaqListHeading,
} from "@/features/pages/inner-page-extras";
import { tokenizeInlineFormatting } from "@/features/blog/markdown";
import { MtWorkShowcase } from "@/components/sections/mt/MtWorkShowcase";
import { MtFaqAccordion } from "@/components/sections/mt/MtFaqAccordion";
import { BlogFilterList } from "@/components/sections/BlogFilterList";
import { Footer } from "@/components/layout/Footer";
import { NavigationMenuEditor } from "@/features/admin/site-settings/NavigationMenuEditor";
import { FooterStyleEditor } from "@/features/admin/FooterStyleEditor";
import { InnerPageExtrasControls } from "@/features/admin/page-builder/InnerPageExtrasControls";
import { ProjectCardsEditor } from "@/features/admin/page-builder/ProjectCardsEditor";
import { resolveFaqHeadingProps } from "@/features/home/home-section-props";
import { readRouteSource } from "./helpers/inner-route-source";

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");
const nav = (id: string, href: string, extra: Partial<NavItem> = {}): NavItem => ({
  id,
  label: id.toUpperCase(),
  href,
  isVisible: true,
  order: 0,
  ...extra,
});
const seed = createInitialSeedSnapshot();
const settings = seed.siteSettings as SiteSettings;

const pageWithHero = (slug: string, config: Record<string, unknown>) =>
  ({
    id: `page-${slug}`,
    slug,
    title: slug,
    status: "published",
    sections: [{ id: "h", type: "hero", title: "x", isVisible: true, order: 1, config }],
  }) as unknown as PageDocument;

describe("Phase 11 — navbar editor helpers", () => {
  it("keeps admin order and visibility, skipping only the duplicate Home link", () => {
    const items = [
      nav("home", "/", { order: 1 }),
      nav("work", "/work", { order: 3 }),
      nav("hidden", "/x", { order: 2, isVisible: false }),
      nav("pricing", "/pricing", { order: 2 }),
    ];
    expect(selectVisibleHeaderLinks(items, { homePillShown: true }).map((i) => i.id)).toEqual([
      "pricing",
      "work",
    ]);
    expect(selectVisibleHeaderLinks(items, { homePillShown: false }).map((i) => i.id)).toEqual([
      "home",
      "pricing",
      "work",
    ]);
  });

  it("balances the logo wings and honours pinned left/right placement", () => {
    const five = ["a", "b", "c", "d", "e"].map((id) => nav(id, `/${id}`));
    const auto = splitHeaderWings(five);
    expect(auto.left.map((i) => i.id)).toEqual(["a", "b", "c"]);
    expect(auto.right.map((i) => i.id)).toEqual(["d", "e"]);

    const pinned = splitHeaderWings([
      nav("a", "/a", { placement: "right" }),
      nav("b", "/b"),
      nav("c", "/c", { placement: "left" }),
    ]);
    expect(pinned.left.map((i) => i.id)).toEqual(["b", "c"]);
    expect(pinned.right.map((i) => i.id)).toEqual(["a"]);
  });

  it("uses custom dropdown children first and lets the owner switch off footer fallback", () => {
    const footer = { services: [nav("s1", "/services/a")], company: [nav("c1", "/team")] };
    expect(resolveDropdownChildren(nav("svc", "/services"), footer).map((i) => i.id)).toEqual(["s1"]);
    expect(resolveDropdownChildren(nav("svc", "/services", { autoDropdown: false }), footer)).toEqual([]);
    expect(
      resolveDropdownChildren(nav("svc", "/services", { children: [nav("k", "/k")] }), footer).map((i) => i.id)
    ).toEqual(["k"]);
    expect(linkTargetProps({ openInNewTab: true })).toEqual({ target: "_blank", rel: "noopener noreferrer" });
    expect(linkTargetProps({})).toEqual({});
  });

  it("nests a top-level link into a dropdown and promotes it back", () => {
    const start = [nav("a", "/a"), nav("b", "/b"), nav("c", "/c")];
    const nested = nestUnder(start, 2, "a");
    expect(nested.map((i) => i.id)).toEqual(["a", "b"]);
    expect(nested[0].children?.map((c) => c.id)).toEqual(["c"]);
    const moved = moveChildTo(nested, 0, 0, "b");
    expect(moved[1].children?.map((c) => c.id)).toEqual(["c"]);
    const promoted = promoteChild(moved, 1, 0);
    expect(promoted.map((i) => i.id)).toContain("c");
  });

  it("removes the grid icon by default and the Home dropdown corner mark", () => {
    const src = read("src/components/layout/Navbar.tsx");
    expect(src).toContain("showContactPanelButton === true");
    expect(src).toContain("desktop-contact-drawer");
  });

  it("renders the admin menu and footer editors with placement, nesting and column toggles", () => {
    const navHtml = renderToStaticMarkup(
      <NavigationMenuEditor settings={settings} setSettings={() => undefined} />
    );
    expect(navHtml).toContain("Left of the logo");
    expect(navHtml).toContain("Put this link inside a dropdown");
    expect(navHtml).toContain("Open in a new tab");
    const footerHtml = renderToStaticMarkup(
      <FooterStyleEditor settings={settings} onChange={() => undefined} />
    );
    expect(footerHtml).toContain("Show Logo &amp; Contact Column");
    expect(footerHtml).toContain("Move to column");
  });
});

describe("Phase 11 — footer honours column visibility and new-tab links", () => {
  it("hides switched-off columns", () => {
    const brand = seed.brandAssets;
    const base = renderToStaticMarkup(<Footer brand={brand} settings={settings} />);
    expect(base).toContain('id="footer-core-systems"');
    const hidden = renderToStaticMarkup(
      <Footer
        brand={brand}
        settings={{
          ...settings,
          footerConfig: { ...(settings.footerConfig ?? {}), showServicesColumn: false },
          footerLinks: {
            ...settings.footerLinks,
            company: [nav("ext", "https://example.com", { label: "Ext", openInNewTab: true })],
          },
        } as SiteSettings}
      />
    );
    expect(hidden).not.toContain('id="footer-core-systems"');
    expect(hidden).toContain('target="_blank"');
  });
});

describe("Phase 11 — home project cards and FAQ heading", () => {
  it("normalizes owner cards and rejects unsafe URLs", () => {
    const cards = normalizeProjectCards([
      { title: "One", imageUrl: "javascript:alert(1)", href: "/case-studies/one" },
      { title: "", summary: "no title" },
      { title: "Hidden", isVisible: false },
    ]);
    expect(cards).toHaveLength(2);
    expect(cards[0].imageUrl).toBe("");
    expect(cards[0].href).toBe("/case-studies/one");
    expect(visibleProjectCards(cards).map((c) => c.title)).toEqual(["One"]);
  });

  it("renders owner cards instead of case studies, with always-visible mobile styles", () => {
    const html = renderToStaticMarkup(
      <MtWorkShowcase
        variant="editorial-home"
        caseStudies={[]}
        cards={[
          { id: "a", title: "Owner Card", summary: "Owner summary", imageUrl: "https://cdn.example.com/a.jpg", imageAlt: "Alt A", href: "/x", linkLabel: "Open", isVisible: true },
        ]}
      />
    );
    expect(html).toContain("Owner Card");
    expect(html).toContain("Owner summary");
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('alt="Alt A"');
    const css = read("src/styles/home-work.css");
    expect(css).toContain("@media (hover: none)");
    const editor = renderToStaticMarkup(<ProjectCardsEditor value={[]} onChange={() => undefined} />);
    expect(editor).toContain("Add card");
  });

  it("drives the FAQ heading block from the section config", () => {
    const props = resolveFaqHeadingProps({
      id: "f",
      type: "faq_section",
      title: "Frequently Asked Questions",
      subtitle: "Short answers",
      isVisible: true,
      order: 1,
      config: { displayMode: "faq", faqEyebrow: "/ faq /", ctaLabel: "Talk to us", faqSecondaryLabel: "Every answer", showFaqEmailNote: false },
    } as never);
    const html = renderToStaticMarkup(<MtFaqAccordion faqs={[]} contactEmail="" {...props} />);
    expect(html).toContain("/ faq /");
    expect(html).toContain("Talk to us");
    expect(html).toContain("Every answer");
    expect(html).not.toContain("Have a question not listed here");
  });

  it("persists displayMode and the new lists through the pages sanitizer", () => {
    const safe = (v: unknown) => (typeof v === "string" && v.startsWith("/") ? v : undefined);
    const out = sanitizeExtraSectionConfig(
      {
        displayMode: "faq",
        faqEyebrow: "<b>Hi</b>",
        projectCards: [{ title: "A" }],
        socialLinks: [{ platform: "x", url: "https://x.com/m" }, { platform: "x", url: "javascript:1" }],
        blogPostsPerPage: 99,
        blogPromoImageUrl: "/images/a.jpg",
        bogus: "dropped",
      },
      safe
    );
    expect(out.displayMode).toBe("faq");
    expect(out.faqEyebrow).toBe("Hi");
    expect(out.projectCards).toHaveLength(1);
    expect(out.socialLinks).toHaveLength(1);
    expect(out.blogPostsPerPage).toBe(12);
    expect(out.blogPromoImageUrl).toBe("/images/a.jpg");
    expect(out).not.toHaveProperty("bogus");
    expect(read("src/app/api/admin/pages/route.ts")).toContain("sanitizeExtraSectionConfig(rawCfg, safeAssetOrHref)");
  });
});

describe("Phase 11 — contact, FAQ page and blog content", () => {
  it("resolves the simple contact layout from the page config", () => {
    const content = resolveContactPageContent(
      pageWithHero("contact", {
        phoneLines: "800 100\n+1 555",
        socialLinks: [{ id: "s", platform: "linkedin", url: "https://linkedin.com/x" }],
      }),
      { contactEmail: "hello@montolab.com", targetMarkets: ["USA"] }
    );
    expect(content.eyebrow).toBe("/ get in touch /");
    expect(content.phoneLines).toEqual(["800 100", "+1 555"]);
    expect(content.emailLines).toEqual(["hello@montolab.com"]);
    expect(content.socialLinks).toHaveLength(1);
    expect(normalizeSocialLinks([{ platform: "evil", url: "https://a.b" }])[0].platform).toBe("facebook");

    const page = readRouteSource("src/app/(website)/contact/page.tsx");
    expect(page).toContain("SimpleContactForm");
    const form = read("src/components/sections/SimpleContactForm.tsx");
    for (const literal of ["inFlightRef", "AbortController", "Idempotency-Key", "company_fax_number", "Full name", "Subject"]) {
      expect(form).toContain(literal);
    }
    const controls = renderToStaticMarkup(
      <InnerPageExtrasControls pageSlug="contact" config={{}} onChange={() => undefined} />
    );
    expect(controls).toContain("Phone numbers");
    expect(controls).toContain("Add social icon");
  });

  it("gives the FAQ page an editable list heading", () => {
    expect(resolveFaqListHeading(pageWithHero("faq", { faqListHeading: "Questions?" })).heading).toBe("Questions?");
    expect(resolveFaqListHeading(null).heading).toBe("Frequently Asked Questions");
  });

  it("renders blog cards with images, sidebar widgets and numbered pagination", () => {
    const posts = Array.from({ length: 5 }, (_, i) => ({
      id: `p${i}`,
      slug: `post-${i}`,
      title: `Post ${i}`,
      excerpt: "Excerpt",
      contentMarkdown: "Body",
      category: i % 2 ? "Architecture" : "Support",
      tags: ["crm"],
      authorName: "Ahmed",
      readingTimeMinutes: 4,
      featuredImageUrl: i === 0 ? "https://cdn.example.com/cover.jpg" : null,
      featuredImageAlt: "",
      publishedAt: `2026-11-1${i}T00:00:00.000Z`,
    })) as unknown as BlogPost[];
    const sidebar = resolveBlogSidebarContent(pageWithHero("blog", { blogPostsPerPage: 2, blogPromoTitle: "AI Strategy and Consulting" }));
    const html = renderToStaticMarkup(<BlogFilterList posts={posts} sidebar={sidebar} />);
    expect(html).toContain("mt-blog-index-card");
    expect(html).toContain("https://cdn.example.com/cover.jpg");
    expect(html).toContain("Recent posts");
    expect(html).toContain("November 2026");
    expect(html).toContain("/ crm /");
    expect(html).toContain("AI Strategy and Consulting");
    expect(html).toContain('aria-label="Page 3"');
    expect(html).toContain('aria-current="page"');
  });

  it("supports safe inline links in article markdown", () => {
    const tokens = tokenizeInlineFormatting(
      "See [docs](https://example.com/a) and [bad](javascript:alert(1)) or [local](/pricing)."
    );
    const links = tokens.filter((t) => t.kind === "link");
    expect(links.map((l) => l.href)).toEqual(["https://example.com/a", "/pricing"]);
    expect(tokens.some((t) => t.kind === "text" && t.value === "bad")).toBe(true);
  });
});
