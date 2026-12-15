import type { FooterConfig, NavItem, PageDocument, PageSectionBlock, SeoMetadataFields, SiteSettings } from "@/types/content";

/**
 * Phase 39 — "Positioning pack": worldwide, generic company-profile copy.
 *
 * Importing the pack ONLY writes drafts:
 *   - built-in pages get new draft copy (hero / page texts reset to the new
 *     generic defaults) and draft SEO titles + descriptions; the live page is
 *     untouched until the owner presses Publish in Admin → Pages;
 *   - the HVAC industry playbook is created as an unpublished custom page.
 * Site-wide settings (positioning, tagline, location lines) have no draft, so
 * they are only SUGGESTED; the owner applies them with a separate button.
 *
 * Honest-proof: no testimonials, logos, numbers, awards or locations.
 */
export const POSITIONING_PACK_VERSION = "2026-11-p40";

export interface PackPageSeo {
  seoTitle: string;
  seoDescription: string;
}

/** Draft SEO for every built-in page the pack touches (titles ≤ 60, descriptions ≤ 160). */
export const PACK_PAGE_SEO: Record<string, PackPageSeo> = {
  services: {
    seoTitle: "AI Automation & Custom Software Services | Montolab",
    seoDescription:
      "Lead follow-up, customer support, workflow automation and custom software for service businesses — scoped in writing, with human approval and full ownership.",
  },
  solutions: {
    seoTitle: "Industry Playbooks for Service Businesses | Montolab",
    seoDescription:
      "Practical automation playbooks for service companies, consultancies and agencies — including HVAC and other field-service teams. Clear scope, no lock-in.",
  },
  "case-studies": {
    seoTitle: "Case Studies & Workflow Examples | Montolab",
    seoDescription:
      "Clearly labelled client builds, prototypes and illustrative scenarios — what was automated, what stayed human and how each workflow was tested.",
  },
  pricing: {
    seoTitle: "Pricing & Written Scopes | Montolab",
    seoDescription:
      "Every project starts with a written scope: what gets built, what stays human-controlled, the timeline and the handover. No guaranteed-outcome claims.",
  },
  "how-it-works": {
    seoTitle: "How We Work — From Discovery to Handover | Montolab",
    seoDescription:
      "Discovery, rules and guardrails, a staged build with QA, then a handover with runbooks and full ownership of your systems.",
  },
  demos: {
    seoTitle: "Live Workflow Demos | Montolab",
    seoDescription:
      "Try lead scoring, policy-grounded support replies, workflow building and savings estimates in your browser — no signup needed.",
  },
  blog: {
    seoTitle: "Automation Guides & Operations Notes | Montolab",
    seoDescription:
      "Practical articles on lead follow-up, AI support guardrails, workflow automation and custom software for service businesses.",
  },
  about: {
    seoTitle: "About Montolab — AI Automation & Custom Software",
    seoDescription:
      "Montolab builds AI automation and custom software for service businesses worldwide, with human approval on the steps that matter and full client ownership.",
  },
  team: {
    seoTitle: "Founder & Team | Montolab",
    seoDescription:
      "Meet the people behind Montolab's automation and software work — founder-led, with direct accountability on every project.",
  },
  faq: {
    seoTitle: "FAQ — Automation, Data & Ownership | Montolab",
    seoDescription:
      "Straight answers on data privacy, AI guardrails, ownership, timelines, pricing and support before we talk.",
  },
  contact: {
    seoTitle: "Contact Montolab — Book a Free Workflow Review",
    seoDescription:
      "Tell us which handoff costs your team the most time. We reply by email and offer a free 25-minute review, wherever your business is based.",
  },
};

export const PACK_PAGE_SLUGS = Object.keys(PACK_PAGE_SEO);

/** Hero config keys that are design / behaviour (kept); every other text key is reset. */
const KEEP_CONFIG_KEY = /^(bannerVariant|heroCanvas|partnerItems|show[A-Z]\w*|hide[A-Z]\w*|\w*(Image|ImageUrl|Url|Href|Variant|Align|Alignment|Padding|Height|Width|Color|Colour|Opacity|Layout|Style|Position|Size|Theme|Overlay))$/;

