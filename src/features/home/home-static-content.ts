import {
  Briefcase,
  Cpu,
  Database,
  Layers,
  Lock,
  Users,
} from "lucide-react";

/**
 * Static editorial content for the public home page. Kept out of the route
 * file so `src/app/(website)/page.tsx` only orchestrates section order.
 */
export const OUTCOME_BENTO_CARDS = [
  {
    code: "Outcome 01",
    tag: "Faster Replies",
    title: "Every new lead answered & added to your CRM in minutes",
    href: "/services/lead-management",
  },
  {
    code: "Outcome 02",
    tag: "Safe AI Replies",
    title: "Helpful answers from your own policies — human sign-off on the rest",
    href: "/services/ai-customer-support",
  },
  {
    code: "Outcome 03",
    tag: "Less Busywork",
    title: "Stop copy-pasting the same client details across five tools",
    href: "/services/workflow-automation",
  },
];

export const CLIENT_PROFILES = [
  {
    id: "service-businesses",
    badge: "Segment 01",
    title: "Service Businesses & Clinics",
    summary:
      "Capture urgent enquiries 24/7, qualify job or appointment scope automatically, and eliminate missed after-hours calls.",
    outcomes: [
      "Instant enquiry response & booking handoff",
      "Structured job/intake details before staff call back",
      "Automated follow-up reminders so warm leads never stall",
    ],
    icon: Briefcase,
    href: "/solutions#service-businesses",
  },
  {
    id: "consultants",
    badge: "Segment 02",
    title: "Consultants & Advisory Practices",
    summary:
      "Protect senior billable hours by automating discovery qualification, pre-call research briefs, and client onboarding checklists.",
    outcomes: [
      "Pre-call context brief delivered to Slack/WhatsApp",
      "Policy-grounded answers to routine scope questions",
      "1-click client folder & kickoff task provisioning",
    ],
    icon: Users,
    href: "/solutions#consultants",
  },
  {
    id: "agencies",
    badge: "Segment 03",
    title: "Boutique & Growing Agencies",
    summary:
      "Standardize client intake, CRM pipeline hygiene, workspace setup, and recurring operational status digests without hiring extra admin.",
    outcomes: [
      "Zero manual re-entry between CRM, Notion & Slack",
      "Consistent onboarding experience on every new retainer",
      "Clear operational visibility across active accounts",
    ],
    icon: Layers,
    href: "/solutions#agencies",
  },
];

export const GOVERNANCE_CARDS = [
  {
    code: "Guardrail 01",
    title: "Deterministic Validation First",
    summary:
      "Every payload passes strict schema validation, spam filtering, and idempotency checks before touching your CRM or triggering AI.",
    chip: "Zod + Atomic SQL Persistence",
    icon: Database,
  },
  {
    code: "Guardrail 02",
    title: "Bounded AI + Human Approval",
    summary:
      "AI never invents discounts, legal commitments, or unapproved policies. High-judgment decisions pause cleanly for one-click team approval.",
    chip: "Human-in-the-Loop Gates",
    icon: Lock,
  },
  {
    code: "Guardrail 03",
    title: "100% Client IP & Repo Handover",
    summary:
      "You retain complete ownership of your workflows, code, prompts, and plain-English runbooks — zero black-box vendor lock-in.",
    chip: "Full Admin Ownership",
    icon: Cpu,
  },
];
