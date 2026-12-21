import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import * as rules from "../scripts/quality/launch-rules.mjs";
import { edgeCanonicalSiteUrl, platformHostAction } from "@/lib/security/canonical-host";
import { middleware } from "@/middleware";
import { dropTokenSentences, publicPricingConfig, toPublicSiteSettings } from "@/lib/site/public-settings";
import { autoFooterServiceLinks, isTeamHref, withLivePublicLinks } from "@/lib/site/public-links";
import { resolveContactPageContent } from "@/features/pages/inner-page-extras";
import { buildTeamPersonsJsonLd } from "@/features/seo/json-ld";
import { Footer } from "@/components/layout/Footer";
import { DEFAULT_PRICING_CONFIG } from "@/features/pricing/default-pricing";
import { createInitialSeedSnapshot } from "@/lib/database/seed-data";
import {
  HVAC_PLAYBOOK_SLUG,
  REGION_WORDING,
  applyPackSettings,
  packFooterCompany,
  packNavigation,
  packSettingSuggestions,
  scanRecord,
} from "@/features/positioning/positioning-pack";
import type { ServiceItem, SiteSettings, TeamMember } from "@/types/content";

delete process.env.DATABASE_URL;
afterEach(() => vi.unstubAllEnvs());

const seed = createInitialSeedSnapshot();
const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8").replace(/\r\n/g, "\n");
const svc = (slug: string, title: string, order: number, status: ServiceItem["status"] = "published") =>
  ({ ...seed.services[0], id: slug, slug, title, order, status }) as ServiceItem;
const member = (over: Partial<TeamMember> = {}): TeamMember => ({
  id: "m1",
  name: "Ahmed Ansari",
  role: "Founder & Lead Engineer",
  isFounder: true,
  bio: "Builds automation systems.",
  focusAreas: [],
  regionsServed: [],
  avatarUrl: "/uploads/ahmed.jpg",
  linkedinUrl: "https://www.linkedin.com/in/example",
  order: 1,
  isPublished: true,
  ...over,
});

describe("Phase 40 · A10 — one canonical host, platform hosts never indexable", () => {
  const SITE = "https://www.agency.example";
  const act = (url: string, host?: string, enabled = true, site = SITE) =>
    platformHostAction(new URL(url), site, host ?? new URL(url).host, enabled);

  it("the primary Netlify subdomain 301s to the canonical URL with path and query", () => {
    const a = act("https://agency-site.netlify.app/services/x?utm=1");
    expect(a?.kind).toBe("redirect");
    expect(a && a.kind === "redirect" ? a.destination.toString() : "").toBe("https://www.agency.example/services/x?utm=1");
  });

  it("deploy previews / branch deploys and other platforms stay reachable but noindex", () => {
    expect(act("https://deploy-preview-12--agency-site.netlify.app/")?.kind).toBe("noindex");
    expect(act("https://main--agency-site.netlify.app/")?.kind).toBe("noindex");
    expect(act("https://agency.vercel.app/")?.kind).toBe("noindex");
    expect(act("https://agency.pages.dev/")?.kind).toBe("noindex");
    expect(act("https://agency-site.netlify.app/", undefined, false)?.kind).toBe("noindex");
  });

  it("never touches the canonical host, custom domains, localhost or a platform-host canonical", () => {
    expect(act("https://www.agency.example/")).toBeNull();
    expect(act("https://other-domain.example/")).toBeNull();
    expect(act("http://localhost:3000/")).toBeNull();
    expect(act("http://127.0.0.1:3313/", "127.0.0.1:3313")).toBeNull();
    expect(act("https://agency-site.netlify.app/", undefined, true, "https://agency-site.netlify.app")).toBeNull();
    expect(act("https://agency-site.netlify.app/", undefined, true, "")).toBeNull();
    expect(act("https://agency-site.netlify.app/", undefined, true, "http://www.agency.example")).toBeNull();
  });

  it("Netlify's primary domain (URL) wins over its www/apex twin — no redirect loop", () => {
    expect(edgeCanonicalSiteUrl("https://agency.example", "https://www.agency.example")).toBe("https://www.agency.example");
    expect(edgeCanonicalSiteUrl("https://www.agency.example", "https://www.agency.example")).toBe("https://www.agency.example");
    expect(edgeCanonicalSiteUrl("https://www.agency.example", "https://agency-site.netlify.app")).toBe("https://www.agency.example");
    expect(edgeCanonicalSiteUrl("", "https://www.agency.example")).toBeUndefined();
  });

  it("middleware: netlify.app → single 301, preview → X-Robots-Tag noindex, canonical → indexable", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE);
    const r1 = await middleware(new NextRequest("https://agency-site.netlify.app/about?x=1"));
    expect(r1.status).toBe(301);
    expect(r1.headers.get("location")).toBe("https://www.agency.example/about?x=1");
    const r2 = await middleware(new NextRequest("https://deploy-preview-3--agency-site.netlify.app/about"));
    expect(r2.status).toBe(200);
    expect(r2.headers.get("x-robots-tag")).toContain("noindex");
    const r3 = await middleware(new NextRequest("https://www.agency.example/about"));
    expect(r3.status).toBe(200);
    expect(r3.headers.get("x-robots-tag")).toBeNull();
  });

  it("the www/apex twin redirect is a 301 (opt-in, unchanged otherwise)", () => {
    expect(read("src/middleware.ts")).toContain("NextResponse.redirect(canonical, 301)");
  });

  it("launch-check accepts a noindex preview host and flags an indexable duplicate", () => {
    const O = "https://www.montolab.test";
    expect(rules.evaluateAlternateHost({ status: 200, robots: "noindex, nofollow" }, O)).toEqual([]);
    expect(rules.evaluateAlternateHost({ status: 301, location: `${O}/about` }, O)).toEqual([]);
    expect(rules.evaluateAlternateHost({ status: 200 }, O).map((f: { rule: string }) => f.rule)).toEqual(["canonical-host"]);
    expect(read("scripts/launch-check.mjs")).toContain("--alias");
  });
});