/** A copy of a hero config with every copy text removed (design settings stay). */
export function stripCopyFromConfig(config: Record<string, unknown> | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(config ?? {})) {
    if (KEEP_CONFIG_KEY.test(key)) out[key] = value;
    else if (typeof value === "boolean" || typeof value === "number") out[key] = value;
  }
  return out;
}

/**
 * The pack draft for one built-in page: starts from the page's current draft
 * (or live) layout, resets the hero + standard CTA copy to the generic
 * defaults, keeps every design choice and every extra owner section.
 */
export function buildPageDraftFromPack(
  existing: PageDocument | null,
  slug: string,
  defaults: PageSectionBlock[]
): { draftSections: PageSectionBlock[]; draftSeo: SeoMetadataFields } {
  const base: PageSectionBlock[] = structuredClone(
    existing?.draftSections?.length ? existing.draftSections : existing?.sections?.length ? existing.sections : defaults
  );
  const defaultsById = new Map(defaults.map((s) => [s.id, s]));
  const defaultHero = defaults.find((s) => s.type === "hero");
  const sections = base.map((section) => {
    if (section.type === "hero" && defaultHero) {
      return {
        ...section,
        title: defaultHero.title,
        subtitle: defaultHero.subtitle ?? "",
        config: stripCopyFromConfig(section.config),
      };
    }
    const def = defaultsById.get(section.id);
    if (def && section.type === def.type && section.type === "cta_banner") {
      return { ...section, title: def.title, subtitle: def.subtitle ?? "", config: stripCopyFromConfig(section.config) };
    }
    return section;
  });
  if (!sections.some((s) => s.type === "hero") && defaultHero) sections.unshift(structuredClone(defaultHero));
  const seo = PACK_PAGE_SEO[slug];
  const prevSeo = existing?.draftSeo ?? existing?.seo ?? { noIndex: false };
  return {
    draftSections: sections,
    draftSeo: {
      ...prevSeo,
      seoTitle: seo?.seoTitle ?? prevSeo.seoTitle,
      seoDescription: seo?.seoDescription ?? prevSeo.seoDescription,
      ogTitle: seo?.seoTitle ?? prevSeo.ogTitle,
      ogDescription: seo?.seoDescription ?? prevSeo.ogDescription,
      noIndex: prevSeo.noIndex ?? false,
    },
  };
}

// ---------------------------------------------------------------------------
// HVAC industry playbook (unpublished custom page)
// ---------------------------------------------------------------------------

export const HVAC_PLAYBOOK_SLUG = "hvac-automation";

export const HVAC_PLAYBOOK_SEO: PackPageSeo = {
  seoTitle: "HVAC Automation Playbook | Montolab",
  seoDescription:
    "How HVAC and field-service teams use automation for missed calls, new inquiries, scheduling handoffs and reminders — with technicians and office staff in control.",
};

const HVAC_PLAYBOOK_MARKDOWN = `## Where automation helps an HVAC office

- **Missed calls:** log every missed call, send an approved text-back and create a follow-up task for the office.
- **New inquiries:** collect the service type, address area and urgency from web forms, then route the request to the right person.
- **Scheduling handoffs:** pass booked jobs to your scheduling or field-service tool without retyping details.
- **Reminders and updates:** send approved appointment reminders and "technician on the way" messages.

## What always stays with your team

- Equipment diagnosis, safety advice and repair decisions.
- Pricing, quotes, discounts and warranty decisions.
- Any message outside the wording your business has approved.

## How a project starts

1. A free 25-minute review of one workflow (for example, missed calls to office follow-up).
2. A written scope: what gets automated, what stays human, timeline and handover.
3. A staged build tested on your real process, then runbooks and full ownership of the system.

This page describes typical workflows. It is not a case study and makes no promise of bookings or revenue.`;

