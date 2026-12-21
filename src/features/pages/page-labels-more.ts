import type { PageLabelDef, PageLabelGroup } from "@/features/pages/page-labels";
import { PROCESS_PHASES_4 } from "@/components/sections/mt/process-phases";
import { SOLUTION_SEGMENTS } from "@/features/inner-pages/solutions-segments";
import { WORK_TYPE_META } from "@/features/case-studies/constants";

/**
 * Phase 48 — the fixed words, buttons and lists of the other built-in pages
 * (About, Solutions, Case studies, Pricing, How it works, Demos, Team, FAQ and
 * the legal pages). Like the Phase 22 labels they live in the page's hero
 * config, are edited in the page builder (Page content) and default to the
 * text the page always showed — so nothing changes until the owner edits it.
 *
 * `lines`: one entry per line (a list). `required`: an empty value falls back
 * to the default (breadcrumbs). `siteDefault`: the default follows a Site
 * settings value (the site's main button).
 */

const t = (key: string, label: string, def: string, max = 120, multiline = false): PageLabelDef => ({
  key,
  label,
  def,
  max,
  ...(multiline ? { multiline: true } : {}),
});
const h = (key: string, label: string, def: string): PageLabelDef => ({ key, label, def, max: 300, href: true });
const list = (key: string, label: string, items: readonly string[]): PageLabelDef => ({
  key,
  label: `${label} (one per line)`,
  def: items.join("\n"),
  max: 1500,
  multiline: true,
  lines: true,
});
const crumb = (def: string, key = "pageBreadcrumbLabel", label = "Breadcrumb name"): PageLabelDef => ({
  key,
  label,
  def,
  max: 60,
  required: true,
});
const group = (id: string, title: string, fields: PageLabelDef[]): PageLabelGroup => ({ id, title, fields });

const LEGAL_LINKS = (
  links: [string, string][]
): PageLabelDef[] =>
  links.flatMap(([label, href], i) => [
    t(`legalLink${i + 1}Label`, `Bottom link ${i + 1} — text ({company} = company name)`, label, 80),
    h(`legalLink${i + 1}Href`, `Bottom link ${i + 1} — link`, href),
  ]);

const SEG = SOLUTION_SEGMENTS;
const PHASES = PROCESS_PHASES_4;

