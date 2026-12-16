import type { PageSectionType } from "@/types/content";

/**
 * Section types the theme editor / pages can add, with their catalog names.
 * Phase 45: the Classic home flow (partner strip, about, feature banner, …)
 * and its 9-section default layout were removed.
 */
export const SECTION_CATALOG: {
  type: PageSectionType;
  label: string;
  description: string;
}[] = [
  {
    type: "hero",
    label: "1. Montolab Hero & Inline Video Pills",
    description:
      "Homepage wave headline, inline ribbon/video pills, and Discover / Watch video CTAs.",
  },
  {
    type: "flagship_systems",
    label: "4. / services / Slashed Hover Rows",
    description:
      "Light #F0F1F4 island with / 01 / slashed service rows and circular arrow reveals.",
  },
  {
    type: "case_studies_highlight",
    label: "6. / projects / Dark 4-Card Showcase",
    description:
      "Charcoal #18181B island with coral 302 stroke counter and 4 blueprint cards.",
  },
  {
    type: "faq_section",
    label: "8. / blog / Editorial Island",
    description:
      "Light #F0F1F4 island with 3 dated editorial cards (or FAQ accordion mode).",
  },
  {
    type: "cta_banner",
    label: "9. Standalone Closing Banner (Optional)",
    description:
      "Optional extra conversion card above the Montolab Subscribe Footer.",
  },
  {
    type: "insights_preview",
    label: "Latest Blog & Guides Grid (Optional)",
    description: "Recent published articles from /blog.",
  },
  {
    type: "team_preview",
    label: "Published Team Preview (Optional)",
    description: "Show published team members using their own profiles and photos.",
  },
  {
    type: "testimonials",
    label: "Verified Partner Feedback (Optional)",
    description: "Authorized client quotes only.",
  },
  {
    type: "rich_text",
    label: "Custom Editorial Block (Markdown)",
    description: "Safe custom copy block rendered via sanitized Markdown.",
  },
];
