import type { LeadRecord, LeadStatus } from "@/types/content";
import type { DatabaseErrorEvent, SiteErrorIncident } from "@/lib/database";

/**
 * Phase 35 — the dashboard's live activity report: site errors, new leads and
 * form submissions by source. Pure (no I/O) so it is unit-tested; the API
 * route feeds it database rows and the dashboard widget polls the route.
 */

export const ACTIVITY_REPORT_POLL_MS = 30_000;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface ActivityLeadItem {
  id: string;
  name: string;
  company: string;
  service: string;
  sourceLabel: string;
  status: LeadStatus;
  createdAt: string;
}

export interface ActivityErrorItem {
  id: string;
  severity: "critical" | "warning";
  source: string;
  route: string;
  message: string;
  occurrences: number;
  lastSeenAt: string;
}

export interface ActivitySourceRow {
  source: string;
  label: string;
  last24h: number;
  last7d: number;
}

export interface ActivityReport {
  checkedAt: string;
  /** False when the user may not see leads (no `leads:view`): lead data is empty. */
  leadsVisible: boolean;
  leads: {
    newCount: number;
    today: number;
    last24h: number;
    last7d: number;
    /** Submissions per day, oldest → newest (7 entries, local-to-server UTC days). */
    daily: { date: string; count: number }[];
    recent: ActivityLeadItem[];
    bySource: ActivitySourceRow[];
  };
  errors: {
    unresolved: number;
    critical: number;
    last24h: number;
    databaseEvents24h: number;
    recent: ActivityErrorItem[];
  };
  /** Highest-severity state for the header pill. */
  status: "healthy" | "attention" | "critical";
}

const SOURCE_LABELS: [RegExp, string][] = [
  [/^footer_subscribe/, "Newsletter (footer)"],
  [/^home_neural_contact/, "Home page form"],
  [/^contact_page/, "Contact page form"],
  [/^website_contact/, "Website contact form"],
  [/^csv_import/, "CSV import"],
  [/^manual|^admin/, "Added in Admin"],
];

/** "contact_page:simple" → "Contact page form". Unknown sources are prettified. */
export function leadSourceLabel(source: string | null | undefined): string {
  const raw = (source || "website_contact").trim();
  for (const [pattern, label] of SOURCE_LABELS) {
    if (pattern.test(raw)) return label;
  }
  const pretty = raw.split(":")[0].replace(/[_-]+/g, " ").trim();
  return pretty ? pretty.charAt(0).toUpperCase() + pretty.slice(1) : "Website";
}

function ms(iso: string | null | undefined): number {
  const value = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(value) ? value : NaN;
}

function clip(text: string, max: number): string {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

export function buildActivityReport(input: {
  leads: LeadRecord[];
  leadsVisible: boolean;
  incidents: SiteErrorIncident[];
  databaseErrors: DatabaseErrorEvent[];
  now?: number;
}): ActivityReport {
  const now = input.now ?? Date.now();
  const dayAgo = now - DAY_MS;
  const weekAgo = now - 7 * DAY_MS;
  const todayKey = new Date(now).toISOString().slice(0, 10);

  const leads = input.leadsVisible ? input.leads : [];
  const timed = leads
    .map((lead) => ({ lead, at: ms(lead.createdAt) }))
    .filter((entry) => Number.isFinite(entry.at))
    .sort((a, b) => b.at - a.at);

  const daily = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now - (6 - index) * DAY_MS).toISOString().slice(0, 10);
    return { date, count: 0 };
  });
  const sources = new Map<string, ActivitySourceRow>();
  let last24h = 0;
  let last7d = 0;
  let today = 0;
  for (const { lead, at } of timed) {
    const key = lead.createdAt.slice(0, 10);
    if (key === todayKey) today += 1;
    const bucket = daily.find((d) => d.date === key);
    if (bucket) bucket.count += 1;
    if (at < weekAgo) continue;
    last7d += 1;
    const recentDay = at >= dayAgo;
    if (recentDay) last24h += 1;
    const label = leadSourceLabel(lead.source);
    const row = sources.get(label) ?? { source: lead.source || "website_contact", label, last24h: 0, last7d: 0 };
    row.last7d += 1;
    if (recentDay) row.last24h += 1;
    sources.set(label, row);
  }

  const unresolved = input.incidents.filter((incident) => !incident.resolved);
  const recentErrors = [...unresolved]
    .sort((a, b) => (ms(b.lastSeenAt) || 0) - (ms(a.lastSeenAt) || 0))
    .slice(0, 6)
    .map(
      (incident): ActivityErrorItem => ({
        id: incident.id,
        severity: incident.severity,
        source: incident.source,
        route: clip(incident.route, 80),
        message: clip(incident.message, 160),
        occurrences: incident.occurrences,
        lastSeenAt: incident.lastSeenAt,
      })
    );
  const critical = unresolved.filter((incident) => incident.severity === "critical").length;
  const errors24h = unresolved.filter((incident) => ms(incident.lastSeenAt) >= dayAgo).length;
  const databaseEvents24h = input.databaseErrors.filter((event) => ms(event.timestamp) >= dayAgo).length;

  return {
    checkedAt: new Date(now).toISOString(),
    leadsVisible: input.leadsVisible,
    leads: {
      newCount: leads.filter((lead) => lead.status === "New").length,
      today,
      last24h,
      last7d,
      daily,
      recent: timed.slice(0, 6).map(
        ({ lead }): ActivityLeadItem => ({
          id: lead.id,
          name: clip(lead.name, 60),
          company: clip(lead.company, 60),
          service: clip(lead.interestedService, 60),
          sourceLabel: leadSourceLabel(lead.source),
          status: lead.status,
          createdAt: lead.createdAt,
        })
      ),
      bySource: [...sources.values()].sort((a, b) => b.last7d - a.last7d || a.label.localeCompare(b.label)),
    },
    errors: {
      unresolved: unresolved.length,
      critical,
      last24h: errors24h,
      databaseEvents24h,
      recent: recentErrors,
    },
    status: critical > 0 ? "critical" : unresolved.length > 0 || databaseEvents24h > 0 ? "attention" : "healthy",
  };
}

/** "3 min ago" style label (client & server safe). */
export function relativeTimeLabel(iso: string, now = Date.now()): string {
  const at = ms(iso);
  if (!Number.isFinite(at)) return "";
  const seconds = Math.max(0, Math.round((now - at) / 1000));
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return `${days} d ago`;
}
