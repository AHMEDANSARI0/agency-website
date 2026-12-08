import type { PageDocument } from "@/types/content";
import { isPageDocumentLive } from "@/lib/pages/page-publication";

/**
 * Phase 22 — every fixed label on the Blog, Contact and Services templates is
 * editable. Values live in the hero block config of the page they belong to
 * (`blog`, `contact`, `services`) and are edited in Theme editor → that page →
 * Page header → "Page texts". Labels for the per-article / per-service detail
 * pages are stored on the list page (`blog` / `services`) and apply to every
 * article or service. Blank = the default text below. `{service}` / `{count}`
 * are replaced at render time.
 */
export interface PageLabelDef {
  key: string;
  label: string;
  def: string;
  max: number;
  href?: boolean;
  multiline?: boolean;
}

export interface PageLabelGroup {
  id: string;
  title: string;
  fields: PageLabelDef[];
}

const t = (key: string, label: string, def: string, max = 120, multiline = false): PageLabelDef => ({
  key,
  label,
  def,
  max,
  ...(multiline ? { multiline: true } : {}),
});
const h = (key: string, label: string, def: string): PageLabelDef => ({ key, label, def, max: 300, href: true });

export const PAGE_LABEL_GROUPS: Record<"blog" | "contact" | "services", PageLabelGroup[]> = {
  blog: [
    {
      id: "blogList",
      title: "Blog list texts",
      fields: [
        t("blogSearchPlaceholder", "Search box placeholder", "Search…", 60),
        t("blogAllArticlesLabel", "\"All articles\" filter", "All articles", 60),
        t("blogShowingLabel", "Filter note prefix", "Showing", 40),
        t("blogClearFilterLabel", "Clear filter button", "Clear filter", 40),
        t("blogEmptyTitle", "No results title", "No articles matched your filter.", 120),
        t("blogEmptyText", "No results text", "Try clearing your search or choosing another category.", 200),
        t("blogReadTimeSuffix", "Reading time suffix", "min read", 30),
        t("blogNextLabel", "Pagination \"Next\" button", "Next", 30),
        t("blogRssLabel", "Header RSS button", "Subscribe via RSS", 60),
        t("blogBreadcrumbLabel", "Breadcrumb name", "Insights", 60),
      ],
    },
    {
      id: "blogPost",
      title: "Every blog article page",
      fields: [
        t("postByLabel", "\"By\" before author", "By", 20),
        t("postPublishedLabel", "\"Published\" before date", "Published", 30),
        t("postTopicsLabel", "Tags label", "Topics:", 40),
        t("postBackLabel", "Back link", "Back to all insights", 60),
        t("postTocTitle", "Table of contents title", "On This Page", 60),
        t("postCtaEyebrow", "Sidebar card label", "Practical Next Step", 60),
        t("postCtaTitle", "Sidebar card title", "Want to Apply This to Your Workflow?", 120),
        t("postCtaText", "Sidebar card text", "Share your current lead, support, or operational bottleneck and receive a tailored scoping response.", 300, true),
        t("postCtaSecondaryLabel", "Sidebar 2nd button", "Try Interactive Demos", 60),
        h("postCtaSecondaryHref", "Sidebar 2nd button link", "/demos"),
        t("postRelatedTitle", "Related articles heading", "Further Engineering Reading", 120),
        t("postBannerEyebrow", "Bottom banner label", "Operational Assessment", 60),
        t("postBannerTitle", "Bottom banner title", "Ready to turn manual processes into reliable infrastructure?", 160),
        t("postBannerText", "Bottom banner text", "Speak directly with our principal architect about your firm’s intake, support, or internal operations.", 300, true),
      ],
    },
  ],
  contact: [
    {
      id: "contactForm",
      title: "Contact form fields",
      fields: [
        t("formNamePlaceholder", "Name field", "Full name", 60),
        t("formEmailPlaceholder", "Email field", "Email", 60),
        t("formSubjectPlaceholder", "Subject field", "Subject", 60),
        t("formMessagePlaceholder", "Message field", "Message", 60),
        t("formPrivacyLabel", "Privacy link text", "Privacy Policy", 60),
        t("formAgainLabel", "\"Send another\" button", "Send another message", 60),
        t("contactBreadcrumbLabel", "Breadcrumb name", "Contact", 60),
      ],
    },
  ],
  services: [
    {
      id: "servicesList",
      title: "Services list texts",
      fields: [
        t("svcScopesLabel", "Top-right button", "View Engagement Scopes", 60),
        h("svcScopesHref", "Top-right button link", "/pricing"),
        t("svcSpecLabel", "Card main button", "Full Specification", 60),
        t("svcScopeLinkLabel", "Card small link", "Scope this workflow →", 60),
        t("svcOutcomesLabel", "Card right box title", "Operational Outcomes & Guardrails", 80),
        t("svcPillarPrefix", "Pillar badge prefix", "Pillar", 30),
        t("svcDemoLabel", "Header 2nd button", "See live demo", 60),
        h("svcDemoHref", "Header 2nd button link", "/demos"),
        t("svcBreadcrumbLabel", "Breadcrumb name", "Services", 60),
      ],
    },
    {
      id: "serviceDetail",
      title: "Every service detail page",
      fields: [
        t("sdCallLabel", "Discovery call button", "Book a Free Discovery Call", 60),
        t("sdS1Eyebrow", "Section 1 label", "01 · Business Problem & Proposed Solution", 80),
        t("sdS1Title", "Section 1 title", "The Business Problem We Eliminate", 120),
        t("sdS1Box", "Section 1 box title", "Proposed Montolab Architecture", 80),
        t("sdS2Eyebrow", "Section 2 label", "02 · Automation Scope & Human Control", 80),
        t("sdS2Title", "Section 2 title", "What Gets Automated vs. What Stays With Your Team", 120),
        t("sdS2Text", "Section 2 text", "Repetitive data entry, triage, and status handoffs run automatically — while commercial decisions and sensitive client judgment always remain in your hands.", 300, true),
        t("sdS2Auto", "Automated list title", "Automated 24/7 by Montolab", 60),
        t("sdS2Human", "Human list title", "Kept Human-Approved", 60),
        t("sdS3Eyebrow", "Section 3 label", "03 · How It Works", 80),
        t("sdS3Title", "Section 3 title", "Step-by-Step System Operation", 120),
        t("sdS4Eyebrow", "Section 4 label", "04 · Connected Business Systems", 80),
        t("sdS4Title", "Section 4 title", "Relevant Integrations & Software Ecosystem", 120),
        t("sdS4Text", "Section 4 text", "We connect the platforms your team already relies on — avoiding rip-and-replace disruptions or unnecessary SaaS subscriptions.", 300, true),
        t("sdS5Eyebrow", "Section 5 label", "05 · Implementation Process", 80),
        t("sdS5Title", "Section 5 title", "How We Scope, Test, and Hand Over Your System", 120),
        t("sdDeliverableLabel", "\"Deliverable:\" label", "Deliverable:", 30),
        t("sdS6Eyebrow", "Outcomes label", "06 · Expected Outcomes", 80),
        t("sdS6Title", "Outcomes title", "Measurable Operational Improvements", 120),
        t("sdFitEyebrow", "Industry label", "Industry Fit", 60),
        t("sdFitTitle", "Industry title", "Real-World Sector Scenarios", 120),
        t("sdFaqEyebrow", "FAQ label", "07 · Service FAQ", 60),
        t("sdFaqTitle", "FAQ title ({service} = service name)", "Common Questions About {service}", 140),
        t("sdSideTitle", "Sidebar title ({service})", "Book a Free Discovery Call for {service}", 140),
        t("sdSideText", "Sidebar text", "In 25 minutes we review your current process, show what can be automated reliably, and outline a clear milestone plan.", 300, true),
        t("sdSidePoint1", "Sidebar point 1", "100% client ownership of workflows & docs", 100),
        t("sdSidePoint2", "Sidebar point 2", "Connects to your existing CRM & tools", 100),
        t("sdSidePoint3", "Sidebar point 3", "Zero obligation · 1-business-day response", 100),
        t("sdCasesLabel", "Case studies label", "Reference Blueprints", 60),
        t("sdRelatedTitle", "Related services heading", "Complementary Automation Services", 120),
        t("sdAllLabel", "All services button ({count} = number)", "All {count} Services", 60),
        t("sdBannerEyebrow", "Bottom banner label", "Ready to Automate This Workflow?", 80),
        t("sdBannerTitle", "Bottom banner title ({service})", "Eliminate manual busywork with {service}", 160),
        t("sdBannerText", "Bottom banner text", "Book a free 25-minute discovery call to review your current tools, see what gets automated, and get a clear milestone plan with zero obligation.", 300, true),
      ],
    },
  ],
};

