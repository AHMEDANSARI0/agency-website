import type { FooterConfig, NavItem, SiteSettings } from "@/types/content";
import { resolveFooterExtras } from "@/features/admin/footer-extra";

export const DEFAULT_SOLUTIONS_FOOTER_LINKS: NavItem[] = [
  { id: "ft_sol_1", label: "Industry Playbooks", href: "/solutions", order: 1, isVisible: true },
  { id: "ft_sol_2", label: "Delivery Methodology", href: "/how-it-works", order: 2, isVisible: true },
  { id: "ft_sol_3", label: "Scopes & Pricing", href: "/pricing", order: 3, isVisible: true },
  { id: "ft_sol_4", label: "Interactive Demos Hub", href: "/demos", order: 4, isVisible: true },
  { id: "ft_sol_5", label: "Savings Calculator", href: "/demos?tab=savings-calculator", order: 5, isVisible: true },
  { id: "ft_sol_6", label: "Readiness Assessment", href: "/demos?tab=readiness-assessment", order: 6, isVisible: true },
];

/**
 * Phase 47 — the footer of a FRESH install (no footer saved in Admin yet):
 * Services, Industries, Company, Resources, Legal + contact and social, with
 * neutral wording (no industry-specific text). As soon as the owner saves the
 * footer once, their own headings and links are used — a saved footer never
 * falls back to these.
 */
export const STARTER_FOOTER_HEADINGS = {
  contactHeading: "Contact",
  servicesHeading: "Services",
  solutionsHeading: "Industries",
  companyHeading: "Company",
  resourcesHeading: "Resources",
  legalHeading: "Legal",
} as const;

export const STARTER_INDUSTRY_FOOTER_LINKS: NavItem[] = [
  // Only real pages (no redirects such as /work → /case-studies, which Resources already links).
  { id: "ft_ind_1", label: "Industries we serve", href: "/solutions", order: 1, isVisible: true },
];

export const STARTER_RESOURCE_FOOTER_LINKS: NavItem[] = [
  { id: "ft_res_1", label: "Blog", href: "/blog", order: 1, isVisible: true },
  { id: "ft_res_2", label: "Case studies", href: "/case-studies", order: 2, isVisible: true },
  { id: "ft_res_3", label: "Live demos", href: "/demos", order: 3, isVisible: true },
  { id: "ft_res_4", label: "Pricing", href: "/pricing", order: 4, isVisible: true },
];

export const DEFAULT_FOOTER_CONFIG: FooterConfig = {
  trustBadgeText: "Human Approval Gates · 100% Client-Owned Systems",
  contactHeading: "Direct Contact",
  founderPrefix: "Founder:",
  servicesHeading: "Core Systems",
  solutionsHeading: "Solutions & Lab",
  companyHeading: "Company & proof",
  legalHeading: "Governance",
  copyrightOverride: "",
  // Phase 39: no note unless the owner writes one (an empty saved value hides it).
  bottomNote: "",
  rssLabel: "Insights RSS Feed",
  showRssLink: true,
  showCookieLink: true,
  solutionsLinks: DEFAULT_SOLUTIONS_FOOTER_LINKS,
  subscribeHeading: "Subscribe for latest\nupdates & insights",
  subscribeSubtitle: "",
  subscribePlaceholder: "Email",
  subscribeButtonLabel: "Subscribe",
  showSubscribeBox: true,
  showTopCtaButtons: true,
  resourcesHeading: "Resources",
};

function pickStr(val: unknown, fallback: string): string {
  return typeof val === "string" && val.trim().length > 0 ? val.trim() : fallback;
}