export const MORE_PAGE_LABEL_GROUPS: Record<string, PageLabelGroup[]> = {
  about: [
    group("aboutCard", "Main card buttons", [
      t("aboutCardBtn1Label", "1st button text", "See 4-Phase Process", 60),
      h("aboutCardBtn1Href", "1st button link", "/how-it-works"),
      t("aboutCardBtn2Label", "2nd button text", "Workflow Blueprints", 60),
      h("aboutCardBtn2Href", "2nd button link", "/case-studies"),
    ]),
    group("aboutDark", "Dark card details", [
      t("aboutRegionsLabel", "Regions line — label (regions: Site settings → Business details)", "Regions:", 40),
      t("aboutScheduleLabel", "Schedule line — label (hours: Site settings → Business details)", "Schedule:", 40),
      t("aboutDarkBtnLabel", "Button text", "Inspect Live Sandboxes", 60),
      h("aboutDarkBtnHref", "Button link", "/demos"),
    ]),
    group("aboutPage", "Page", [crumb("About")]),
  ],
  solutions: [
    group("solBar", "Quick links bar (top)", [
      t("solJumpLabel", "Label before the industry buttons", "Jump to profile:", 60),
      t("solDiagLabel", "Right button text", "2-Min Readiness Diagnostic", 60),
      h("solDiagHref", "Right button link", "/demos?tab=readiness-assessment"),
    ]),
    group("solCards", "Every industry card", [
      t("solBottlenecksTitle", "Left box title", "Typical Bottlenecks We Replace", 80),
      t("solWorkflowsTitle", "Right box title", "High-Impact Workflows Implemented", 80),
      t("solDiscussLabel", "Main button ({industry} = the card badge)", "Discuss {industry} Automation", 80),
      t("solSimLabel", "2nd button text", "Try Live Simulator", 60),
      h("solSimHref", "2nd button link", "/demos"),
    ]),
    ...SEG.map((seg, i) =>
      group(`solInd${i + 1}`, `Industry ${i + 1} lists (${seg.badge})`, [
        list(`solInd${i + 1}Bottlenecks`, "Bottlenecks", seg.bottlenecks),
        list(`solInd${i + 1}Automations`, "Workflows", seg.automations),
      ])
    ),
    group("solWhere", "Where we work (shows when a location is set in Site settings)", [
      t("solWhereLabel", "Small label", "Where We Work", 60),
      t("solWhereText", "Text after the support hours", "Privacy-aware data handling, clear documentation and async-friendly collaboration come standard.", 300, true),
      { ...t("solWhereBtnLabel", "Button text (empty field = site main button)", "", 60), siteDefault: "primaryCtaLabel" },
      { ...h("solWhereBtnHref", "Button link", ""), siteDefault: "primaryCtaHref" },
    ]),
    group("solPage", "Page", [crumb("Solutions")]),
  ],
  "case-studies": [
    group("csFilters", "Filter buttons", [
      t("csFilterAll", "“All” filter", "All Work & Blueprints", 60),
      t("csFilterVerified", "Client work filter", "Verified Client Work", 60),
      t("csFilterInternal", "Prototypes filter", "Internal Prototypes", 60),
      t("csFilterConcept", "Concepts filter", "Concept Architectures", 60),
    ]),
    group("csCards", "Project cards", [
      t("csPipelineLabel", "Steps box title", "Automated Pipeline", 60),
      t("csInspectLabel", "Card button", "Inspect Blueprint", 60),
      t("csTypeVerified", "Badge — client work", WORK_TYPE_META.verified_client.label, 60),
      t("csDiscVerified", "Note — client work", WORK_TYPE_META.verified_client.disclosure, 200, true),
      t("csTypeInternal", "Badge — prototype", WORK_TYPE_META.internal_experiment.label, 60),
      t("csDiscInternal", "Note — prototype", WORK_TYPE_META.internal_experiment.disclosure, 200, true),
      t("csTypeConcept", "Badge — concept", WORK_TYPE_META.concept_demo.label, 60),
      t("csDiscConcept", "Note — concept", WORK_TYPE_META.concept_demo.disclosure, 200, true),
      t("csTypePlanned", "Badge — planned", WORK_TYPE_META.planned_project.label, 60),
      t("csDiscPlanned", "Note — planned", WORK_TYPE_META.planned_project.disclosure, 200, true),
    ]),
    group("csEmpty", "When a filter has no projects", [
      t("csEmptyTitle", "Title", "No items currently published in this category.", 120),
      t("csEmptyText", "Text", "Montolab publishes client engagements strictly after formal written client authorization is granted.", 300, true),
    ]),
    group("csPage", "Page", [crumb("Case Studies & Blueprints")]),
  ],
  pricing: [
    group("prEstimator", "Plans strip", [
      t("prCustomQuote", "Price text when a plan has no price", "Custom quote", 40),
      t("prEstimatorText", "Estimator strip — text", "Want to model how many manual team hours automation can reclaim before booking a scope call?", 300, true),
      t("prEstimatorLabel", "Estimator strip — link text", "Open Multi-Currency Time & Cost Estimator →", 80),
      h("prEstimatorHref", "Estimator strip — link", "/demos?tab=savings-calculator"),
    ]),
    group("prFaq", "FAQ list (left column)", [
      t("prFaqEyebrow", "Small label", "Common Questions", 60),
      t("prFaqTitle", "Heading", "Frequently Asked Questions", 120),
      t("prFaqText", "Text", "Straightforward answers on safety guardrails, CRM compatibility, system ownership, and how workflow reviews work.", 300, true),
      t("prFaqBtn1Label", "1st button text", "Ask a question", 60),
      h("prFaqBtn1Href", "1st button link", "/contact?intent=call"),
      t("prFaqBtn2Label", "2nd button text", "All FAQs", 60),
      h("prFaqBtn2Href", "2nd button link", "/faq"),
      t("prFaqEmailLead", "Note before the email (when an email is set)", "Prefer email? Reach us directly at", 120),
      t("prFaqNoEmailLead", "Note (when no email is set)", "Have a question not listed here?", 120),
      t("prFaqNoEmailLink", "Note link (when no email is set)", "Send us a quick note →", 60),
    ]),
    group("prPage", "Page", [crumb("Pricing & Scopes")]),
  ],
  "how-it-works": [
    group("hiwProcess", "Process strip (top)", [
      t("hiwProcEyebrow", "Small label", "How We Work", 60),
      t("hiwProcTitle", "Heading", "Four clear phases from workflow review to handover.", 160),
      t("hiwProcText", "Text", "No open-ended retainers or black-box setups. Every project follows four predictable steps with your team in control.", 300, true),
      t("hiwProcBtnLabel", "Top-right button text", "See how it works", 60),
      h("hiwProcBtnHref", "Top-right button link", "/how-it-works"),
      t("hiwProcOf", "“of” in “Phase 01 of 04”", "of", 12),
      t("hiwProcResume", "“Resume scroll sync” button", "Resume scroll sync", 40),
      t("hiwProcNote", "Card note (bottom left)", "You keep 100% admin access to every workflow we deliver.", 160),
      t("hiwProcCtaLabel", "Card button text", "Book a free workflow review", 60),
      h("hiwProcCtaHref", "Card button link", "/contact?intent=call&source=process_section"),
    ]),
    ...PHASES.map((p, i) =>
      group(`hiwP${i + 1}`, `Process phase ${i + 1} (empty title = phase hidden)`, [
        t(`hiwP${i + 1}Label`, "Phase label", p.phaseLabel, 40),
        t(`hiwP${i + 1}Duration`, "Duration", p.duration, 40),
        t(`hiwP${i + 1}Title`, "Title", p.title, 120),
        t(`hiwP${i + 1}Text`, "Text", p.detail, 400, true),
        t(`hiwP${i + 1}Deliverable`, "Deliverable", p.deliverable, 120),
        list(`hiwP${i + 1}Points`, "Checkpoints", p.checkpoints),
      ])
    ),
    group("hiwCardsLabels", "Phase cards", [t("hiwMilestoneLabel", "List title in every card", "Milestone Deliverables", 60)]),
    group("hiwDiagram", "Pipeline walkthrough (heading)", [
      t("hiwDiagEyebrow", "Small label", "Interactive Architecture Walkthrough", 80),
      t("hiwDiagTitle", "Heading", "Inspect a production-grade lead & triage pipeline.", 160),
      t("hiwDiagText", "Text", "Select any stage below to see how deterministic validation, qualification rules, CRM commits, and owner handoffs work together.", 300, true),
    ]),
    group("hiwCompare", "Before / after comparison (heading)", [
      t("hiwCmpEyebrow", "Small label", "Before vs. After Process Comparison", 80),
      t("hiwCmpTitle", "Heading", "Compare manual busywork against automated execution.", 160),
      t("hiwCmpText", "Text", "Switch between manual and automated views across lead intake, support triage, and client onboarding.", 300, true),
    ]),
    group("hiwBounds", "Human-in-the-loop box", [
      t("hiwBoundEyebrow", "Small label", "Human-in-the-Loop Standard", 80),
      t("hiwBoundTitle", "Heading", "Clear Boundaries: What Runs Automatically vs. What Stays Human", 160),
      t("hiwAutoTitle", "Left box title", "Handled Automatically (24/7, Sub-Minute)", 80),
      list("hiwAutoPoints", "Left box points", [
        "Field validation, spam filtering, and duplicate CRM checks",
        "Priority fit scoring and territory/owner assignment",
        "Approved policy, turnaround, and onboarding checklist answers",
        "Pre-call summary briefs and scheduled follow-up reminders",
      ]),
      t("hiwHumanTitle", "Right box title", "Always Escalated to Your Team", 80),
      list("hiwHumanPoints", "Right box points", [
        "Custom pricing negotiations and bespoke contract terms",
        "Sensitive client escalations, refunds, or compliance judgments",
        "Final relationship approval on high-value enterprise proposals",
        "Any question outside your explicitly approved knowledge pack",
      ]),
      t("hiwBoundBtnLabel", "Button text", "Test Guardrail Escalation in Live Demo", 80),
      h("hiwBoundBtnHref", "Button link", "/demos?tab=support-generator"),
    ]),
    group("hiwPage", "Page", [crumb("How It Works")]),
  ],
  demos: [group("demosPage", "Page", [crumb("Interactive Demos")])],
  team: [
    group("teamList", "Team members area", [
      t("teamCountOne", "Counter label (1 person)", "Published specialist", 60),
      t("teamCountMany", "Counter label (2+ people)", "Published specialists", 60),
      t("teamFounderChip", "Founder badge", "Founder & Principal", 60),
      t("teamServingLabel", "Location label (location: Site settings)", "Serving:", 40),
      t("teamFocusTitle", "Focus areas title", "Core Engineering Focus Areas", 80),
      list("teamFocusDefault", "Focus areas used when a member has none", [
        "Lead Qualification & CRM Architecture",
        "Policy-Grounded AI Customer Support",
        "Cross-System Operational Workflows",
      ]),
      t("teamStdTitle", "Dark box title", "Engagement Standard", 60),
      t("teamStdText", "Dark box text", "Every client receives written workflow specifications, staged edge-case testing, and direct walkthroughs at times that suit your team.", 300, true),
      t("teamStdBtnLabel", "Dark box button text", "Book a Workflow Review", 60),
      h("teamStdBtnHref", "Dark box button link", "/contact?intent=call"),
    ]),
    group("teamPage", "Page", [
      crumb("About", "teamCrumbParent", "Breadcrumb — parent page name"),
      { ...h("teamCrumbParentHref", "Breadcrumb — parent page link", "/about") },
      crumb("Founder & Team"),
    ]),
  ],
  faq: [group("faqPage", "Page", [crumb("FAQ")])],
  "privacy-policy": [
    group("legalContact", "Contact paragraph", [
      t("legalEmailLead", "Text before the email (when an email is set)", "Direct privacy requests to", 120),
      t("legalNoEmailLink", "Link text (when no email is set)", "Submit a privacy request via our contact page →", 120),
    ]),
    group("legalLinks", "Bottom links", LEGAL_LINKS([
      ["Terms of Service →", "/terms-of-service"],
      ["Cookie & Storage Policy →", "/cookie-policy"],
      ["Contact {company} →", "/contact"],
    ])),
    group("legalPage", "Page", [crumb("Privacy Policy")]),
  ],
  "terms-of-service": [
    group("legalContact", "Contact paragraph", [
      t("legalEmailLead", "Text before the email (when an email is set)", "Email", 120),
      t("legalNoEmailLink", "Link text (when no email is set)", "Reach us through our contact page →", 120),
    ]),
    group("legalLinks", "Bottom links", LEGAL_LINKS([
      ["Privacy Policy →", "/privacy-policy"],
      ["Cookie & Storage Policy →", "/cookie-policy"],
      ["Contact {company} →", "/contact"],
    ])),
    group("legalPage", "Page", [crumb("Terms of Service")]),
  ],
  "cookie-policy": [
    group("cookieButton", "Contact paragraph", [
      t("cookiePrefsLabel", "Cookie settings button", "Manage Cookie Preferences", 60),
    ]),
    group("legalLinks", "Bottom links", LEGAL_LINKS([
      ["Privacy Policy →", "/privacy-policy"],
      ["Terms of Service →", "/terms-of-service"],
      ["Contact {company} →", "/contact"],
    ])),
    group("legalPage", "Page", [crumb("Cookie Policy")]),
  ],
};
