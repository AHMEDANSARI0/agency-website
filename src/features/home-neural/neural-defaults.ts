import type { PageSectionBlock } from "@/types/content";
import {
  NEURAL_BLOCK_TYPE,
  NEURAL_KIND_SCHEMAS,
  type NeuralBlockKind,
  type NeuralItem,
} from "@/features/home-neural/neural-blocks";

const IMG = "/images/home-neural";

function item(id: string, fields: Partial<NeuralItem>): NeuralItem {
  return { id, title: "", text: "", value: "", label: "", imageUrl: "", href: "", tag: "", ...fields };
}

interface BlockSeed {
  title: string;
  subtitle?: string;
  config: Record<string, unknown>;
}

/** Montolab copy for every block design (also used when a block is added). */
export const NEURAL_BLOCK_DEFAULTS: Record<NeuralBlockKind, BlockSeed> = {
  hero: {
    title: "Hero slider",
    config: {
      eyebrow: "Montolab AI",
      ctaLabel: "Discover",
      ctaHref: "/services",
      items: [
        item("slide_1", {
          title: "Empowering businesses\nwith intelligent AI workflows",
          text: "Our automation services are designed to take you from manual follow-ups to reliable systems — with the technical expertise and practical guidance needed to answer every lead, update your CRM and alert your team.",
          imageUrl: `${IMG}/hero-1.jpg`,
        }),
        item("slide_2", {
          title: "Every enquiry answered\nin seconds, not hours",
          text: "Lead capture, qualification and follow-up that runs 24/7 across your website, inbox and WhatsApp — with human approval on every step that matters and 100% client ownership.",
          imageUrl: `${IMG}/hero-2.jpg`,
        }),
      ],
    },
  },
  banner: {
    title: "Unleashing the Potential of AI Workflows\nfor Intelligent Operations",
    config: { imageUrl: `${IMG}/banner-ring.jpg`, ctaLabel: "Explore services", ctaHref: "/services" },
  },
  about: {
    title: "Expert AI consulting for\ntransformative business\nresults with Montolab",
    subtitle:
      "AI automation means software that handles the repetitive parts of your day: replying to new enquiries, qualifying leads, updating your CRM and reminding your team.",
    config: {
      eyebrow: "about us",
      body2:
        "There are generally two kinds of work: tasks that need your judgement, and tasks that only need to happen reliably. We automate the second kind and keep a human approval step on the first — so quotes, exceptions and anything sensitive always get a person's sign-off.",
      ctaLabel: "Explore more",
      ctaHref: "/about",
      stats: [
        item("stat_1", { value: "100%", title: "Client-owned systems" }),
        item("stat_2", { value: "24/7", title: "Lead response coverage" }),
      ],
    },
  },
  statement: {
    title: "Unleashing the Potential of Artificial Intelligence for Intelligent Solutions",
    config: { accent: "Artificial Intelligence" },
  },
  ribbons: {
    title: "Automating the future of service businesses.",
    subtitle: "Shaping the future of everyday operations.",
    config: { accent: "AI Workflows" },
  },
  services: {
    title: "Welcome to a new era\nof AI workflows",
    config: {
      eyebrow: "services",
      watermark: "Montolab",
      items: [
        item("card_1", {
          title: "Lead Response & Qualification",
          text: "Instant replies to every new enquiry\nScoring and routing to the right person",
          imageUrl: `${IMG}/card-portrait.jpg`,
          href: "/services",
        }),
        item("card_2", {
          title: "Integration Capabilities for your business",
          text: "Seamless sync with your CRM, inbox and calendar & scalable as you grow",
          href: "/services",
        }),
        item("card_3", {
          title: "Reporting and decision support",
          text: "Weekly response-time summaries\nPipeline insight without spreadsheets",
          imageUrl: `${IMG}/glass-blue.jpg`,
          href: "/services",
        }),
      ],
      stats: [
        item("svc_stat_1", {
          value: "< 60s",
          title: "First Response",
          text: "Every new enquiry gets a clear, on-brand first reply in under a minute, day or night.",
        }),
        item("svc_stat_2", {
          value: "100%",
          title: "Full Ownership",
          text: "Your accounts, credentials and runbooks stay yours — documented in plain English.",
        }),
      ],
    },
  },
  gallery: {
    title: "Gallery",
    config: {
      items: [
        item("g_1", { imageUrl: `${IMG}/gallery-aerial.jpg`, title: "Architecture", href: "/how-it-works" }),
        item("g_2", { imageUrl: `${IMG}/gallery-vr.jpg`, title: "Innovation", href: "/demos" }),
        item("g_3", { imageUrl: `${IMG}/gallery-hands.jpg`, title: "Human + AI", href: "/about" }),
      ],
    },
  },
  features: {
    title: "The unique selling points &\nadvantages of our service",
    config: {
      eyebrow: "services",
      items: [
        item("f_1", { title: "Instant lead capture", text: "Every form, email and chat enquiry is captured, validated and filtered for spam — 24/7.", tag: "image" }),
        item("f_2", { title: "Smart qualification", text: "Leads are scored against your criteria so your team calls the right people first.", tag: "style" }),
        item("f_3", { title: "CRM auto-sync", text: "Contacts, deals and notes update themselves — duplicate-safe and fully logged.", tag: "zoom" }),
        item("f_4", { title: "Human approval gates", text: "Quotes, refunds and exceptions wait for a one-click sign-off from your team.", tag: "drop" }),
        item("f_5", { title: "Approved-FAQ replies", text: "Customer answers come strictly from the policies and FAQs you approve.", tag: "text" }),
        item("f_6", { title: "Booking follow-ups", text: "Reminders and next steps go out automatically, so no booking slips through.", tag: "layers" }),
        item("f_7", { title: "Weekly reporting", text: "A plain-English summary of response times, pipeline and workload every week.", tag: "edit" }),
        item("f_8", { title: "100% client ownership", text: "You own every account, workflow and credential — no lock-in, ever.", tag: "translate" }),
      ],
    },
  },
  pricing: {
    title: "Simple and flexible.",
    subtitle: "Only pay for what you need.",
    config: {
      eyebrow: "pricing",
      items: [
        item("p_1", {
          title: "Review",
          label: "Free workflow review",
          text: "1 bottleneck mapped\nWritten scope\nTool & data check\nNo obligation",
          value: "Free",
          href: "/contact?intent=call",
        }),
        item("p_2", {
          title: "Build",
          label: "Fixed-scope workflow",
          text: "Lead scoring + CRM sync\nApproved-FAQ replies\nHuman approval steps\n30 days of tuning",
          value: "Custom",
          tag: "/scope",
          href: "/pricing",
        }),
      ],
    },
  },
  testimonials: {
    title: "Hear what our clients say about our AI workflows",
    config: {
      eyebrow: "testimonials",
      imageUrl: `${IMG}/glass-blue.jpg`,
      items: [
        item("t_1", {
          text: "Every workflow we build is documented, tested on your real data and handed over with full ownership. No lock-in, no black boxes, just systems your team understands.",
          title: "Montolab delivery promise",
        }),
        item("t_2", {
          text: "We start with the one workflow that costs you the most hours, prove the result within weeks, and only then scale what works across the business.",
          title: "How every engagement starts",
        }),
        item("t_3", {
          text: "Human approval stays on every step that matters. Automation handles the busywork, your team keeps the judgement and the client relationships.",
          title: "Our working principle",
        }),
      ],
      stats: [item("t_stat", { value: "8+", title: "Ready-to-run service workflows" })],
    },
  },
  cases: {
    title: "Transformative AI\nSolutions in action",
    config: {
      eyebrow: "case study",
      ctaLabel: "More cases",
      ctaHref: "/case-studies",
      items: [
        item("c_1", { imageUrl: `${IMG}/case-team.jpg`, title: "Automating lead response for a growing clinic", tag: "Workflow, Healthcare", href: "/case-studies" }),
        item("c_2", { imageUrl: `${IMG}/case-billboard.jpg`, title: "Connecting CRM, inbox and reporting", tag: "Integration, Agency", href: "/case-studies" }),
      ],
    },
  },
  partners: {
    title: "Trusted platforms we\nintegrate with",
    config: {
      eyebrow: "integrations",
      items: [
        item("l_1", { title: "HubSpot", label: "CRM" }),
        item("l_2", { title: "Google", label: "Workspace" }),
        item("l_3", { title: "Slack", label: "Team alerts" }),
        item("l_4", { title: "WhatsApp", label: "Business" }),
        item("l_5", { title: "Stripe", label: "Payments" }),
        item("l_6", { title: "Calendly", label: "Bookings" }),
      ],
    },
  },
  contact: {
    title: "We are always ready\nto help you and\nanswer your questions",
    subtitle:
      "Tell us where slow follow-ups or manual copy-pasting cost your team hours. We reply within one business day with clear next steps.",
    config: {
      eyebrow: "get in touch",
      accent: "Get in Touch",
      body2: "Define your goals and identify areas where AI can add value to your business",
      items: [
        item("ct_1", { title: "Book a call", text: "Free 25-minute review\nWorkflow & scope advice", href: "/contact?intent=call" }),
        item("ct_2", { title: "Where we work", text: "United States · United Kingdom\nCanada · Remote-first" }),
        item("ct_3", { title: "Email", text: "{{email}}" }),
        item("ct_4", { title: "Support hours", text: "{{hours}}" }),
      ],
    },
  },
};

/** One fresh block (used by "Add section" and when switching a block's design). */
export function createNeuralBlock(kind: NeuralBlockKind, id: string, order: number): PageSectionBlock {
  const seed = NEURAL_BLOCK_DEFAULTS[kind];
  return {
    id,
    type: NEURAL_BLOCK_TYPE,
    title: seed.title || NEURAL_KIND_SCHEMAS[kind].label,
    subtitle: seed.subtitle ?? "",
    isVisible: true,
    order,
    config: { block: kind, ...structuredClone(seed.config) },
  };
}

const DEFAULT_ORDER: NeuralBlockKind[] = [
  "hero",
  "banner",
  "about",
  "statement",
  "ribbons",
  "services",
  "gallery",
  "features",
  "pricing",
  "testimonials",
  "cases",
  "partners",
  "contact",
];

/** The full new home, in the same order as the reference design. */
export function buildNeuralHomeSections(): PageSectionBlock[] {
  return DEFAULT_ORDER.map((kind, idx) => createNeuralBlock(kind, `nx_${kind}`, idx + 1));
}
