import type { LeadPriority, LeadRecord, LeadStatus } from "@/types/content";

/** Lead CRM pipeline vocabulary shared by the admin CRM components. */
export const PIPELINE_STATUSES: LeadStatus[] = [
  "New",
  "Contacted",
  "Qualified",
  "Proposal Sent",
  "Won",
  "Lost",
];

export const LEAD_PRIORITIES: LeadPriority[] = ["Low", "Medium", "High", "Urgent"];

export const PRIORITY_BADGE_CLASSES: Record<LeadPriority, string> = {
  Low: "border-line bg-surface-muted text-ink-muted",
  Medium: "border-line bg-surface text-ink-heading",
  High: "border-status-warning/40 bg-status-warning/15 text-status-warning",
  Urgent: "border-status-error/40 bg-status-error/15 text-status-error",
};

export const NEXT_STAGE_MAP: Partial<Record<LeadStatus, LeadStatus>> = {
  New: "Contacted",
  Contacted: "Qualified",
  Qualified: "Proposal Sent",
  "Proposal Sent": "Won",
};

export function addDaysIso(days: number): string {
  const dt = new Date();
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export const DEFAULT_LEAD_SOURCE = "website_contact_form";

/** Normalised attribution source (blank -> website contact form). */
export function leadSourceOf(lead: Pick<LeadRecord, "source">): string {
  return (lead.source || DEFAULT_LEAD_SOURCE).trim() || DEFAULT_LEAD_SOURCE;
}

export interface LeadFilterCriteria {
  searchQuery: string;
  statusFilter: "ALL" | LeadStatus;
  priorityFilter: "ALL" | LeadPriority;
  sourceFilter: string;
  duplicatesOnly: boolean;
  followUpOnly: boolean;
}

/** Applies status/priority/source/toggle filters plus free-text search. */
export function filterLeads(leads: LeadRecord[], criteria: LeadFilterCriteria): LeadRecord[] {
  const { statusFilter, priorityFilter, sourceFilter, duplicatesOnly, followUpOnly } = criteria;
  const q = criteria.searchQuery.trim().toLowerCase();
  return leads.filter((lead) => {
    const leadPriority = lead.priority || "Medium";
    const leadSource = leadSourceOf(lead);

    if (statusFilter !== "ALL" && lead.status !== statusFilter) return false;
    if (priorityFilter !== "ALL" && leadPriority !== priorityFilter) {
      return false;
    }
    if (sourceFilter !== "ALL" && leadSource !== sourceFilter) return false;
    if (duplicatesOnly && !lead.isDuplicateFlag) return false;
    if (followUpOnly && !lead.followUpDate) return false;
    if (!q) return true;
    return (
      lead.name.toLowerCase().includes(q) ||
      lead.email.toLowerCase().includes(q) ||
      lead.company.toLowerCase().includes(q) ||
      lead.industry.toLowerCase().includes(q) ||
      lead.interestedService.toLowerCase().includes(q) ||
      lead.businessProblem.toLowerCase().includes(q) ||
      leadSource.toLowerCase().includes(q)
    );
  });
}

export interface LeadTimelineItem {
  id: string;
  kind: "note" | "status";
  timestamp: string;
  actor: string;
  title: string;
  body?: string;
}

/** Notes + stage history merged newest-first. */
export function buildLeadTimeline(lead: LeadRecord): LeadTimelineItem[] {
  const items: LeadTimelineItem[] = [];

  for (const note of lead.notes) {
    items.push({
      id: note.id,
      kind: "note",
      timestamp: note.createdAt,
      actor: note.authorName,
      title: "Internal Qualification Note",
      body: note.text,
    });
  }

  lead.statusHistory.forEach((hist, idx) => {
    items.push({
      id: `hist-${hist.changedAt}-${idx}`,
      kind: "status",
      timestamp: hist.changedAt,
      actor: hist.changedBy,
      title: hist.from
        ? `Stage moved: ${hist.from} → ${hist.to}`
        : `Created in stage: ${hist.to}`,
      body: hist.note,
    });
  });

  return items.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

/** Follow-up date reached on an open (not Won/Lost) lead. */
export function isFollowUpOverdue(
  lead: Pick<LeadRecord, "followUpDate" | "status">,
  todayIso: string
): boolean {
  return (
    Boolean(lead.followUpDate) &&
    (lead.followUpDate as string) <= todayIso &&
    lead.status !== "Won" &&
    lead.status !== "Lost"
  );
}

/** "$4,500" style input -> number | null; `valid: false` for negative/NaN input. */
export function parseProposalValue(raw: string): { valid: boolean; value: number | null } {
  const clean = raw.replace(/[$,\s]/g, "");
  const value = clean ? Number(clean) : null;
  const valid = !clean || (value !== null && Number.isFinite(value) && value >= 0);
  return { valid, value };
}
