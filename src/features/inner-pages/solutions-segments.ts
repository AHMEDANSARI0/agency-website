/**
 * Phase 48 — the three industry profiles of the Solutions page (plain data).
 * Their texts are the editable defaults of the page builder fields.
 */
export interface SolutionSegment {
  id: string;
  badge: string;
  title: string;
  summary: string;
  bottlenecks: string[];
  automations: string[];
  preferredServiceSlugs: string[];
}

export const SOLUTION_SEGMENTS: SolutionSegment[] = [
  {
    id: "service-businesses",
    badge: "Service Businesses",
    title: "Local, Regional & Commercial Service Operators",
    summary:
      "Respond to inbound quote requests faster, eliminate missed after-hours enquiries, and keep scheduling and CRM records synchronized without hiring extra admin staff.",
    bottlenecks: [
      "Missed calls or web enquiries sitting unanswered overnight or on weekends",
      "Staff manually copying enquiry details from email into spreadsheets or job boards",
      "Inconsistent follow-up on pending quotes and service renewals",
    ],
    automations: [
      "Instant multi-channel lead capture with structured qualification questions",
      "Automated routing by service area, postcode/ZIP, or job urgency",
      "Policy-grounded FAQ assistant for hours, service scope, and booking preparation",
    ],
    preferredServiceSlugs: ["lead-management", "ai-customer-support"],
  },
  {
    id: "consultants",
    badge: "Consultants & Advisory Firms",
    title:
      "Independent Consultants, Fractional Leaders & Specialist Practices",
    summary:
      "Protect billable hours by automating prospect qualification, pre-call discovery briefs, client onboarding intake, and routine document follow-ups.",
    bottlenecks: [
      "Discovery calls booked by unqualified or out-of-scope prospects",
      "Hours spent chasing onboarding questionnaires and engagement documents",
      "Context scattered across email threads, calendar notes, and Notion/Docs",
    ],
    automations: [
      "Pre-booking intake scoring + automated pre-call summary brief in your inbox",
      "Triggered client onboarding checklist & folder provisioning once a proposal is signed",
      "Internal research & meeting-note synthesis grounded in your own methodology",
    ],
    preferredServiceSlugs: ["ai-sales-intelligence", "workflow-automation"],
  },
  {
    id: "agencies",
    badge: "Small & Boutique Agencies",
    title: "Marketing, Creative, Technical & Recruitment Agencies",
    summary:
      "Standardize client intake, eliminate chaotic handoffs between sales and delivery, and automate recurring status updates so your team stays focused on client results.",
    bottlenecks: [
      "Sales-to-delivery handoffs missing critical brief details or asset links",
      "Account managers manually compiling weekly reporting emails from 4+ tools",
      "Scope-creep support requests arriving across Slack, email, and forms",
    ],
    automations: [
      "Automated deal-won kickoff workflow (project board, intake form, Slack alert)",
      "Structured client request triage with SLA tracking and escalation rules",
      "Automated KPI digest drafts ready for account-manager review before sending",
    ],
    preferredServiceSlugs: ["ai-operations", "ai-analytics"],
  },
];
