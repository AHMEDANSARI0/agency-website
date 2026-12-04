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
  iconStyle?: "wordmark" | "pipeline" | "nodes" | "shield" | "webhook" | "seal";
}

export interface CapabilityColumnItem {
  id: string;
  tag: string;
  title: string;
  description: string;
  glyphKey?: "crm" | "inbox" | "sync" | "guardrail";
}

/**
 * Honest architectural integration capabilities (never fake unverified client logos).
 * Verified client marks only render when uploaded explicitly by the owner in Admin.
 */
export const DEFAULT_PARTNER_MARKS: PartnerMarkItem[] = [
  {
    id: "stack-1",
    name: "CRM PIPELINES",
    subtext: "LEAD ROUTING",
    badge: "01",
    iconStyle: "pipeline",
  },
  {
    id: "stack-2",
    name: "SOP HELPDESK",
    subtext: "GROUNDED REPLIES",
    badge: "02",
    iconStyle: "shield",
  },
  {
    id: "stack-3",
    name: "WEBHOOK SYNC",
    subtext: "EVENT BUS",
    iconStyle: "nodes",
  },
  {
    id: "stack-4",
    name: "APPROVAL GATES",
    subtext: "HUMAN SIGN-OFF",
    iconStyle: "wordmark",
  },
  {
    id: "stack-5",
    name: "AUDIT LOGGING",
    badge: "LOG",
    iconStyle: "webhook",
  },
  {
    id: "stack-6",
    name: "FULL HANDOVER",
    subtext: "CLIENT OWNED",
    iconStyle: "seal",
  },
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

export const HOME_SECTION_DEFAULTS = {
  hero: {
    title:
      "Deterministic AI Workflows\nBuilt for Service Teams\nWho Need Reliability",
    subtitle:
      "We replace fragile copy-paste admin work across your CRM, inbox, and scheduling tools with policy-bounded automation and human approval gates.",
    ctaLabel: "Explore services",
    ctaHref: "/services",
    videoPillLabel: "Try live sandboxes",
    videoPillHref: "/demos",
  },
  trust_strip: {
    title: "Deterministic workflows · Human sign-off · Full client ownership",
    stat1Value: "100%",
    stat1Label: "Client-owned credentials & runbooks",
    stat2Value: "4",
    stat2Label: "Staged delivery & verification phases",
    videoCtaLabel: "Interactive lab",
    videoCtaHref: "/demos",
  },
  about: {
    badgeLabel: "/ engineering ethos /",
    title: "Practical workflow architecture\nled directly by senior\nengineering",
    paragraph1:
      "Growing consultancies, clinics, and service agencies rarely need experimental AI hype — they need dependable systems that validate enquiries, answer routine SOP questions accurately, and keep records synchronized.",
    paragraph2:
      "Every Montolab workflow combines strict schema validation, human-in-the-loop approval on sensitive actions, plain-English runbooks, and 100% client admin ownership across US, UK, and Canadian time zones.",
    ctaLabel: "About Montolab",
    ctaHref: "/about",
    integrationsHeadingTemplate:
      "Engineered to connect the operational stack\n{companyName} clients already run",
  },
  services: {
    badgeLabel: "/ core systems /",
    title: "Production workflow systems\nscoped around clear\noperational outcomes",
    ctaLabel: "View all services",
    ctaHref: "/services",
  },
  featureBanner: {
    title: "Policy-Grounded Automation\nWith Human Sign-Off Built In",
    subtitle:
      "Every inbound payload is validated against your rules, enriched with context, and routed cleanly — escalating edge cases to your team instead of guessing.",
    ctaLabel: "Open interactive sandboxes",
    ctaHref: "/demos",
  },
  projects: {
    badgeLabel: "/ blueprints & work /",
    title: "Published architectures\nand verified workflow\nspecifications",
    subtitle:
      "Transparent reference blueprints and authorized deployments — zero fabricated client logos or unverified claims.",
    counterValue: 3,
    counterLabel: "Published architectures",
    ctaLabel: "Inspect blueprints",
    ctaHref: "/case-studies",
  },
  team: {
    badgeLabel: "/ leadership /",
    title:
      "Direct principal ownership\non every workflow\narchitecture",
    counterValue: 1,
    counterLabel: "Principal architect",
    ctaLabel: "Meet leadership",
    ctaHref: "/team",
  },
  blog: {
    badgeLabel: "/ engineering notes /",
    title:
      "Practical playbooks on\ndeterministic workflows,\nguardrails & CRM ops",
    ctaLabel: "Read all guides",
    ctaHref: "/blog",
  },
} as const;

export function resolveHomeTitle(
  section: PageSectionBlock | undefined,
  key: keyof typeof LEGACY_HOME_SEED_TITLES,
  fallbackDefault: string
): string {
  const raw = section?.title?.trim() || "";
  if (
    !raw ||
    raw === key ||
    raw === LEGACY_HOME_SEED_TITLES[key] ||
    raw === "Insights on practical AI systems & intelligent operations"
  ) {
    return fallbackDefault;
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

const GLYPH_KEYS: Array<CapabilityColumnItem["glyphKey"]> = [
  "crm",
  "inbox",
  "sync",
  "guardrail",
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
      glyphKey: item.glyphKey ?? GLYPH_KEYS[idx % GLYPH_KEYS.length],
    }));
  }
  if (pillars.length >= 4) {
    return pillars.slice(0, 4).map((p, idx) => ({
      id: p.id,
      tag: `0${p.number}`,
      title: p.name,
      description: p.shortSummary,
      glyphKey: GLYPH_KEYS[idx % GLYPH_KEYS.length],
    }));
  }
  if (services.length >= 4) {
    return services.slice(0, 4).map((s, idx) => ({
      id: s.id,
      tag: s.badgeLabel || `0${idx + 1}`,
      title: s.title,
      description: s.shortSummary,
      glyphKey: GLYPH_KEYS[idx % GLYPH_KEYS.length],
    }));
  }
  return [
    {
      id: "cap-1",
      tag: settings.companyName,
      title: "Lead Intake & Routing",
      description:
        "Capture, validate, and score inbound enquiries into your CRM within seconds with duplicate checks.",
      glyphKey: "crm",
    },
    {
      id: "cap-2",
      tag: "SOP",
      title: "Policy-Bounded Replies",
      description:
        "Answer routine customer questions strictly from approved runbooks while escalating sensitive threads.",
      glyphKey: "inbox",
    },
    {
      id: "cap-3",
      tag: "Sync",
      title: "Cross-Stack Sync",
      description:
        "Keep calendars, CRMs, ticketing desks, and notifications synchronized without brittle manual handoffs.",
      glyphKey: "sync",
    },
    {
      id: "cap-4",
      tag: "Safe",
      title: "Human Approval Gates",
      description:
        "Every critical action supports human-in-the-loop review, transparent audit logs, and full client ownership.",
      glyphKey: "guardrail",
    },
  ];
}