export function buildHvacPlaybookSections(): PageSectionBlock[] {
  return [
    {
      id: "sec_hvac_hero",
      type: "hero",
      title: "HVAC Automation Playbook",
      subtitle:
        "One industry playbook: practical automation for heating and cooling teams — missed calls, new inquiries, scheduling handoffs and reminders.",
      isVisible: true,
      order: 1,
      config: {},
    },
    {
      id: "sec_hvac_body",
      type: "rich_text",
      title: "What we automate for HVAC teams",
      subtitle: "",
      isVisible: true,
      order: 2,
      config: { markdown: HVAC_PLAYBOOK_MARKDOWN },
    },
    {
      id: "sec_hvac_cta",
      type: "cta_banner",
      title: "Review one HVAC workflow with us",
      subtitle: "Book a free 25-minute review and get a written scope before anything is built.",
      isVisible: true,
      order: 3,
      config: {},
    },
  ];
}

/** New playbook draft, or null when that page already exists (never overwritten). */
export function buildHvacPlaybookDoc(existing: PageDocument | null, nowIso: string, by: string): PageDocument | null {
  if (existing) return null;
  return {
    id: `page_${HVAC_PLAYBOOK_SLUG.replace(/-/g, "_")}`,
    slug: HVAC_PLAYBOOK_SLUG,
    title: "HVAC Automation Playbook",
    status: "draft",
    scheduledFor: null,
    sections: [],
    draftSections: buildHvacPlaybookSections(),
    seo: { noIndex: false },
    draftSeo: { ...HVAC_PLAYBOOK_SEO, ogTitle: HVAC_PLAYBOOK_SEO.seoTitle, ogDescription: HVAC_PLAYBOOK_SEO.seoDescription, noIndex: false },
    updatedAt: nowIso,
    updatedBy: by,
  };
}

// ---------------------------------------------------------------------------
// Site-wide settings: suggestions only (applied by the owner, field by field)
// ---------------------------------------------------------------------------

export type PackSettingKey =
  | "positioning"
  | "tagline"
  | "targetMarkets"
  | "marketsText"
  | "bottomNote"
  | "supportHours"
  | "navigation"
  | "footerLinks";

export interface PackSettingSuggestion {
  key: PackSettingKey;
  label: string;
  current: string;
  suggested: string;
  differs: boolean;
}

/** What the site has right now — nav / footer suggestions only link to pages that exist. */
export interface PackContext {
  /** At least one published team member (otherwise /team is hidden, Phase 40 A8). */
  hasTeam: boolean;
  /** The HVAC playbook page is published (then Industries → HVAC is suggested). */
  playbookLive: boolean;
}

const NO_CONTEXT: PackContext = { hasTeam: false, playbookLive: false };

const TEXT_SETTINGS: Record<"positioning" | "tagline" | "targetMarkets" | "marketsText" | "bottomNote" | "supportHours", { label: string; value: string }> = {
  positioning: {
    label: "Positioning (footer intro, share cards, SEO fallback)",
    value: "AI automation and custom software for service businesses — built around your real workflows, with human approval and full ownership.",
  },
  tagline: {
    label: "Tagline",
    value: "Answer every lead, cut manual busywork and connect the tools you already use.",
  },
  targetMarkets: { label: "Target regions (empty = no location shown, worldwide)", value: "" },
  marketsText: { label: "Footer location line (empty = hidden)", value: "" },
  bottomNote: { label: "Footer bottom note (empty = hidden)", value: "" },
  supportHours: {
    label: "Support hours (contact page, header panel) — no time zone",
    value: "Monday–Friday · replies within one business day",
  },
};

/** Labels of the settings, for the API schema and the admin list. */
export const PACK_SETTINGS: Record<PackSettingKey, { label: string }> = {
  ...TEXT_SETTINGS,
  navigation: { label: "Header menu (links only to pages that exist)" },
  footerLinks: { label: "Footer links (Services column lists your published services automatically)" },
};

const nav = (id: string, label: string, href: string, order: number, children?: NavItem[]): NavItem => ({
  id,
  label,
  href,
  isVisible: true,
  order,
  ...(children ? { children } : {}),
});