const ALL_FIELDS: PageLabelDef[] = Object.values(PAGE_LABEL_GROUPS).flatMap((groups) =>
  groups.flatMap((g) => g.fields)
);

/** Plain-text label keys + max lengths (merged into the page API sanitizer). */
export const PAGE_LABEL_TEXT_LIMITS: Record<string, number> = Object.fromEntries(
  ALL_FIELDS.filter((f) => !f.href).map((f) => [f.key, f.max])
);
/** Link label keys (sanitized like other links/assets). */
export const PAGE_LABEL_HREF_KEYS: string[] = ALL_FIELDS.filter((f) => f.href).map((f) => f.key);

export type PageLabels = Record<string, string>;

/** Labels of one page (all its groups), with defaults for blank values. */
export function resolvePageLabels(
  rawPageDoc: PageDocument | null | undefined,
  page: keyof typeof PAGE_LABEL_GROUPS
): PageLabels {
  const live = isPageDocumentLive(rawPageDoc ?? null) ? rawPageDoc : null;
  const cfg = (live?.sections.find((s) => s.type === "hero")?.config ?? {}) as Record<string, unknown>;
  const out: PageLabels = {};
  for (const group of PAGE_LABEL_GROUPS[page]) {
    for (const f of group.fields) {
      const v = cfg[f.key];
      out[f.key] = typeof v === "string" && v.trim() ? v.trim() : f.def;
    }
  }
  return out;
}

/** Replaces {service}, {count}, … placeholders. */
export function fillLabel(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
