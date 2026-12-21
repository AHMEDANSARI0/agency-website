import { hiddenTextKeys } from "@/features/pages/hidden-texts";
import type { PageDocument, SiteSettings } from "@/types/content";
import { stripAdminHints } from "@/lib/site/public-text";
import { isPageDocumentLive } from "@/lib/pages/page-publication";

export interface InnerPageCardItem {
  id: string;
  tag: string;
  title: string;
  description: string;
  bullets?: string[];
}

export interface InnerPageDefaults {
  sectionEyebrow: string;
  sectionHeading: string;
  accentPhrase: string;
  sectionHeadingSuffix: string;
  cardEyebrow: string;
  cardTitle: string;
  bodyParagraph1: string;
  bodyParagraph2: string;
  bodyParagraph3: string;
  secondaryEyebrow: string;
  secondaryHeading: string;
  secondaryDescription: string;
  showBodySection: boolean;
  showSecondarySection: boolean;
  innerCards: InnerPageCardItem[];
}

export function getInnerPageDefaults(
  slug: string,
  settings?: Partial<SiteSettings>
): InnerPageDefaults {
  const company = settings?.companyName?.trim() || "Montolab";
  const founder = settings?.founderName?.trim() || "Ahmed Ansari";

  switch (slug) {
    case "about":
      return {
        sectionEyebrow: `/ about ${company.toLowerCase()} /`,
        sectionHeading: "Deterministic rules where certainty matters, and",
        accentPhrase: "policy-grounded AI",
        sectionHeadingSuffix: "where language adds real operational speed.",
        cardEyebrow: "Our Operating Standard",
        cardTitle: `Why ${company} Exists`,
        bodyParagraph1:
          "Thousands of strong service businesses, independent consultants, and small agencies lose hours every week to fragmented tools — copying form entries into CRMs, chasing missing onboarding info, and answering the same policy questions repeatedly.",
        bodyParagraph2:
          "At the same time, many businesses have been burned by over-promised AI tools that hallucinate policies, lock clients into expensive SaaS tiers, or break silently when an upstream API changes.",
        bodyParagraph3: `Led by founder ${founder}, ${company} takes an engineering-first approach: deterministic business logic where rules are clear, policy-grounded AI only where language understanding adds genuine value, and complete transparency in everything we build and publish.`,
        secondaryEyebrow: "/ principal commitment /",
        secondaryHeading:
          "Direct architect involvement from scope review through production handover.",
        secondaryDescription:
          "Every workflow ships inside your accounts with documented schemas, human approval gates, and plain-English runbooks so your team never faces vendor lock-in.",
        showBodySection: true,
        showSecondarySection: true,
        innerCards: [
          {
            id: "about_1",
            tag: "01",
            title: "Truthful Positioning & Proof",
            description:
              "Zero fake testimonials, inflated ROI claims, or unverified logos. Reference architectures and prototypes are always labeled honestly.",
          },
          {
            id: "about_2",
            tag: "02",
            title: "Cost-Controlled Architecture",
            description:
              "We prioritize lean infrastructure and documented free-tier thresholds before recommending any paid third-party subscriptions.",
          },
          {
            id: "about_3",
            tag: "03",
            title: "Clear, Async-Friendly Collaboration",
            description:
              "Structured communication, asynchronous progress demos, and calls scheduled around your team's working hours.",
          },
          {
            id: "about_4",
            tag: "04",
            title: "100% Client IP & Access Ownership",
            description:
              "Every delivered workflow, prompt template, database schema, and operational runbook belongs to your business.",
          },
        ],
      };

    case "services":
      return {
        // Phase 39: the range "(01 — N)" and an empty heading are computed from
        // the published services (src/features/services/catalog-copy.ts).
        sectionEyebrow: "Service Catalog",
        sectionHeading: "",
        accentPhrase: "",
        sectionHeadingSuffix: "",
        cardEyebrow: "",
        cardTitle: "",
        bodyParagraph1:
          "Each service below shows the problem it removes, what gets automated, what stays with your team, and how it is delivered.",
        bodyParagraph2: "",
        bodyParagraph3: "",
        secondaryEyebrow: "Standard Engineering Deliverables",
        secondaryHeading: `Included in every ${company} implementation.`,
        secondaryDescription:
          "Regardless of which workflow you automate first, every project ships with deterministic contracts, staging tests, and complete handover.",
        showBodySection: true,
        showSecondarySection: true,
        innerCards: [
          {
            id: "srv_1",
            tag: "01",
            title: "Written Scope & Schemas",
            description:
              "Explicit input validation rules, field mappings, and fallback paths documented before build.",
          },
          {
            id: "srv_2",
            tag: "02",
            title: "Policy-Bounded AI Guardrails",
            description:
              "Strict separation between deterministic business logic and bounded AI classification.",
          },
          {
            id: "srv_3",
            tag: "03",
            title: "Staging Edge-Case Testing",
            description:
              "Verified against duplicate webhooks, malformed inputs, and third-party API timeouts.",
          },
          {
            id: "srv_4",
            tag: "04",
            title: "100% Ownership & Runbooks",
            description:
              "Full administrative access, repository/workflow ownership, and plain-English team guides.",
          },
        ],
      };

    case "pricing":
      return {
        sectionEyebrow: "How We Scope Fairly",
        sectionHeading: "Three practical factors shape every written proposal.",
        accentPhrase: "",
        sectionHeadingSuffix: "",
        cardEyebrow: "",
        cardTitle: "",
        bodyParagraph1:
          "Instead of arbitrary seat fees, we scope strictly around your actual integration surface, data rules, and desired post-launch involvement.",
        bodyParagraph2: "",
        bodyParagraph3: "",
        secondaryEyebrow: "Pricing & Process FAQ",
        secondaryHeading: "Common Questions About Scopes & Ownership",
        secondaryDescription: "",
        showBodySection: true,
        showSecondarySection: true,
        innerCards: [
          {
            id: "prc_1",
            tag: "01",
            title: "01 · Connected Tool Count",
            description:
              "A single form-to-CRM intake pipeline takes days; orchestrating multi-branch CRM, billing, Notion, and SQL webhooks requires deeper staging QA.",
          },
          {
            id: "prc_2",
            tag: "02",
            title: "02 · Knowledge & Approval Gates",
            description:
              "Routine deterministic routing is lightweight, while policy-grounded AI support with multi-owner approval gates includes dedicated retrieval boundaries.",
          },
          {
            id: "prc_3",
            tag: "03",
            title: "03 · Self-Managed vs. Ongoing Care",
            description:
              "Every build hands over 100% client ownership and runbooks so your team can self-manage — with optional monthly tuning only if you want it.",
          },
        ],
      };

    case "contact":
      return {
        sectionEyebrow: "/ get in touch /",
        sectionHeading: "We are ready to review your workflow and",
        accentPhrase: "answer your questions",
        sectionHeadingSuffix: "",
        cardEyebrow: "What Happens Next",
        cardTitle: "Clear engineering review — zero sales pressure",
        bodyParagraph1: `${founder} reviews every submission directly and replies with either a confirmed discovery slot or a written architectural recommendation — zero sales pressure.`,
        bodyParagraph2: "",
        bodyParagraph3: "",
        secondaryEyebrow: "",
        secondaryHeading: "",
        secondaryDescription: "",
        showBodySection: true,
        showSecondarySection: true,
        innerCards: [
          {
            id: "cnt_1",
            tag: "01",
            title: "1-Business-Day Principal Review",
            description:
              "Your bottleneck notes are reviewed directly by our engineering lead — never routed to a commission sales script.",
          },
          {
            id: "cnt_2",
            tag: "02",
            title: "25-Minute Architecture Call",
            description:
              "We walk through your current stack, identify deterministic quick wins, and confirm whether automation fits.",
          },
          {
            id: "cnt_3",
            tag: "03",
            title: "Written Fixed-Scope Proposal",
            description:
              "Receive a plain-English milestone scope, timeline, and tool cost breakdown before any commitment.",
          },
        ],
      };

    case "case-studies":
      return {
        sectionEyebrow: "Verification Standard:",
        sectionHeading:
          "Client deployments are published strictly after written client authorization. Internal prototypes and concept architectures carry explicit badges — zero fabricated logos or metrics.",
        accentPhrase: "",
        sectionHeadingSuffix: "",
        cardEyebrow: "",
        cardTitle: "",
        bodyParagraph1: "",
        bodyParagraph2: "",
        bodyParagraph3: "",
        secondaryEyebrow: "",
        secondaryHeading: "",
        secondaryDescription: "",
        showBodySection: true,
        showSecondarySection: true,
        innerCards: [],
      };

    case "how-it-works":
      return {
        sectionEyebrow: "4-Phase Delivery",
        sectionHeading: "Structured Delivery Milestones (01 — 04)",
        accentPhrase: "",
        sectionHeadingSuffix: "",
        cardEyebrow: "",
        cardTitle: "",
        bodyParagraph1:
          "Every phase produces concrete, documented engineering artifacts your team keeps permanently.",
        bodyParagraph2: "",
        bodyParagraph3: "",
        secondaryEyebrow: "Interactive Architecture Map",
        secondaryHeading: "Inspect How Triggers, Guardrails & Approvals Connect",
        secondaryDescription:
          "Explore how inbound events pass through deterministic validation, bounded AI classification, and human sign-off before updating your systems.",
        showBodySection: true,
        showSecondarySection: true,
        innerCards: [
          {
            id: "hiw_1",
            tag: "Phase 01",
            title: "Operational Bottleneck & Data Review",
            description:
              "We map your current lead, support, or internal process end-to-end — identifying where manual entry, delayed responses, or unclear ownership cost your team time.",
          },
          {
            id: "hiw_2",
            tag: "Phase 02",
            title: "Architecture, Guardrails & Fallback Design",
            description:
              "Before writing production integrations, we define validation schemas, duplicate-prevention logic, human escalation rules, and failure recovery paths.",
          },
          {
            id: "hiw_3",
            tag: "Phase 03",
            title: "Staged Implementation & Edge-Case Testing",
            description:
              "We build and verify the workflow in a controlled staging environment using realistic test payloads — without disrupting your live client channels.",
          },
          {
            id: "hiw_4",
            tag: "Phase 04",
            title: "Production Launch, Documentation & Handover",
            description:
              "Your business retains full ownership and admin control. We provide plain-English runbooks, train your team, and monitor post-launch stability.",
          },
        ],
      };

    case "team":
      return {
        sectionEyebrow: "/ leadership & specialists /",
        sectionHeading: "Senior engineering ownership on every workflow build.",
        accentPhrase: "",
        sectionHeadingSuffix: "",
        cardEyebrow: "",
        cardTitle: "",
        bodyParagraph1: "",
        bodyParagraph2: "",
        bodyParagraph3: "",
        secondaryEyebrow: "Delivery Standards",
        secondaryHeading: "How Leadership Protects Delivery Quality",
        secondaryDescription: "",
        showBodySection: true,
        showSecondarySection: true,
        innerCards: [],
      };

    case "demos":
      return {
        sectionEyebrow: "Live Workflow Simulators",
        sectionHeading: "Test Real Automation Guardrails in Your Browser",
        accentPhrase: "",
        sectionHeadingSuffix: "",
        cardEyebrow: "",
        cardTitle: "",
        bodyParagraph1: "",
        bodyParagraph2: "",
        bodyParagraph3: "",
        secondaryEyebrow: "",
        secondaryHeading: "",
        secondaryDescription: "",
        showBodySection: true,
        showSecondarySection: true,
        innerCards: [
          {
            id: "dem_1",
            tag: "01",
            title: "Interactive Client-Side Sandboxes",
            description:
              "Adjust inputs in real time to inspect scoring rules, citations, and fallback behavior.",
          },
          {
            id: "dem_2",
            tag: "02",
            title: "Transparent Guardrails",
            description:
              "See exactly when routine tasks execute automatically vs. when human sign-off triggers.",
          },
          {
            id: "dem_3",
            tag: "03",
            title: "Exportable Scoping Briefs",
            description:
              "Carry your simulator configuration straight into a tailored discovery review.",
          },
        ],
      };

    case "solutions":
      return {
        sectionEyebrow: "/ industry playbooks /",
        sectionHeading: "Workflow blueprints tailored to how your team operates.",
        accentPhrase: "",
        sectionHeadingSuffix: "",
        cardEyebrow: "",
        cardTitle: "",
        bodyParagraph1:
          "Compare operational bottlenecks and proven automation patterns across service businesses, consultancies, and growing agencies.",
        bodyParagraph2: "",
        bodyParagraph3: "",
        secondaryEyebrow: "Delivery Standards",
        secondaryHeading: "Built for Real Service Operations",
        secondaryDescription:
          "Async-friendly collaboration, clean data boundaries, and zero vendor lock-in.",
        showBodySection: true,
        showSecondarySection: true,
        innerCards: [
          {
            id: "sol_1",
            tag: "Service Businesses",
            title: "Local, Regional & Commercial Service Operators",
            description:
              "Respond to inbound quote requests faster, eliminate missed after-hours enquiries, and keep scheduling and CRM records synchronized without hiring extra admin staff.",
          },
          {
            id: "sol_2",
            tag: "Consultants & Advisory Firms",
            title: "Independent Consultants, Fractional Leaders & Specialist Practices",
            description:
              "Protect billable hours by automating prospect qualification, pre-call discovery briefs, client onboarding intake, and routine document follow-ups.",
          },
          {
            id: "sol_3",
            tag: "B2B Agencies & Studios",
            title: "Digital, Creative, Recruiting & Specialist Agencies",
            description:
              "Standardize client intake, automate status reporting, eliminate CRM hygiene drift, and scale delivery capacity without adding operational overhead.",
          },
        ],
      };

    case "privacy-policy":
      return {
        sectionEyebrow: "Effective Date: November 22, 2026",
        sectionHeading: "Privacy Policy & Enquiry Data Governance",
        accentPhrase: "",
        sectionHeadingSuffix: "",
        cardEyebrow: "Data Rights & Retention",
        cardTitle: "4. Data Security, Retention & Your Rights",
        bodyParagraph1:
          "Enquiry records are stored in access-controlled databases protected by server-side authentication and role-based permissions. Business contacts may request access to, correction of, or deletion of their enquiry records at any time.",
        bodyParagraph2: "",
        bodyParagraph3: "",
        secondaryEyebrow: "",
        secondaryHeading: "",
        secondaryDescription: "",
        showBodySection: true,
        showSecondarySection: false,
        innerCards: [
          {
            id: "priv_1",
            tag: "01",
            title: "1. Information We Collect",
            description: `When you submit a business enquiry through ${company}, we collect only the information you voluntarily provide — such as your name, business email address, company name, website URL, industry, workflow description, optional budget/timeline ranges, and consent confirmation.`,
          },
          {
            id: "priv_2",
            tag: "02",
            title: "2. How We Use Enquiry Data",
            description:
              "We use submitted information strictly to evaluate your operational inquiry, respond to your questions, prepare requested workflow proposals, and maintain accurate internal communication records. We never sell, rent, or publish enquiry submissions.",
          },
          {
            id: "priv_3",
            tag: "03",
            title: "3. Analytics & Optional Scripts",
            description:
              "Essential functionality operates without third-party advertising trackers. Optional analytics (when enabled by administration) load strictly after visitor cookie consent.",
          },
        ],
      };

    case "terms-of-service":
      return {
        sectionEyebrow: "Effective Date: November 22, 2026",
        sectionHeading: "Terms of Service & Engagement Scope",
        accentPhrase: "",
        sectionHeadingSuffix: "",
        cardEyebrow: "Governance Contact",
        cardTitle: "4. Contact",
        bodyParagraph1:
          "Questions regarding these Terms or written Statement of Work scopes may be directed to our team at any time.",
        bodyParagraph2: "",
        bodyParagraph3: "",
        secondaryEyebrow: "",
        secondaryHeading: "",
        secondaryDescription: "",
        showBodySection: true,
        showSecondarySection: false,
        innerCards: [
          {
            id: "tos_1",
            tag: "01",
            title: "1. Website Scope & Purpose",
            description: `This website provides information regarding ${company}’s AI automation and workflow engineering services. Browsing this website or submitting an enquiry does not create a binding client-agency contract until a written Statement of Work (SOW) is mutually executed.`,
          },
          {
            id: "tos_2",
            tag: "02",
            title: "2. Reference Architectures & Interactive Demonstrations",
            description:
              "Concept blueprints, internal prototypes, calculators, and interactive demonstrations on this website are provided strictly for educational and illustrative purposes. Simulated demo outputs do not represent guaranteed financial, operational, or search-ranking outcomes.",
          },
          {
            id: "tos_3",
            tag: "03",
            title: "3. Intellectual Property",
            description: `Original website copy, architecture descriptions, and code structures belong to ${company} unless otherwise stated. Client-specific deliverables under a paid engagement are governed by the ownership terms in the applicable Statement of Work.`,
          },
        ],
      };

    case "cookie-policy":
      return {
        sectionEyebrow: "Effective Date: November 22, 2026",
        sectionHeading: "Cookie & Local Storage Policy",
        accentPhrase: "",
        sectionHeadingSuffix: "",
        cardEyebrow: "Visitor Consent Controls",
        cardTitle: "3. Optional Analytics Cookies",
        bodyParagraph1:
          "Optional analytics scripts are disabled by default and never load prior to explicit visitor consent where consent is required. You can clear browser storage or adjust consent preferences at any time without losing access to public content.",
        bodyParagraph2: "",
        bodyParagraph3: "",
        secondaryEyebrow: "",
        secondaryHeading: "",
        secondaryDescription: "",
        showBodySection: true,
        showSecondarySection: false,
        innerCards: [
          {
            id: "ck_1",
            tag: "Essential",
            title: "1. Theme Preference (`montolab-theme-mode`)",
            description: `${company} uses minimal browser storage strictly required for core functionality — remembering whether you selected Light, Dark, or System display mode.`,
          },
          {
            id: "ck_2",
            tag: "Security",
            title: "2. Admin Session Cookie",
            description:
              "Used exclusively for authenticated administrators (`HttpOnly`, `SameSite=Lax`). Production uses a Secure, host-only `__Host-montolab_session` cookie; local development uses `montolab_session`. Regular public visitors do not receive authentication cookies.",
          },
        ],
      };

    default:
      return {
        sectionEyebrow: "",
        sectionHeading: "",
        accentPhrase: "",
        sectionHeadingSuffix: "",
        cardEyebrow: "",
        cardTitle: "",
        bodyParagraph1: "",
        bodyParagraph2: "",
        bodyParagraph3: "",
        secondaryEyebrow: "",
        secondaryHeading: "",
        secondaryDescription: "",
        showBodySection: true,
        showSecondarySection: true,
        innerCards: [],
      };
  }
}

