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
}

export interface CapabilityColumnItem {
  id: string;
  tag: string;
  title: string;
  description: string;
}

export const DEFAULT_PARTNER_MARKS: PartnerMarkItem[] = [
  { id: "pm-1", name: "MINIMIZE", subtext: "INTERIOR" },
  { id: "pm-2", name: "Nordyne", subtext: "Defense Dynamics", badge: "ND2" },
  { id: "pm-3", name: "Metriks", subtext: "Data Center" },
  { id: "pm-4", name: "QUO", subtext: "LEGAL FIRM" },
  { id: "pm-5", name: "AGRIMAX", badge: "AG" },
  { id: "pm-6", name: "VINTAGE", subtext: "STUDIO" },
];

const LEGACY_HOME_SEED_TITLES: Record<string, string> = {
  hero: "Automate the work. Accelerate the business.",
  trust_strip: "Trusted tools, connected into one workflow",
  problems_outcomes: "Replace repetitive work with measurable outcomes",
  flagship_systems: "Three Flagship Automation Services",
  interactive_demos_preview: "Interactive Lead Scorer Preview",
  case_studies_highlight: "Workflow Blueprints & Founder Accountability",
};

export const NEUROS_HOME_SECTION_DEFAULTS = {
  hero: {
    title:
      "Unleash the Power of AI: Transforming Businesses with Intelligent Solutions",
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
    stat2Value: "150K",
    stat2Label: "Active workflows every month",
    videoCtaLabel: "Watch video",
    videoCtaHref: "/demos",
  },
  about: {
    badgeLabel: "/ about /",
    title: "With diverse talents and a shared passion for excellence",
    paragraph1:
      "Artificial Intelligence refers to the development of computer systems that can perform tasks that would typically require human intelligence. It involves reliable workflows and models that enable teams to qualify leads, route decisions, and execute faster.",
    paragraph2:
      "Every deployment combines deterministic automation with human-in-the-loop approval gates, clear audit trails, and full client ownership across your CRM, inbox, and operations stack.",
    ctaLabel: "Explore more",
    ctaHref: "/about",
  },
  services: {
    badgeLabel: "/ services /",
    title: "Special neural features for your services",
    ctaLabel: "Explore more",
    ctaHref: "/services",
  },
  featureBanner: {
    title: "It's blow your mind! Meet Neural Networks",
    subtitle:
      "Inputs are validated against your policies, enriched with context, and routed cleanly with human approval where it matters.",
    ctaLabel: "Try live sandbox",
    ctaHref: "/demos",
  },
  projects: {
    badgeLabel: "/ projects /",
    title: "Pioneering projects for Intelligent solutions",
    subtitle:
      "End-to-end automation architectures engineered for measurable operational clarity.",
    counterLabel: "Completed blueprints",
    ctaLabel: "Explore more",
    ctaHref: "/case-studies",
  },
  team: {
    badgeLabel: "/ team /",
    title:
      "The Neural Network experts: uniting talent for intelligent solutions",
    counterLabel: "Dedicated specialists",
    ctaLabel: "More about",
    ctaHref: "/team",
  },
  blog: {
    badgeLabel: "/ blog /",
    title: "Insights on practical AI systems & intelligent operations",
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
  if (!raw || raw === LEGACY_HOME_SEED_TITLES[key]) {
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

export function resolveCapabilityColumns(
  config: Record<string, unknown> | undefined,
  pillars: ServiceCategoryPillar[],
  services: ServiceItem[],
  settings: SiteSettings
): CapabilityColumnItem[] {
  if (Array.isArray(config?.capabilities) && config.capabilities.length > 0) {
    return config.capabilities as CapabilityColumnItem[];
  }
  if (pillars.length >= 4) {
    return pillars.slice(0, 4).map((p) => ({
      id: p.id,
      tag: `0${p.number}`,
      title: p.name,
      description: p.shortSummary,
    }));
  }
  if (services.length >= 4) {
    return services.slice(0, 4).map((s, idx) => ({
      id: s.id,
      tag: s.badgeLabel || `0${idx + 1}`,
      title: s.title,
      description: s.shortSummary,
    }));
  }
  return [
    {
      id: "cap-1",
      tag: settings.companyName,
      title: "Lead Intake & Routing",
      description:
        "Instant qualification, deduplicated CRM creation, and real-time team handoffs.",
    },
    {
      id: "cap-2",
      tag: "Guardrails",
      title: "Human Approval Gates",
      description:
        "Sensitive quotes and exceptions pause cleanly for one-click staff review.",
    },
    {
      id: "cap-3",
      tag: "Sync",
      title: "Cross-Stack Orchestration",
      description:
        "Keep forms, CRM pipelines, Slack/WhatsApp alerts, and reporting synchronized.",
    },
    {
      id: "cap-4",
      tag: "Ownership",
      title: "100% Client-Owned Code",
      description:
        "Transparent runbooks, prompts, and credentials deployed in your own workspace.",
    },
  ];
}
