import type {
  PageSectionBlock,
  ServiceCategoryPillar,
  ServiceItem,
  SiteSettings,
} from "@/types/content";

export interface PartnerMarkItem {
  id: string;
  name: string;
  subtext?: string;
  badge?: string;
  logoUrl?: string;
  iconStyle?: "wordmark" | "nd2" | "metriks" | "quo" | "agrimax" | "crest";
}

export interface CapabilityColumnItem {
  id: string;
  tag: string;
  title: string;
  description: string;
  brandKey?: "atlassian" | "windows" | "microsoft" | "intel";
}

export const DEFAULT_PARTNER_MARKS: PartnerMarkItem[] = [
  { id: "pm-1", name: "MINIMIZE", subtext: "INTERIOR", iconStyle: "wordmark" },
  {
    id: "pm-2",
    name: "Nordyne",
    subtext: "Defense Dynamics",
    badge: "ND2",
    iconStyle: "nd2",
  },
  { id: "pm-3", name: "Metriks", subtext: "Data Center", iconStyle: "metriks" },
  { id: "pm-4", name: "QUO", subtext: "LEGAL FIRM", iconStyle: "quo" },
  { id: "pm-5", name: "AGRIMAX", badge: "AG", iconStyle: "agrimax" },
  { id: "pm-6", name: "VINTAGE", subtext: "STUDIO", iconStyle: "crest" },
];

const LEGACY_HOME_SEED_TITLES: Record<string, string> = {
  hero: "Automate the work. Accelerate the business.",
  trust_strip: "Trusted tools, connected into one workflow",
  problems_outcomes: "Replace repetitive work with measurable outcomes",
  flagship_systems: "Three Flagship Automation Services",
  interactive_demos_preview: "Interactive Lead Scorer Preview",
  case_studies_highlight: "Workflow Blueprints & Founder Accountability",
  how_it_works: "How We Scope, Build, and Hand Over",
  faq_section: "Frequently Asked Questions",
};

export const NEUROS_HOME_SECTION_DEFAULTS = {
  hero: {
    title:
      "Unleash the Power of AI:\nTransforming Businesses with\nIntelligent Solutions",
    subtitle:
      "Highlight the potential benefits of Neural Networks, such as improved decision-making, predictive analytics, and automation.",
    ctaLabel: "Discover",
    ctaHref: "/services",
    videoPillLabel: "Watch video",
    videoPillHref: "/demos",
  },
  trust_strip: {
    title: "Artificial Intelligence in shaping the future of technology",
    stat1Value: "1K+",
    stat1Label: "Realized projects",
    stat2Value: "250K",
    stat2Label: "Active workflows every day",
    videoCtaLabel: "Watch video",
    videoCtaHref: "/demos",
  },
  about: {
    badgeLabel: "/ about /",
    title: "With diverse talents and a shared\npassion for excellence",
    paragraph1:
      "Artificial Intelligence refers to the development of computer systems that can perform tasks that would typically require human intelligence. It involves reliable workflows and models that enable teams to qualify leads, route decisions, and execute faster.",
    paragraph2:
      "Every deployment combines deterministic automation with human-in-the-loop approval gates, clear audit trails, and full client ownership across your CRM, inbox, and operations stack.",
    ctaLabel: "Explore more",
    ctaHref: "/about",
    integrationsHeadingTemplate:
      "2,000 companies use {companyName}\nto power their integrations",
  },
  services: {
    badgeLabel: "/ services /",
    title: "Special neural features\nfor your services",
    ctaLabel: "Explore more",
    ctaHref: "/services",
  },
  featureBanner: {
    title: "It's blow your mind!\nMeet Neural Networks",
    subtitle:
      "Inputs are validated against your policies, enriched with context, and routed cleanly with human approval where it matters.",
    ctaLabel: "",
    ctaHref: "/demos",
  },
  projects: {
    badgeLabel: "/ projects /",
    title: "Pioneering projects for\nIntelligent solutions",
    subtitle:
      "End-to-end automation architectures engineered for measurable operational clarity.",
    counterValue: 302,
    counterLabel: "Published blueprints",
    ctaLabel: "Explore more",
    ctaHref: "/case-studies",
  },
  team: {
    badgeLabel: "/ team /",
    title:
      "The Neural Network\nexperts: uniting\ntalent for intelligent\nsolutions",
    counterValue: 250,
    counterLabel: "Awesome team members",
    ctaLabel: "More about",
    ctaHref: "/team",
  },
  blog: {
    badgeLabel: "/ blog /",
    title:
      "Exploring the frontiers\nof artificial Intelligence:\nInsights, innovations and impact",
    ctaLabel: "More articles",
    ctaHref: "/blog",
  },
} as const;