export function resolveFooterConfig(
  settings?: Partial<SiteSettings> | null
): FooterConfig {
  const raw = settings?.footerConfig;
  // Phase 47: nothing saved yet (fresh install) → the neutral starter footer.
  const fresh = !raw;
  const fallback: Pick<FooterConfig, keyof typeof STARTER_FOOTER_HEADINGS> = fresh
    ? STARTER_FOOTER_HEADINGS
    : { ...DEFAULT_FOOTER_CONFIG, resourcesHeading: DEFAULT_FOOTER_CONFIG.resourcesHeading };
  const solutionsLinks =
    Array.isArray(raw?.solutionsLinks) && raw.solutionsLinks.length > 0
      ? raw.solutionsLinks
      : fresh
        ? STARTER_INDUSTRY_FOOTER_LINKS
        : DEFAULT_SOLUTIONS_FOOTER_LINKS;
  const resourcesLinks = Array.isArray(raw?.resourcesLinks)
    ? raw.resourcesLinks
    : fresh
      ? STARTER_RESOURCE_FOOTER_LINKS
      : [];

  return {
    ...resolveFooterExtras(raw),
    trustBadgeText: pickStr(raw?.trustBadgeText, DEFAULT_FOOTER_CONFIG.trustBadgeText),
    contactHeading: pickStr(raw?.contactHeading, fallback.contactHeading),
    founderPrefix: pickStr(raw?.founderPrefix, DEFAULT_FOOTER_CONFIG.founderPrefix),
    servicesHeading: pickStr(raw?.servicesHeading, fallback.servicesHeading),
    solutionsHeading: pickStr(raw?.solutionsHeading, fallback.solutionsHeading),
    companyHeading: pickStr(raw?.companyHeading, fallback.companyHeading),
    legalHeading: pickStr(raw?.legalHeading, fallback.legalHeading),
    resourcesHeading: pickStr(raw?.resourcesHeading, fallback.resourcesHeading || "Resources"),
    resourcesLinks,
    showResourcesColumn: raw?.showResourcesColumn !== false,
    copyrightOverride:
      typeof raw?.copyrightOverride === "string" ? raw.copyrightOverride.trim() : "",
    bottomNote:
      typeof raw?.bottomNote === "string" ? raw.bottomNote.trim() : DEFAULT_FOOTER_CONFIG.bottomNote,
    rssLabel: pickStr(raw?.rssLabel, DEFAULT_FOOTER_CONFIG.rssLabel),
    showRssLink:
      typeof raw?.showRssLink === "boolean"
        ? raw.showRssLink
        : DEFAULT_FOOTER_CONFIG.showRssLink,
    showCookieLink:
      typeof raw?.showCookieLink === "boolean"
        ? raw.showCookieLink
        : DEFAULT_FOOTER_CONFIG.showCookieLink,
    solutionsLinks,
    subscribeHeading: pickStr(
      raw?.subscribeHeading,
      DEFAULT_FOOTER_CONFIG.subscribeHeading ||
        "Subscribe for latest\nupdates & insights"
    ),
    subscribeSubtitle:
      typeof raw?.subscribeSubtitle === "string"
        ? raw.subscribeSubtitle.trim()
        : "",
    subscribePlaceholder: pickStr(
      raw?.subscribePlaceholder,
      DEFAULT_FOOTER_CONFIG.subscribePlaceholder || "Email"
    ),
    subscribeButtonLabel: pickStr(
      raw?.subscribeButtonLabel,
      DEFAULT_FOOTER_CONFIG.subscribeButtonLabel || "Subscribe"
    ),
    showSubscribeBox:
      typeof raw?.showSubscribeBox === "boolean" ? raw.showSubscribeBox : true,
    showServicesColumn: raw?.showServicesColumn !== false,
    showSolutionsColumn: raw?.showSolutionsColumn !== false,
    showCompanyColumn: raw?.showCompanyColumn !== false,
    showLegalColumn: raw?.showLegalColumn !== false,
    showContactColumn: raw?.showContactColumn !== false,
    showTopCtaButtons:
      typeof raw?.showTopCtaButtons === "boolean"
        ? raw.showTopCtaButtons
        : true,
  };
}

/**
 * Text under the subscribe heading: plain intro + highlighted (gradient) part.
 * Blank fields use Site settings (positioning / tagline). An old single
 * "subscribeSubtitle" still works until the owner edits the new fields.
 */
export function resolveFooterIntro(
  fc: FooterConfig,
  settings: Pick<SiteSettings, "positioning" | "tagline">
): { intro: string; highlight: string } {
  if (fc.showSubscribeIntro === false) return { intro: "", highlight: "" };
  const legacy = fc.subscribeSubtitle?.trim() || "";
  const usesNew = Boolean(fc.subscribeIntro?.trim() || fc.subscribeHighlight?.trim());
  const intro = fc.subscribeIntro?.trim() || (legacy && !usesNew ? legacy : settings.positioning);
  const highlight =
    fc.showSubscribeHighlight === false
      ? ""
      : fc.subscribeHighlight?.trim() || (legacy && !usesNew ? "" : settings.tagline);
  return { intro: intro || "", highlight: highlight || "" };
}
