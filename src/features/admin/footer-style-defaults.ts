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
};

function pickStr(val: unknown, fallback: string): string {
  return typeof val === "string" && val.trim().length > 0 ? val.trim() : fallback;
}

export function resolveFooterConfig(
  settings?: Partial<SiteSettings> | null
): FooterConfig {
  const raw = settings?.footerConfig;
  const solutionsLinks =
    Array.isArray(raw?.solutionsLinks) && raw.solutionsLinks.length > 0
      ? raw.solutionsLinks
      : DEFAULT_SOLUTIONS_FOOTER_LINKS;

  return {
    ...resolveFooterExtras(raw),
    trustBadgeText: pickStr(raw?.trustBadgeText, DEFAULT_FOOTER_CONFIG.trustBadgeText),
    contactHeading: pickStr(raw?.contactHeading, DEFAULT_FOOTER_CONFIG.contactHeading),
    founderPrefix: pickStr(raw?.founderPrefix, DEFAULT_FOOTER_CONFIG.founderPrefix),
    servicesHeading: pickStr(raw?.servicesHeading, DEFAULT_FOOTER_CONFIG.servicesHeading),
    solutionsHeading: pickStr(raw?.solutionsHeading, DEFAULT_FOOTER_CONFIG.solutionsHeading),
    companyHeading: pickStr(raw?.companyHeading, DEFAULT_FOOTER_CONFIG.companyHeading),
    legalHeading: pickStr(raw?.legalHeading, DEFAULT_FOOTER_CONFIG.legalHeading),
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
