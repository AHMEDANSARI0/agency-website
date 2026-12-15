import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as rules from "../scripts/quality/launch-rules.mjs";
import { crawlInternalLinks, evaluateLinkCrawl, extractInternalLinks } from "../scripts/quality/link-crawler.mjs";
import { db } from "@/lib/database";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { GET as getPack, POST as postPack } from "@/app/api/admin/positioning-pack/route";
import { HONEYPOT_FIELD_NAME, HoneypotField } from "@/components/security/HoneypotField";
import { NeuralCases, NeuralContact, NeuralTestimonials, type NeuralHomeData } from "@/components/sections/neural/NeuralSectionsB";
import { createNeuralBlock } from "@/features/home-neural/neural-defaults";
import { resolveLocationLine } from "@/lib/site/location-line";
import { stripAdminHints } from "@/lib/site/public-text";
import { preferPrimaryHost, buildOrganizationAndWebsiteJsonLd } from "@/features/seo/json-ld";
import { hideUnpublishedServiceLinks, isPublishedServiceHref, resolveServiceLinks, withPublishedServiceLinks } from "@/features/services/service-links";
import { computedCatalogHeading, resolveCatalogCopy } from "@/features/services/catalog-copy";
import { getServiceConversionBlueprint } from "@/features/services/blueprint";
import { resolveFooterConfig } from "@/features/admin/footer-style-defaults";
import { truncateWatermark } from "@/components/ui/PageHeaderView";
import { buildDefaultInnerPageSections } from "@/features/admin/page-builder/studio-routes";
import {
  HVAC_PLAYBOOK_SLUG,
  PACK_PAGE_SEO,
  applyPackSettings,
  buildPageDraftFromPack,
  scanRecord,
  stripCopyFromConfig,
} from "@/features/positioning/positioning-pack";
import type { PageDocument, ServiceItem, SiteSettings } from "@/types/content";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8").replace(/\r\n/g, "\n");

/** All files under a folder (Windows-safe, no shell tools). */
function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(rel, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(rel);
  }
  return out;
}

const svc = (slug: string, order: number, status: "published" | "draft" = "published", extra: Partial<ServiceItem> = {}) =>
  ({ id: `srv-${slug}`, slug, title: `T ${slug}`, order, status, isFlagshipPriority: false, categorySlug: "x", shortSummary: `Summary ${slug}`, ...extra }) as unknown as ServiceItem;

const DATA: NeuralHomeData = { contactEmail: "hello@montolab.com", supportHours: "Monday – Friday", caseStudies: [], testimonials: [] };