/** Header menu: Services, Solutions, (Industries → HVAC), Case Studies, Pricing, About, Blog. */
export function packNavigation(ctx: PackContext): NavItem[] {
  const items: NavItem[] = [nav("nav-services", "Services", "/services", 1), nav("nav-solutions", "Solutions", "/solutions", 2)];
  if (ctx.playbookLive) {
    items.push(nav("nav-industries", "Industries", `/${HVAC_PLAYBOOK_SLUG}`, 3, [nav("nav-ind-hvac", "HVAC", `/${HVAC_PLAYBOOK_SLUG}`, 1)]));
  }
  items.push(
    nav("nav-cases", "Case Studies", "/case-studies", 4),
    nav("nav-pricing", "Pricing", "/pricing", 5),
    nav("nav-about", "About", "/about", 6),
    nav("nav-blog", "Blog", "/blog", 7)
  );
  return items;
}

/** Footer company column; the services column is left empty = published services, automatically. */
export function packFooterCompany(ctx: PackContext): NavItem[] {
  const list: Array<[string, string]> = [["About Montolab", "/about"]];
  if (ctx.hasTeam) list.push(["Founder & Team", "/team"]);
  list.push(["How It Works", "/how-it-works"], ["Case Studies", "/case-studies"], ["Blog", "/blog"], ["FAQ", "/faq"], ["Contact", "/contact"]);
  if (ctx.playbookLive) list.splice(list.length - 2, 0, ["HVAC playbook", `/${HVAC_PLAYBOOK_SLUG}`]);
  return list.map(([label, href], i) => nav(`ft-c${i + 1}`, label, href, i + 1));
}

const describeNav = (items: readonly NavItem[] | undefined): string =>
  (items ?? [])
    .filter((item) => item.isVisible)
    .sort((a, b) => a.order - b.order)
    .map((item) => {
      const kids = (item.children ?? []).filter((c) => c.isVisible).map((c) => c.label);
      return kids.length ? `${item.label} ▾ (${kids.join(", ")})` : item.label;
    })
    .join(" · ");

function describeFooter(services: readonly NavItem[] | undefined, company: readonly NavItem[] | undefined, autoServices = false): string {
  const svc = autoServices || !(services ?? []).some((s) => s.isVisible) ? "your published services (automatic)" : describeNav(services);
  return `Services: ${svc} | Company: ${describeNav(company) || "—"}`;
}

function currentSetting(settings: SiteSettings, key: PackSettingKey): string {
  switch (key) {
    case "positioning":
      return settings.positioning ?? "";
    case "tagline":
      return settings.tagline ?? "";
    case "targetMarkets":
      return (settings.targetMarkets ?? []).join(", ");
    case "marketsText":
      return settings.footerConfig?.marketsText ?? "";
    case "bottomNote":
      return settings.footerConfig?.bottomNote ?? "";
    case "supportHours":
      return settings.supportHours ?? "";
    case "navigation":
      return describeNav(settings.navigation);
    case "footerLinks":
      return describeFooter(settings.footerLinks?.services, settings.footerLinks?.company);
  }
}

function suggestedSetting(key: PackSettingKey, ctx: PackContext): string {
  if (key === "navigation") return describeNav(packNavigation(ctx));
  if (key === "footerLinks") return describeFooter([], packFooterCompany(ctx), true);
  return TEXT_SETTINGS[key].value;
}

export function packSettingSuggestions(settings: SiteSettings, ctx: PackContext = NO_CONTEXT): PackSettingSuggestion[] {
  return (Object.keys(PACK_SETTINGS) as PackSettingKey[]).map((key) => {
    const current = currentSetting(settings, key);
    const suggested = suggestedSetting(key, ctx);
    return { key, label: PACK_SETTINGS[key].label, current, suggested, differs: current.trim() !== suggested.trim() };
  });
}