describe("Phase 40 · A7 — no unfilled tokens in public pages; contact rows; price only when set", () => {
  it("drops only the sentences that still hold a token", () => {
    expect(dropTokenSentences("Projects start from {{PRICE_FROM}} depending on tools. Every engagement starts with a free review.")).toBe(
      "Every engagement starts with a free review."
    );
    expect(dropTokenSentences("From {{PRICE_FROM}}")).toBe("");
    expect(dropTokenSentences("No token here.")).toBe("No token here.");
  });

  it("pricing: 'from' text only when PRICE_FROM is set", () => {
    const none = publicPricingConfig(DEFAULT_PRICING_CONFIG, "");
    expect(JSON.stringify(none)).not.toMatch(/\{\{/);
    expect(none.statusBannerText).toBe("");
    expect(none.packages[0].projectPriceLabel).toBe("");
    expect(none.sectionSubtitle).toContain("free 25-minute workflow review");
    const set = publicPricingConfig(DEFAULT_PRICING_CONFIG, "$1,500");
    expect(set.packages[0].projectPriceLabel).toBe("From $1,500");
    expect(set.statusBannerText).toBe("Projects typically start from $1,500");
  });

  it("public settings never carry {{CONTACT_EMAIL}} / token hours; real values pass through", () => {
    const base = { ...seed.siteSettings, contactEmail: "{{CONTACT_EMAIL}}", supportHours: "{{HOURS}}" } as SiteSettings;
    const pub = toPublicSiteSettings(base, DEFAULT_PRICING_CONFIG);
    expect(pub.contactEmail).toBe("");
    expect(pub.supportHours).toBe("");
    expect(JSON.stringify(pub)).not.toMatch(/\{\{[A-Z_]+\}\}/);
    const real = toPublicSiteSettings({ ...base, contactEmail: "hello@montolab.com", supportHours: "Mon–Fri" }, DEFAULT_PRICING_CONFIG);
    expect(real.contactEmail).toBe("hello@montolab.com");
    expect(real.supportHours).toBe("Mon–Fri");
  });

  it("launch-check warns when /contact offers no email or phone (tokens are hidden now)", () => {
    expect(rules.evaluateContactMethods("/contact", "<main><form></form></main>").map((f: { rule: string }) => f.rule)).toEqual(["contact-method"]);
    expect(rules.evaluateContactMethods("/contact", '<a href="mailto:hi@montolab.com">hi</a>')).toEqual([]);
    expect(rules.evaluateContactMethods("/contact", '<a href="tel:+15550100">call</a>')).toEqual([]);
    expect(rules.evaluateContactMethods("/about", "<main></main>")).toEqual([]);
  });

  it("the public settings reader is the one that strips tokens", () => {
    expect(read("src/lib/cache/public-cache.ts")).toContain("toPublicSiteSettings(merged, resolvePricingConfig(merged))");
  });

  it("contact rows: hours row from support hours, editable, token rows never render", () => {
    const settings = { contactEmail: "hello@montolab.com", targetMarkets: [], supportHours: "Monday–Friday · replies within one business day" };
    const c = resolveContactPageContent(null, settings);
    expect(c.emailLines).toEqual(["hello@montolab.com"]);
    expect(c.hoursHeading).toBe("Hours");
    expect(c.hoursLines).toEqual(["Monday–Friday · replies within one business day"]);
    const doc = { status: "published", sections: [{ id: "h", type: "hero", order: 1, isVisible: true, config: { hoursLines: "", emailLines: "{{CONTACT_EMAIL}}", phoneLines: "+1 555 0100\n{{PHONE}}" } }] } as never;
    const d = resolveContactPageContent(doc, { contactEmail: "", targetMarkets: [], supportHours: "" });
    expect(d.emailLines).toEqual([]);
    expect(d.phoneLines).toEqual(["+1 555 0100"]);
    expect(d.hoursLines).toEqual([]);
    expect(read("src/features/inner-pages/views/contact.tsx")).toContain("content.hoursLines.length > 0");
  });

  it("price cards show 'Custom quote' (never a blank headline) and never repeat the note", () => {
    const src = read("src/components/sections/mt/MtPricingSection.tsx");
    expect(src).toContain('pkg.retainerPriceLabel)?.trim() || labels.prCustomQuote || "Custom quote"');
    expect(src).toContain("pkg.comingSoonNote.trim() !== scopeHeadline");
  });
});

describe("Phase 40 · A8 — team page only with real members; Person JSON-LD", () => {
  it("/team is 404 without published members and leaves the sitemap", () => {
    expect(read("src/app/(website)/team/page.tsx")).toMatch(/members\.length === 0\) notFound\(\)/);
    // Phase 43 (C2): generalised to every list page (LIST_ROUTE_NEEDS "/team": "team").
    expect(read("src/app/sitemap.ts")).toContain('"/team": "team"');
    expect(read("src/app/sitemap.ts")).toContain("if (need && counts[need] === 0) continue;");
  });

  it("Person JSON-LD: real fields only, linked to the Organization", () => {
    const [p] = buildTeamPersonsJsonLd([member()], "https://www.montolab.com");
    expect(p).toMatchObject({
      "@type": "Person",
      name: "Ahmed Ansari",
      jobTitle: "Founder & Lead Engineer",
      image: "https://www.montolab.com/uploads/ahmed.jpg",
      sameAs: ["https://www.linkedin.com/in/example"],
      worksFor: { "@id": "https://www.montolab.com/#organization" },
    });
    const [q] = buildTeamPersonsJsonLd([member({ avatarUrl: "{{FOUNDER_PHOTO_URL}}", linkedinUrl: "javascript:alert(1)", role: "" })], "https://www.montolab.com");
    expect(q).not.toHaveProperty("image");
    expect(q).not.toHaveProperty("sameAs");
    expect(q).not.toHaveProperty("jobTitle");
    expect(buildTeamPersonsJsonLd([member({ isPublished: false })])).toEqual([]);
  });

  it("About: no 'Founded by' badge without a founder name, team button only with members", () => {
    const src = read("src/features/inner-pages/views/about.tsx");
    expect(src).toContain('settings.founderName?.trim() ? `Founded by ${settings.founderName.trim()}` : undefined');
    expect(src).toContain("...(showTeamLink ? [");
  });
});

describe("Phase 40 · A9 — header menu + fat footer", () => {
  const services = [svc("workflow-automation", "Workflow Automation", 2), svc("custom-ai-systems", "Custom AI Systems", 1), svc("lead-management", "Lead Management", 3, "draft")];

  it("team links hide while /team is empty; an empty services column lists published services", () => {
    const base = structuredClone(seed.siteSettings);
    base.footerLinks.services = base.footerLinks.services.map((s) => ({ ...s, href: "/services/lead-management" }));
    base.navigation = [...base.navigation, { id: "n-team", label: "Team", href: "/team", isVisible: true, order: 9 }];
    const out = withLivePublicLinks(base, services, { hasTeam: false });
    expect(out.navigation.find((n) => n.href === "/team")?.isVisible).toBe(false);
    expect(out.footerLinks.company.find((n) => isTeamHref(n.href))?.isVisible).toBe(false);
    expect(out.footerLinks.services.map((s) => s.href)).toEqual(["/services/custom-ai-systems", "/services/workflow-automation", "/services"]);
    const withTeam = withLivePublicLinks(base, services, { hasTeam: true });
    expect(withTeam.footerLinks.company.find((n) => isTeamHref(n.href))?.isVisible).toBe(true);
    expect(autoFooterServiceLinks([])).toEqual([]);
  });

  it("a footer column with no visible link renders no heading", () => {
    const s = structuredClone(seed.siteSettings);
    s.footerLinks.company = s.footerLinks.company.map((c) => ({ ...c, isVisible: false }));
    s.footerLinks.services = [];
    const html = renderToStaticMarkup(<Footer brand={seed.brandAssets} settings={s} />);
    expect(html).not.toContain('id="footer-company"');
    expect(html).not.toContain('id="footer-core-systems"');
    expect(html).toContain("Privacy Policy");
  });

  it("pack menu / footer suggestions link only to pages that exist", () => {
    const none = { hasTeam: false, playbookLive: false };
    const all = { hasTeam: true, playbookLive: true };
    expect(packNavigation(none).map((n) => n.href)).toEqual(["/services", "/solutions", "/case-studies", "/pricing", "/about", "/blog"]);
    expect(packNavigation(all).find((n) => n.label === "Industries")?.children?.[0]?.href).toBe(`/${HVAC_PLAYBOOK_SLUG}`);
    expect(packFooterCompany(none).some((n) => n.href === "/team")).toBe(false);
    expect(packFooterCompany(all).some((n) => n.href === "/team")).toBe(true);
    const keys = packSettingSuggestions(seed.siteSettings, none).map((s) => s.key);
    expect(keys).toEqual(expect.arrayContaining(["supportHours", "navigation", "footerLinks"]));
    const applied = applyPackSettings(seed.siteSettings, ["navigation", "footerLinks", "supportHours"], none);
    expect(applied.navigation.map((n) => n.label)).toEqual(["Services", "Solutions", "Case Studies", "Pricing", "About", "Blog"]);
    expect(applied.footerLinks.services).toEqual([]);
    expect(applied.footerConfig?.showServicesColumn).toBe(true);
    expect(applied.footerLinks.legal).toEqual(seed.siteSettings.footerLinks.legal);
    expect(applied.supportHours).not.toMatch(REGION_WORDING);
    expect(applyPackSettings(seed.siteSettings, ["tagline"], none).navigation).toEqual(seed.siteSettings.navigation);
  });

  it("the scan now flags time-zone wording such as 'Eastern Time'", () => {
    expect(scanRecord("Site settings", "Business", "/admin", { supportHours: "Monday–Friday, Eastern Time business hours" }).map((f) => f.kind)).toEqual(["region"]);
    expect(scanRecord("Site settings", "Business", "/admin", { supportHours: "Monday–Friday · replies within one business day" })).toEqual([]);
  });
});
