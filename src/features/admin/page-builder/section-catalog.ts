import type { PageSectionBlock, PageSectionType } from "@/types/content";

/** Section types offered by the page builder (first 9 = canonical home flow). */
export const SECTION_CATALOG: {
  type: PageSectionType;
  label: string;
  description: string;
  coreOrder?: number;
}[] = [
  {
    type: "hero",
    label: "1. Montolab Hero & Inline Video Pills",
    description:
      "Homepage wave headline, inline ribbon/video pills, and Discover / Watch video CTAs.",
    coreOrder: 1,
  },
  {
    type: "trust_strip",
    label: "2. Partner Strip, Marquee & 3-Col Bento",
    description:
      "6 partner logos, infinite stroke marquee, architect card, stats & neural core bento.",
    coreOrder: 2,
  },
  {
    type: "problems_outcomes",
    label: "3. / about / Metaball & 4 Brand Integrations",
    description:
      "3D coral metaball cluster, editorial copy, and Atlassian/Windows/Microsoft/Intel row.",
    coreOrder: 3,
  },
  {
    type: "flagship_systems",
    label: "4. / services / Slashed Hover Rows",
    description:
      "Light #F0F1F4 island with / 01 / slashed service rows and circular arrow reveals.",
    coreOrder: 4,
  },
  {
    type: "interactive_demos_preview",
    label: "5. 3D Neural Tubes Feature Banner",
    description:
      "Full-width rounded-26px 3D crimson/blue neural tubes showcase banner.",
    coreOrder: 5,
  },
  {
    type: "case_studies_highlight",
    label: "6. / projects / Dark 4-Card Showcase",
    description:
      "Charcoal #18181B island with coral 302 stroke counter and 4 blueprint cards.",
    coreOrder: 6,
  },
  {
    type: "how_it_works",
    label: "7. / team / 5-Card Staggered Masonry",
    description:
      "Coral 250 stroke counter + 5-card asymmetric portrait masonry grid.",
    coreOrder: 7,
  },
  {
    type: "faq_section",
    label: "8. / blog / Editorial Island",
    description:
      "Light #F0F1F4 island with 3 dated editorial cards (or FAQ accordion mode).",
    coreOrder: 8,
  },
  {
    type: "cta_banner",
    label: "9. Standalone Closing Banner (Optional)",
    description:
      "Optional extra conversion card above the Montolab Subscribe Footer.",
    coreOrder: 9,
  },
  {
    type: "roi_framing",
    label: "Full Pricing Tier Grid (Optional)",
    description: "Expanded starting tiers wired to Admin Settings -> Pricing.",
  },
  {
    type: "services_overview",
    label: "5 Practice Pillars Matrix (Optional)",
    description: "Modular practice pillars capability grid.",
  },
  {
    type: "workflow_demo",
    label: "Pipeline Architecture Strip (Optional)",
    description: "Connected CRM, inbox, and webhook orchestration diagram.",
  },
  {
    type: "industry_use_cases",
    label: "Industry Playbook Cards (Optional)",
    description: "Sector-specific use cases.",
  },
  {
    type: "architecture_governance",
    label: "Human-in-the-Loop Governance (Optional)",
    description: "Approval gates, audit logs, and deterministic fallbacks.",
  },
  {
    type: "founder_intro",
    label: "Standalone Founder Section (Optional)",
    description: "Expanded founder biography block.",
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

export const CLEAN_HOME_9_SECTIONS: PageSectionBlock[] = [
  { id: "sec-hero", type: "hero", title: "Automate the work. Accelerate the business.", isVisible: true, order: 1, config: {} },
  { id: "sec-trust", type: "trust_strip", title: "Trusted tools, connected into one workflow", isVisible: true, order: 2, config: {} },
  { id: "sec-outcomes", type: "problems_outcomes", title: "Replace repetitive work with measurable outcomes", isVisible: true, order: 3, config: {} },
  { id: "sec-flagship", type: "flagship_systems", title: "Three Flagship Automation Services", isVisible: true, order: 4, config: {} },
  { id: "sec-demos-preview", type: "interactive_demos_preview", title: "Interactive Lead Scorer Preview", isVisible: true, order: 5, config: {} },
  { id: "sec-cases", type: "case_studies_highlight", title: "Workflow Blueprints & Founder Accountability", isVisible: true, order: 6, config: {} },
  { id: "sec-how", type: "how_it_works", title: "Four-Phase Delivery Process", isVisible: true, order: 7, config: {} },
  { id: "sec-faq", type: "faq_section", title: "Frequently Asked Questions", isVisible: true, order: 8, config: {} },
  { id: "sec-cta", type: "cta_banner", title: "Start with one bottleneck. Leave with a clear, written automation plan.", isVisible: true, order: 9, config: {} },
];
