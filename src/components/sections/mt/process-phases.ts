/**
 * The 4 delivery phases of the How it works process strip (plain data — the
 * server-side page labels use it as the editable defaults, Phase 48).
 */
export interface ProcessPhaseItem {
  num: string;
  phaseLabel: string;
  duration: string;
  title: string;
  detail: string;
  deliverable: string;
  checkpoints: string[];
}

export const PROCESS_PHASES_4: ProcessPhaseItem[] = [
  {
    num: "01",
    phaseLabel: "Phase 01",
    duration: "Days 1–3",
    title: "Workflow Review & Written Scope",
    detail:
      "We map how enquiries, messages, and admin tasks move through your inbox and CRM today, then give you a plain-English scope before any build starts.",
    deliverable: "Written Bottleneck Map & Fixed Scope",
    checkpoints: [
      "25-minute review of your current lead & support flow",
      "Clear list of what runs automatically vs. what stays human",
      "Fixed scope and timeline agreed upfront",
    ],
  },
  {
    num: "02",
    phaseLabel: "Phase 02",
    duration: "Week 1",
    title: "Rules, Guardrails & Approval Gates",
    detail:
      "We set strict validation rules, duplicate protection, and human sign-off gates so AI never invents prices, discounts, or unapproved promises.",
    deliverable: "Approved Rules & Escalation Guardrails",
    checkpoints: [
      "Answers restricted strictly to your approved FAQs and policies",
      "One-click human approval for quotes and custom requests",
      "Duplicate-safe CRM contact and deal matching",
    ],
  },
  {
    num: "03",
    phaseLabel: "Phase 03",
    duration: "Week 2",
    title: "Staging Build & Team Walkthrough",
    detail:
      "We connect your forms, CRM, WhatsApp/Slack alerts, and calendar inside a safe test environment and walk your team through real sample runs.",
    deliverable: "Tested Staging Workflow & Live Walkthrough",
    checkpoints: [
      "Connected end-to-end in staging without disrupting live leads",
      "Tested against after-hours spikes, spam, and edge cases",
      "Plain-English walkthrough with your team before go-live",
    ],
  },
  {
    num: "04",
    phaseLabel: "Phase 04",
    duration: "Launch & Beyond",
    title: "Go-Live, Training & Full Ownership",
    detail:
      "We switch the workflow live, monitor early runs closely, and hand over full admin access and simple guides — your business owns everything.",
    deliverable: "100% Client-Owned System & Plain-English Guide",
    checkpoints: [
      "Full admin ownership of workflows, prompts, and accounts",
      "Short written & recorded guide for new staff",
      "Post-launch check-in to tune rules once real volume flows",
    ],
  },
];