/** Settings with the chosen suggestions applied (only the listed keys change). */
export function applyPackSettings(settings: SiteSettings, keys: readonly PackSettingKey[], ctx: PackContext = NO_CONTEXT): SiteSettings {
  const next: SiteSettings = structuredClone(settings);
  for (const key of new Set(keys)) {
    if (!(key in PACK_SETTINGS)) continue;
    if (key === "navigation") {
      next.navigation = packNavigation(ctx);
      continue;
    }
    if (key === "footerLinks") {
      next.footerLinks = { ...next.footerLinks, services: [], company: packFooterCompany(ctx) };
      next.footerConfig = { ...(next.footerConfig ?? {}), showServicesColumn: true, showCompanyColumn: true } as FooterConfig;
      continue;
    }
    const value = TEXT_SETTINGS[key].value;
    if (key === "positioning") next.positioning = value;
    else if (key === "tagline") next.tagline = value;
    else if (key === "supportHours") next.supportHours = value;
    else if (key === "targetMarkets") next.targetMarkets = value ? value.split(",").map((s) => s.trim()).filter(Boolean) : [];
    else if (key === "marketsText") next.footerConfig = { ...(next.footerConfig ?? {}), marketsText: value } as FooterConfig;
    else if (key === "bottomNote") next.footerConfig = { ...(next.footerConfig ?? {}), bottomNote: value } as FooterConfig;
  }
  return next;
}

// ---------------------------------------------------------------------------
// Content scan: region / single-industry wording still live in the database
// ---------------------------------------------------------------------------

/** Wording that ties the company to one country (the owner serves everyone). */
export const REGION_WORDING = /\b(United States|USA|U\.S\.A?\.?|United Kingdom|Canada|Canadian|North America|(?:Eastern|Pacific|Central|Mountain) (?:Standard )?Time|EST|EDT|PST|PDT|CST|CDT|GMT|BST)\b|\bUS\b|\bUK\b/;
/** Wording that ties the whole company to HVAC (fine inside the HVAC playbook / labelled examples). */
export const VERTICAL_WORDING = /\bHVAC\b|heating (?:and|&) cooling|\bcontractors?\b/i;

/** Fixed service counts that go stale when services are added or unpublished (A2). */
export const COUNT_CLAIM_WORDING = /\bAll \d+ (?:Practice )?(?:Pillars|Services)\b|\b\d+ core (?:automation )?services\b|\bThree flagship\b|\bFull Practice Catalog\b|\(01 — \d{2}\)/i;

export interface ScanFinding {
  kind: "region" | "industry" | "count";
  area: string;
  item: string;
  field: string;
  excerpt: string;
  editHref: string;
}

/** Every string leaf of a value with its dotted path (skips ids, urls, dates). */
export function stringLeaves(value: unknown, path = "", out: Array<{ path: string; text: string }> = []): Array<{ path: string; text: string }> {
  if (typeof value === "string") {
    if (!/(^|\.)(id|slug|href|url|imageUrl|.*Href|.*Url|createdAt|updatedAt|publishedAt|date)$/i.test(path)) out.push({ path, text: value });
    return out;
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => stringLeaves(v, `${path}[${i}]`, out));
    return out;
  }
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) stringLeaves(v, path ? `${path}.${k}` : k, out);
  }
  return out;
}

function excerptAround(text: string, index: number): string {
  const start = Math.max(0, index - 50);
  return `${start > 0 ? "…" : ""}${text.slice(start, index + 70).replace(/\s+/g, " ").trim()}${index + 70 < text.length ? "…" : ""}`;
}

export function scanRecord(area: string, item: string, editHref: string, record: unknown, opts: { allowIndustry?: boolean } = {}): ScanFinding[] {
  const findings: ScanFinding[] = [];
  for (const { path, text } of stringLeaves(record)) {
    const r = REGION_WORDING.exec(text);
    if (r) findings.push({ kind: "region", area, item, field: path, excerpt: excerptAround(text, r.index), editHref });
    const c = COUNT_CLAIM_WORDING.exec(text);
    if (c) findings.push({ kind: "count", area, item, field: path, excerpt: excerptAround(text, c.index), editHref });
    if (!opts.allowIndustry) {
      const v = VERTICAL_WORDING.exec(text);
      if (v) findings.push({ kind: "industry", area, item, field: path, excerpt: excerptAround(text, v.index), editHref });
    }
  }
  return findings;
}