function pickStr(val: unknown, fallback: string): string {
  return typeof val === "string" && val.trim().length > 0 ? val.trim() : fallback;
}

/** Phase 48: marker for a hidden text inside resolveInnerPageCopy. */
const HIDE = "\u0000hidden";
const unhide = (v: string): string => (v === HIDE ? "" : v.trim());
/** pickStr that honours hidden texts. */
function pickText(value: unknown, fallback: string): string {
  return value === HIDE ? "" : pickStr(value, fallback);
}

export function resolveInnerPageCopy(
  rawPageDoc: PageDocument | null | undefined,
  slug: string,
  settings?: Partial<SiteSettings>
): InnerPageDefaults {
  const defaults = getInnerPageDefaults(slug, settings);
  const pageDoc = isPageDocumentLive(rawPageDoc) ? rawPageDoc : null;
  const heroBlock = pageDoc?.sections.find((s) => s.type === "hero");
  const rawCfg = (heroBlock?.config ?? {}) as Record<string, unknown>;
  // Phase 48: a text the owner emptied in the page builder is hidden ("").
  const hidden = new Set(hiddenTextKeys(rawCfg));
  const cfg: Record<string, unknown> = { ...rawCfg };
  for (const key of hidden) if (key !== "innerCards") cfg[key] = HIDE;

  const rawCards = Array.isArray(cfg.innerCards) ? cfg.innerCards : null;
  const parsedCards: InnerPageCardItem[] | null = rawCards
    ? rawCards
        .map((item, idx) => {
          const obj = (item && typeof item === "object" ? item : {}) as Record<
            string,
            unknown
          >;
          const bullets = Array.isArray(obj.bullets)
            ? obj.bullets
                .map((b) => (typeof b === "string" ? b.trim() : ""))
                .filter((b) => b.length > 0)
            : undefined;
          return {
            id:
              typeof obj.id === "string" && obj.id.trim()
                ? obj.id.trim()
                : `${slug}_card_${idx + 1}`,
            tag: typeof obj.tag === "string" ? obj.tag.trim() : `0${idx + 1}`,
            title: typeof obj.title === "string" ? obj.title.trim() : "",
            description:
              typeof obj.description === "string" ? stripAdminHints(obj.description.trim()) : "",
            ...(bullets && bullets.length > 0 ? { bullets } : {}),
          };
        })
        .filter((c) => c.title.length > 0)
    : null;

  return {
    sectionEyebrow: pickText(cfg.sectionEyebrow, defaults.sectionEyebrow),
    sectionHeading: pickText(cfg.sectionHeading, defaults.sectionHeading),
    accentPhrase:
      typeof cfg.accentPhrase === "string"
        ? unhide(cfg.accentPhrase)
        : defaults.accentPhrase,
    sectionHeadingSuffix:
      typeof cfg.sectionHeadingSuffix === "string"
        ? unhide(cfg.sectionHeadingSuffix)
        : defaults.sectionHeadingSuffix,
    cardEyebrow: pickText(cfg.cardEyebrow, defaults.cardEyebrow),
    cardTitle: pickText(cfg.cardTitle, defaults.cardTitle),
    // Phase 39 (A1): sentences that name an admin path never reach the public page.
    bodyParagraph1: stripAdminHints(pickText(cfg.bodyParagraph1, defaults.bodyParagraph1)),
    bodyParagraph2: stripAdminHints(
      typeof cfg.bodyParagraph2 === "string"
        ? unhide(cfg.bodyParagraph2)
        : defaults.bodyParagraph2
    ),
    bodyParagraph3: stripAdminHints(
      typeof cfg.bodyParagraph3 === "string"
        ? unhide(cfg.bodyParagraph3)
        : defaults.bodyParagraph3
    ),
    secondaryEyebrow: pickText(cfg.secondaryEyebrow, defaults.secondaryEyebrow),
    secondaryHeading: pickText(cfg.secondaryHeading, defaults.secondaryHeading),
    secondaryDescription: stripAdminHints(
      pickText(cfg.secondaryDescription, defaults.secondaryDescription)
    ),
    showBodySection:
      typeof cfg.showBodySection === "boolean"
        ? cfg.showBodySection
        : defaults.showBodySection,
    showSecondarySection:
      typeof cfg.showSecondarySection === "boolean"
        ? cfg.showSecondarySection
        : defaults.showSecondarySection,
    innerCards:
      parsedCards && parsedCards.length > 0 ? parsedCards : defaults.innerCards,
  };
}