describe("Phase 39 — A6 honeypot", () => {
  it("uses a neutral field name with no visible label text", () => {
    expect(HONEYPOT_FIELD_NAME).toBe("contact_reference");
    const html = renderToStaticMarkup(<HoneypotField />);
    expect(html).toContain('name="contact_reference"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('tabindex="-1"');
    expect(html).not.toMatch(/fax|leave (this )?(field )?blank/i);
  });

  it("every public form uses the shared field (no fax field anywhere)", () => {
    for (const rel of ["src/components/sections/SimpleContactForm.tsx", "src/components/sections/ContactForm.tsx", "src/components/sections/neural/NeuralContactForm.tsx"]) {
      const src = read(rel);
      expect(src, rel).toContain("HoneypotField");
      expect(src, rel).not.toMatch(/company_fax_number|leave this field blank/i);
    }
  });
});

describe("Phase 39 — A5 honest home blocks", () => {
  const testi = createNeuralBlock("testimonials", "t", 1);
  const cases = createNeuralBlock("cases", "c", 2);

  it("no testimonial fallback: hidden on the live site, a note only in the editor", () => {
    expect(renderToStaticMarkup(<NeuralTestimonials section={testi} data={DATA} />)).toBe("");
    expect(renderToStaticMarkup(<NeuralTestimonials section={testi} data={DATA} preview />)).toContain("data-editor-note");
    const withQuote = renderToStaticMarkup(
      <NeuralTestimonials section={testi} data={{ ...DATA, testimonials: [{ id: "q", quote: "Real quote", author: "A" }] }} />
    );
    expect(withQuote).toContain("Real quote");
  });

  it("case cards only link to published case-study pages", () => {
    expect(renderToStaticMarkup(<NeuralCases section={cases} data={DATA} />)).toBe("");
    const custom = { ...cases, config: { ...cases.config, items: [{ id: "a", title: "Fake card", href: "/case-studies", tag: "", imageUrl: "" }, { id: "b", title: "Real card", href: "/case-studies/real", tag: "", imageUrl: "" }] } };
    const html = renderToStaticMarkup(<NeuralCases section={custom} data={{ ...DATA, caseStudyHrefs: ["/case-studies/real"] }} />);
    expect(html).toContain("Real card");
    expect(html).not.toContain("Fake card");
  });

  it("{{location}} rows disappear when no location is set", () => {
    const contact = createNeuralBlock("contact", "ct", 3);
    const empty = renderToStaticMarkup(<NeuralContact section={contact} data={{ ...DATA, location: "" }} />);
    expect(empty).not.toContain("Where we work");
    expect(empty).not.toContain("{{");
    const set = renderToStaticMarkup(<NeuralContact section={contact} data={{ ...DATA, location: "Worldwide · Remote" }} />);
    expect(set).toContain("Worldwide · Remote");
  });

  it("location line comes only from settings", () => {
    expect(resolveLocationLine({ targetMarkets: [] })).toBe("");
    expect(resolveLocationLine({ targetMarkets: ["Europe", "Asia"] })).toBe("Europe · Asia");
    expect(resolveLocationLine({ targetMarkets: ["X"], footerConfig: { marketsText: "Worldwide" } as SiteSettings["footerConfig"] })).toBe("Worldwide");
  });
});

describe("Phase 39 — worldwide wording", () => {
  it("public code has no US / UK / Canada / EST / GMT positioning strings", () => {
    const files = walk("src").filter((f) => !/[\\/](admin|positioning)[\\/]/.test(f) && !f.includes("InteractiveGlobeCanvas"));
    const bad = /United States|United Kingdom|US, UK|UK, and Canada|\bEST\b|\bGMT\b|US & Canada|Canadian|"(US|UK) [A-Z]/;
    const hits = files.filter((f) => bad.test(read(f)));
    expect(hits).toEqual([]);
  });

  it("areaServed only when the owner lists markets", () => {
    const base = { companyName: "Montolab", contactEmail: "hello@montolab.com", targetMarkets: [] } as unknown as SiteSettings;
    const none = JSON.stringify(buildOrganizationAndWebsiteJsonLd(base, {} as never, "https://www.montolab.com"));
    expect(none).not.toContain("areaServed");
    const some = JSON.stringify(buildOrganizationAndWebsiteJsonLd({ ...base, targetMarkets: ["Europe"] }, {} as never, "https://www.montolab.com"));
    expect(some).toContain("areaServed");
    expect(some).not.toContain("United States");
  });

  it("www canonical: the primary (non-redirecting) host wins over its www twin only", () => {
    expect(preferPrimaryHost("https://montolab.com", "https://www.montolab.com")).toBe("https://www.montolab.com");
    expect(preferPrimaryHost("https://www.montolab.com", "https://www.montolab.com")).toBe("https://www.montolab.com");
    expect(preferPrimaryHost("https://montolab.com", undefined)).toBe("https://montolab.com");
    expect(preferPrimaryHost("https://montolab.com", "https://other.netlify.app")).toBe("https://montolab.com");
    expect(preferPrimaryHost("https://montolab.com", "http://www.montolab.com")).toBe("https://montolab.com");
    expect(read(".env.example")).toContain('NEXT_PUBLIC_SITE_URL="https://www.montolab.com"');
  });
});

describe("Phase 39 — A3 links only to published services", () => {
  const services = [svc("workflow-automation", 2), svc("lead-management", 1, "draft"), svc("custom-ai", 3)];

  it("solutions links use published services, preferred first", () => {
    const links = resolveServiceLinks(services, ["lead-management", "custom-ai"], 2);
    expect(links.map((l) => l.href)).toEqual(["/services/custom-ai", "/services/workflow-automation"]);
    expect(resolveServiceLinks([], ["x"])).toEqual([]);
    expect(isPublishedServiceHref("/services/lead-management", services)).toBe(false);
    expect(isPublishedServiceHref("/services/workflow-automation?x=1", services)).toBe(true);
  });

  it("header / footer hide links to unpublished services (lists never fall back to defaults)", () => {
    const items = [
      { id: "1", label: "Hub", href: "/services", isVisible: true, order: 1 },
      { id: "2", label: "Gone", href: "/services/lead-management", isVisible: true, order: 2 },
      { id: "3", label: "Live", href: "/services/workflow-automation", isVisible: true, order: 3, children: [{ id: "4", label: "Gone child", href: "/services/ai-ops", isVisible: true, order: 1 }] },
    ];
    const out = hideUnpublishedServiceLinks(items, services);
    expect(out.map((i) => i.isVisible)).toEqual([true, false, true]);
    expect(out[2].children?.[0].isVisible).toBe(false);
    const settings = withPublishedServiceLinks(
      { navigation: items, footerLinks: { services: items, company: [], legal: [] }, footerConfig: { solutionsLinks: items } } as never,
      services
    ) as unknown as SiteSettings;
    expect(settings.footerLinks.services.filter((i) => i.isVisible)).toHaveLength(2);
    expect(settings.footerConfig?.solutionsLinks.length).toBe(3);
  });

  it("legacy aliases never redirect to an unpublished service", () => {
    const src = read("src/app/(website)/services/[slug]/page.tsx");
    expect(src).toContain("isPublishedServiceHref(mappedLegacyTarget, allServices)");
    expect(src).toContain('if (mappedLegacyTarget) redirect("/services")');
    // Phase 40: withLivePublicLinks wraps withPublishedServiceLinks (+ team links, auto footer services).
    expect(read("src/app/(website)/layout.tsx")).toContain("withLivePublicLinks(rawSettings, publishedServices");
    expect(read("src/lib/site/public-links.ts")).toContain("withPublishedServiceLinks(settings, services)");
  });

  it("link crawler finds broken internal links and who links to them", async () => {
    const pages: Record<string, { status: number; html?: string; location?: string }> = {
      "/": { status: 200, html: '<a href="/services">S</a><a href="https://www.montolab.com/about">A</a><a href="mailto:x@y.z">m</a><a href="https://other.com/x">o</a><a href="/logo.png">i</a>' },
      "/services": { status: 200, html: '<a href="/services/missing">M</a><a href="/old">O</a><a href="/#top">T</a>' },
      "/about": { status: 200, html: "<p>About</p>" },
      "/services/missing": { status: 404 },
      "/old": { status: 301, location: "/about" },
    };
    const fetchImpl = (async (url: string) => {
      const u = new URL(url);
      const p = pages[u.pathname] ?? { status: 404 };
      return new Response(p.html ?? "", { status: p.status, headers: { "content-type": "text/html", ...(p.location ? { location: p.location } : {}) } });
    }) as unknown as typeof fetch;
    const result = await crawlInternalLinks({ base: "http://127.0.0.1:3199", startPaths: ["/"], fetchImpl, aliasOrigins: ["https://www.montolab.com"] });
    expect(result.broken).toEqual([{ path: "/services/missing", status: 404, from: ["/services"] }]);
    const findings = evaluateLinkCrawl(result);
    expect(findings.filter((f: { level: string }) => f.level === "error")).toHaveLength(1);
    expect(findings.some((f: { rule: string }) => f.rule === "link-redirect")).toBe(true);
    expect(extractInternalLinks('<a href="tel:1">t</a><a href="/x#y">x</a>', "http://h/", "http://h")).toEqual(["http://h/x"]);
    for (const rel of ["scripts/quality/site-audit.mjs", "scripts/launch-check.mjs"]) expect(read(rel)).toContain("crawlInternalLinks");
    expect(JSON.parse(read("package.json")).scripts["audit:links"]).toBe("node scripts/quality/audit-links.mjs");
  });
});

describe("Phase 39 — A2 catalogue copy follows the real service count", () => {
  it("counts, numbering and badges come from published services", () => {
    expect(resolveCatalogCopy({ eyebrow: "Full Practice Catalog (01 — 08)", heading: "Three flagship systems" }, []).show).toBe(false);
    const one = resolveCatalogCopy({ eyebrow: "Full Practice Catalog (01 — 08)", heading: "" }, [svc("a", 1)]);
    expect(one).toMatchObject({ show: true, eyebrow: "Service Catalog", heading: "One focused service, delivered end to end.", showPillarBadges: false });
    const three = resolveCatalogCopy({ eyebrow: "Our {count} services", heading: "" }, [svc("a", 1), svc("b", 2), svc("c", 3)]);
    expect(three.eyebrow).toBe("Our 3 services (01 — 03)");
    expect(three.showPillarBadges).toBe(true);
    expect(computedCatalogHeading([svc("a", 1, "published", { isFlagshipPriority: true }), svc("b", 2)])).toBe("One flagship service plus one specialist service.");
  });
});

describe("Phase 39 — A4 no cross-service copy, clean truncation", () => {
  it("a new service never borrows another service's blueprint by category", () => {
    const bp = getServiceConversionBlueprint(svc("brand-new", 1, "published", { categorySlug: "lead-management", shortSummary: "Our own summary." }));
    expect(bp.outcomeHeadline).toBe("Our own summary.");
    expect(bp.demo.tabId).toBe("readiness-assessment");
  });

  it("watermark is cut at a word boundary with an ellipsis", () => {
    expect(truncateWatermark("Pricing")).toBe("Pricing");
    const long = truncateWatermark("HVAC Appointment Scheduling & Dispatch Automation");
    expect(long.endsWith("…")).toBe(true);
    expect(long.length).toBeLessThanOrEqual(26);
    expect(long).toBe("HVAC Appointment…");
    expect(read("src/styles/mt-inner-pages.css")).toContain(".mt-breadcrumb-current");
  });
});

describe("Phase 39 — A1 admin text never reaches a public page", () => {
  it("strips admin instructions at render time", () => {
    const text = "Review the catalog below. Each service record can be updated in Admin → Storefront Studio → Content Library. What stays human matters.";
    expect(stripAdminHints(text)).toBe("Review the catalog below. What stays human matters.");
    expect(stripAdminHints("No admin words here.")).toBe("No admin words here.");
  });

  it("launch rule flags admin text, template tokens and empty headings in visible text only", () => {
    const page = (body: string) =>
      `<html><head><link rel="canonical" href="https://montolab.test/x"></head><body>${body}<input placeholder="Admin → x"><script>var a="Lorem ipsum {{x}}"</script></body></html>`;
    const clean = rules.evaluateLivePage({ path: "/x", status: 200, html: page("<h1>Fine</h1>"), canonicalOrigin: "https://montolab.test" });
    expect(clean.filter((f: { rule: string }) => f.rule === "public-text" || f.rule === "empty-heading")).toEqual([]);
    const bad = rules.evaluateLivePage({
      path: "/x",
      status: 200,
      html: page("<h1>Hi</h1><h2> </h2><p>Edit in Admin &rarr; Storefront Studio</p><p>Lorem ipsum</p>"),
      canonicalOrigin: "https://montolab.test",
    });
    const rulesHit = bad.map((f: { rule: string }) => f.rule);
    expect(rulesHit).toContain("public-text");
    expect(rulesHit).toContain("empty-heading");
    expect(rules.findPublicTextLeaks("<p>Admin -> Pages</p>").map((l: { label: string }) => l.label)).toContain("Admin ->");
    // Code samples in posts are fine; owner tokens are the PLACEHOLDER rule's job.
    expect(rules.findPublicTextLeaks("<code>{{a}}</code>")).toEqual([]);
  });
});

describe("Phase 39 — footer note", () => {
  it("an empty saved note hides it; no default note is invented", () => {
    expect(resolveFooterConfig({}).bottomNote).toBe("");
    expect(resolveFooterConfig({ footerConfig: { bottomNote: "" } as SiteSettings["footerConfig"] }).bottomNote).toBe("");
    expect(resolveFooterConfig({ footerConfig: { bottomNote: " Hello " } as SiteSettings["footerConfig"] }).bottomNote).toBe("Hello");
  });
});

describe("Phase 39 — positioning pack (pure)", () => {
  it("drafts only: live sections and SEO are never touched; design keys stay", () => {
    const live = [{ id: "sec_about_hero", type: "hero", title: "HVAC partner", subtitle: "US only", isVisible: true, order: 1, config: { sectionHeading: "HVAC", bannerVariant: "image", backgroundImageUrl: "/a.jpg", showBodySection: false } }];
    const existing = { id: "p", slug: "about", title: "About", status: "published", scheduledFor: null, sections: live, draftSections: live, seo: { seoTitle: "Old" }, updatedAt: "" } as unknown as PageDocument;
    const { draftSections, draftSeo } = buildPageDraftFromPack(existing, "about", buildDefaultInnerPageSections("about"));
    expect(existing.sections[0].title).toBe("HVAC partner");
    expect(draftSections[0].title).not.toContain("HVAC");
    expect(draftSections[0].config).toEqual({ bannerVariant: "image", backgroundImageUrl: "/a.jpg", showBodySection: false });
    expect(draftSeo.seoTitle).toBe(PACK_PAGE_SEO.about.seoTitle);
    expect(stripCopyFromConfig({ ctaLabel: "x", ctaHref: "/c", innerCards: [1] })).toEqual({ ctaHref: "/c" });
  });

  it("pack copy is honest: no numbers, regions or invented proof", () => {
    const text = JSON.stringify(PACK_PAGE_SEO);
    expect(text).not.toMatch(/United States|Canada|\d+\s*%|\d+\+|award|trusted by/i);
    expect(text).not.toMatch(/\bUSA?\b|\bUK\b/);
    for (const seo of Object.values(PACK_PAGE_SEO)) {
      expect(seo.seoTitle.length).toBeLessThanOrEqual(60);
      expect(seo.seoDescription.length).toBeLessThanOrEqual(160);
    }
  });

  it("settings are applied only for the chosen keys", () => {
    const s = { positioning: "HVAC", tagline: "Book more HVAC jobs", targetMarkets: ["United States"], footerConfig: { marketsText: "United States", bottomNote: "Innovations" } } as unknown as SiteSettings;
    const next = applyPackSettings(s, ["targetMarkets", "bottomNote"]);
    expect(next.targetMarkets).toEqual([]);
    expect(next.footerConfig?.bottomNote).toBe("");
    expect(next.footerConfig?.marketsText).toBe("United States");
    expect(next.positioning).toBe("HVAC");
    expect(s.targetMarkets).toEqual(["United States"]);
  });

  it("scan flags region and single-industry wording, skipping links and ids", () => {
    const found = scanRecord("Services", "X", "/admin", { id: "us-1", href: "/hvac", title: "HVAC jobs", body: "Serving the United States" });
    expect(found.map((f) => f.kind).sort()).toEqual(["industry", "region"]);
    expect(scanRecord("Case studies", "Y", "/admin", { title: "HVAC example" }, { allowIndustry: true })).toEqual([]);
    expect(scanRecord("Site settings", "Footer", "/admin", { label: "All 5 Practice Pillars" }).map((f) => f.kind)).toEqual(["count"]);
  });
});

describe("Phase 39 — positioning pack API (drafts only)", () => {
  let tempDir = "";
  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "montolab-p39-"));
    process.env.MONTOLAB_LOCAL_DB_PATH = path.join(tempDir, "db.json");
    delete process.env.DATABASE_URL;
  });
  afterEach(() => {
    delete process.env.MONTOLAB_LOCAL_DB_PATH;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  async function headers(): Promise<Record<string, string>> {
    const users = await db.listUsers();
    const admin = users.find((u) => u.role === "SUPER_ADMIN") ?? users[0]!;
    const token = createSessionToken({ id: admin.id, email: admin.email, name: admin.name, role: admin.role, sessionVersion: admin.sessionVersion ?? 1 });
    return { "Content-Type": "application/json", Origin: "http://localhost:3000", Host: "localhost:3000", Cookie: `${SESSION_COOKIE_NAME}=${token}` };
  }
  const url = "http://localhost:3000/api/admin/positioning-pack";

  it("import writes drafts and an unpublished playbook; the live site stays the same", async () => {
    const h = await headers();
    const liveBefore = await db.getPageBySlug("about");
    const pre = await (await getPack(new Request(url, { headers: h }))).json();
    expect(pre.ok).toBe(true);
    expect(pre.settings.length).toBe(8);

    const res = await postPack(new Request(url, { method: "POST", headers: h, body: JSON.stringify({ action: "import" }) }));
    expect(res.status).toBe(200);
    const about = await db.getPageBySlug("about");
    expect(about?.status).toBe(liveBefore?.status ?? "draft");
    expect(JSON.stringify(about?.sections ?? [])).toBe(JSON.stringify(liveBefore?.sections ?? []));
    expect(about?.draftSeo?.seoTitle).toBe(PACK_PAGE_SEO.about.seoTitle);
    const playbook = await db.getPageBySlug(HVAC_PLAYBOOK_SLUG);
    expect(playbook?.status).toBe("draft");
    expect(playbook?.sections).toEqual([]);
    expect(playbook?.draftSections.length).toBe(3);

    // A second import never overwrites an existing playbook.
    await postPack(new Request(url, { method: "POST", headers: h, body: JSON.stringify({ action: "import" }) }));
    expect((await db.getPageBySlug(HVAC_PLAYBOOK_SLUG))?.updatedAt).toBe(playbook?.updatedAt);
  });

  it("settings change only through the explicit apply action, and bad input is rejected", async () => {
    const h = await headers();
    const bad = await postPack(new Request(url, { method: "POST", headers: h, body: JSON.stringify({ action: "apply-settings", keys: ["companyName"] }) }));
    expect(bad.status).toBe(400);
    const ok = await postPack(new Request(url, { method: "POST", headers: h, body: JSON.stringify({ action: "apply-settings", keys: ["bottomNote", "targetMarkets"] }) }));
    expect(ok.status).toBe(200);
    const live = await db.getSiteSettings();
    expect(live.targetMarkets).toEqual([]);
    expect(live.footerConfig?.bottomNote).toBe("");
    expect((await db.getSiteSettingsDraft()).targetMarkets).toEqual([]);
    const anon = await postPack(new Request(url, { method: "POST", headers: { "Content-Type": "application/json", Origin: "http://localhost:3000", Host: "localhost:3000" }, body: "{}" }));
    expect([401, 403]).toContain(anon.status);
  });
});