export function resolveHomeTitle(
  section: PageSectionBlock | undefined,
  key: keyof typeof LEGACY_HOME_SEED_TITLES,
  neurosDefault: string
): string {
  const raw = section?.title?.trim() || "";
  if (
    !raw ||
    raw === key ||
    raw === LEGACY_HOME_SEED_TITLES[key] ||
    raw === "Insights on practical AI systems & intelligent operations"
  ) {
    return neurosDefault;
  }
  return raw;
}

export function resolvePartnerItems(
  config?: Record<string, unknown>
): PartnerMarkItem[] {
  if (Array.isArray(config?.partnerItems) && config.partnerItems.length > 0) {
    return config.partnerItems as PartnerMarkItem[];
  }
  return DEFAULT_PARTNER_MARKS;
}

const BRAND_KEYS: Array<CapabilityColumnItem["brandKey"]> = [
  "atlassian",
  "windows",
  "microsoft",
  "intel",
];

export function resolveCapabilityColumns(
  config: Record<string, unknown> | undefined,
  pillars: ServiceCategoryPillar[],
  services: ServiceItem[],
  settings: SiteSettings
): CapabilityColumnItem[] {
  if (Array.isArray(config?.capabilities) && config.capabilities.length > 0) {
    return (config.capabilities as CapabilityColumnItem[]).map((item, idx) => ({
      ...item,
      brandKey: item.brandKey ?? BRAND_KEYS[idx % BRAND_KEYS.length],
    }));
  }
  if (pillars.length >= 4) {
    return pillars.slice(0, 4).map((p, idx) => ({
      id: p.id,
      tag: `0${p.number}`,
      title: p.name,
      description: p.shortSummary,
      brandKey: BRAND_KEYS[idx % BRAND_KEYS.length],
    }));
  }
  if (services.length >= 4) {
    return services.slice(0, 4).map((s, idx) => ({
      id: s.id,
      tag: s.badgeLabel || `0${idx + 1}`,
      title: s.title,
      description: s.shortSummary,
      brandKey: BRAND_KEYS[idx % BRAND_KEYS.length],
    }));
  }
  return [
    {
      id: "cap-1",
      tag: settings.companyName,
      title: "Strategic Planning",
      description:
        "Capture, score, and route high-intent enquiries into your CRM within seconds with complete auditability.",
      brandKey: "atlassian",
    },
    {
      id: "cap-2",
      tag: "AI",
      title: "Operational Efficiency",
      description:
        "Answer routine customer questions strictly from approved SOPs while escalating sensitive threads to your team.",
      brandKey: "windows",
    },
    {
      id: "cap-3",
      tag: "Sync",
      title: "Market Intelligence",
      description:
        "Keep calendars, CRMs, ticketing desks, and notifications synchronized without brittle manual handoffs.",
      brandKey: "microsoft",
    },
    {
      id: "cap-4",
      tag: "Safe",
      title: "Risk Management",
      description:
        "Every critical action supports human-in-the-loop review, transparent logs, and complete client ownership.",
      brandKey: "intel",
    },
  ];
}
