import type { PageSectionBlock } from "@/types/content";
import { NEURAL_HOME_SLUG } from "@/features/home-neural/neural-blocks";
import { buildNeuralHomeSections } from "@/features/home-neural/neural-defaults";

export type StudioViewport = "desktop" | "tablet" | "mobile";
export type StudioLayoutMode = "split" | "canvas" | "inspector";
export type SidebarTab = "sections" | "globe_studio" | "seo";

export interface StudioFeedback {
  type: "success" | "error";
  message: string;
}

/** Every public route the studio can preview, with default hero copy. */
export const PREVIEWABLE_SITE_ROUTES: {
  slug: string;
  label: string;
  path: string;
  defaultTitle: string;
  defaultSubtitle: string;
}[] = [
  { slug: "home", label: "Home Page (/)", path: "/", defaultTitle: "Home", defaultSubtitle: "AI workflows that answer every lead, update your CRM and alert your team." },
  // Phase 45: the home design (the only home page design; edited in the theme editor on its draft preview).
  { slug: NEURAL_HOME_SLUG, label: "Home Page (/)", path: `/page-preview/${NEURAL_HOME_SLUG}`, defaultTitle: "Home", defaultSubtitle: "" },
  { slug: "services", label: "Services (/services)", path: "/services", defaultTitle: "Workflow & AI Systems Built Around Real Business Bottlenecks", defaultSubtitle: "Core automation and custom software services, built with human approval gates and full client ownership." },
  { slug: "solutions", label: "Solutions (/solutions)", path: "/solutions", defaultTitle: "Practical Automation Playbooks by Industry", defaultSubtitle: "Tailored workflows for service businesses, consultancies, and agencies." },
  { slug: "case-studies", label: "Case Studies (/case-studies)", path: "/case-studies", defaultTitle: "Case Studies, Prototypes & Workflow Blueprints", defaultSubtitle: "Transparent operational breakdowns explicitly labeled to distinguish authorized client builds from internal prototypes." },
  { slug: "pricing", label: "Pricing (/pricing)", path: "/pricing", defaultTitle: "Simple, Written Scope Before Any Build Starts", defaultSubtitle: "Fixed-scope automation packages with clear deliverables and zero vendor lock-in." },
  { slug: "how-it-works", label: "How It Works (/how-it-works)", path: "/how-it-works", defaultTitle: "From Bottleneck Review to Live Workflow in Weeks", defaultSubtitle: "Our 4-phase engineering process for auditing, building, testing, and handing over dependable AI workflows." },
  { slug: "demos", label: "Live Demos (/demos)", path: "/demos", defaultTitle: "Test Five Live Workflow Simulators in Your Browser", defaultSubtitle: "Experience lead scoring, grounded FAQ support, workflow orchestration, and ROI modeling hands-on." },
  { slug: "blog", label: "Blog & Guides (/blog)", path: "/blog", defaultTitle: "Practical Implementation Guides & Operations Notes", defaultSubtitle: "Actionable articles on lead qualification, policy-grounded support, and deterministic guardrails." },
  { slug: "about", label: "About (/about)", path: "/about", defaultTitle: "Practical Engineering for Businesses That Value Reliability", defaultSubtitle: "Founded by Ahmed Ansari to replace manual inbox chaos with dependable, human-approved business systems." },
  { slug: "team", label: "Team (/team)", path: "/team", defaultTitle: "Founder-Led Engineering With Direct Accountability", defaultSubtitle: "Meet the leadership behind Montolab’s automation systems." },
  { slug: "faq", label: "FAQ (/faq)", path: "/faq", defaultTitle: "Straight Answers Before We Talk", defaultSubtitle: "Clear answers on data privacy, AI guardrails, ownership, timelines, and support." },
  { slug: "contact", label: "Contact (/contact)", path: "/contact", defaultTitle: "Book a Free Workflow Review or Share Your Bottleneck", defaultSubtitle: "Tell us where slow follow-ups or manual copy-pasting cost your team hours." },
  { slug: "privacy-policy", label: "Privacy Policy (/privacy-policy)", path: "/privacy-policy", defaultTitle: "Privacy Policy", defaultSubtitle: "Effective Date: November 22, 2026 · Legal & Data Governance." },
  { slug: "terms-of-service", label: "Terms of Service (/terms-of-service)", path: "/terms-of-service", defaultTitle: "Terms of Service", defaultSubtitle: "Effective Date: November 22, 2026 · Legal & Engagement Terms." },
  { slug: "cookie-policy", label: "Cookie Policy (/cookie-policy)", path: "/cookie-policy", defaultTitle: "Cookie & Local Storage Policy", defaultSubtitle: "Effective Date: November 22, 2026 · Privacy & Storage Controls." },
];

export function buildDefaultInnerPageSections(slug: string): PageSectionBlock[] {
  if (slug === NEURAL_HOME_SLUG) return buildNeuralHomeSections();
  const meta = PREVIEWABLE_SITE_ROUTES.find((r) => r.slug === slug);
  const blocks: PageSectionBlock[] = [
    {
      id: `sec_${slug}_hero`,
      type: "hero",
      title: meta?.defaultTitle ?? slug,
      subtitle: meta?.defaultSubtitle ?? "",
      isVisible: true,
      order: 1,
      config: {},
    },
  ];
  if (slug !== "contact") {
    blocks.push({
      id: `sec_${slug}_cta`,
      type: "cta_banner",
      title: "Ready to Map Your First Workflow?",
      subtitle:
        "Book a free 25-minute review and receive a clear, written scope tailored to your stack.",
      isVisible: true,
      order: 2,
      config: {},
    });
  }
  return blocks;
}
