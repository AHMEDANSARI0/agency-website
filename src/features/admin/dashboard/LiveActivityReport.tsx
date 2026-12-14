"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Bug, CheckCircle2, Inbox, RefreshCw, Send } from "lucide-react";
import {
  ACTIVITY_REPORT_POLL_MS,
  relativeTimeLabel,
  type ActivityReport,
} from "@/features/system/activity-report";
import { RefreshLiveSiteButton } from "@/features/admin/dashboard/RefreshLiveSiteButton";

interface LiveActivityReportProps {
  initialReport: ActivityReport;
}

const STATUS_PILL: Record<ActivityReport["status"], { label: string; className: string }> = {
  healthy: { label: "All good", className: "bg-[color-mix(in_srgb,var(--mt-color-success)_15%,transparent)] text-status-success" },
  attention: { label: "Needs attention", className: "bg-[color-mix(in_srgb,var(--mt-color-warning)_15%,transparent)] text-status-warning" },
  critical: { label: "Critical errors", className: "bg-[color-mix(in_srgb,var(--mt-color-error)_15%,transparent)] text-status-error" },
};

function Stat({
  icon: Icon,
  label,
  value,
  hint,
  tone = "default",
  href,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  hint: string;
  tone?: "default" | "warning" | "error" | "success";
  href?: string;
}) {
  const toneClass =
    tone === "error"
      ? "text-status-error"
      : tone === "warning"
        ? "text-status-warning"
        : tone === "success"
          ? "text-status-success"
          : "text-primary";
  const body = (
    <>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-ink-muted">{label}</span>
        <Icon className={`h-4 w-4 ${toneClass}`} />
      </div>
      <p className="mt-1 text-2xl font-bold tabular-nums text-ink-heading">{value}</p>
      <p className="text-[11px] text-ink-muted">{hint}</p>
    </>
  );
  const className = "block rounded-xl border border-line bg-surface p-3.5";
  return href ? (
    <Link href={href} className={`${className} transition-colors hover:border-primary`}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

/**
 * Phase 35 — live report on the Admin dashboard: errors, new leads and form
 * submissions, refreshed every 30 s (and when the tab regains focus).
 */
export function LiveActivityReport({ initialReport }: LiveActivityReportProps) {
  const [report, setReport] = useState(initialReport);
  const [refreshing, setRefreshing] = useState(false);
  const [stale, setStale] = useState(false);
  const [now, setNow] = useState(() => Date.parse(initialReport.checkedAt));
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setRefreshing(true);
    try {
      const res = await fetch("/api/admin/system/activity", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setReport((await res.json()) as ActivityReport);
      setStale(false);
    } catch {
      setStale(true);
    } finally {
      inFlight.current = false;
      setRefreshing(false);
      setNow(Date.now());
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, ACTIVITY_REPORT_POLL_MS);
    const clock = window.setInterval(() => setNow(Date.now()), 15_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(clock);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const pill = STATUS_PILL[report.status];
  const maxDaily = Math.max(1, ...report.leads.daily.map((d) => d.count));

  return (
    <section
      aria-labelledby="live-activity-heading"
      data-testid="live-activity-report"
      className="rounded-card border border-[var(--mt-border-card)] bg-surface-card p-5 shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-status-success opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-status-success" />
          </span>
          <h2 id="live-activity-heading" className="text-base font-semibold text-ink-heading">
            Live report
          </h2>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${pill.className}`}>{pill.label}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
          <RefreshLiveSiteButton />
          <span aria-live="polite">
            {stale ? "Offline — showing last data · " : ""}Updated {relativeTimeLabel(report.checkedAt, now)}
          </span>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={refreshing}
            aria-label="Refresh live report"
            className="rounded-lg border border-line p-1.5 text-ink-muted hover:text-ink-heading disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          icon={Inbox}
          label="New leads"
          value={report.leads.newCount}
          hint="Status “New” — waiting for a reply"
          tone={report.leads.newCount > 0 ? "warning" : "success"}
          href={report.leadsVisible ? "/admin/leads" : undefined}
        />
        <Stat
          icon={Send}
          label="Form submissions"
          value={report.leads.last24h}
          hint={`Last 24 h · ${report.leads.last7d} in 7 days`}
          href={report.leadsVisible ? "/admin/leads" : undefined}
        />
        <Stat
          icon={Bug}
          label="Open site errors"
          value={report.errors.unresolved}
          hint={`${report.errors.critical} critical · ${report.errors.last24h} seen in 24 h`}
          tone={report.errors.critical > 0 ? "error" : report.errors.unresolved > 0 ? "warning" : "success"}
          href="/admin/diagnostics"
        />
        <Stat
          icon={AlertTriangle}
          label="Database warnings"
          value={report.errors.databaseEvents24h}
          hint="Fallback / timeout events in 24 h"
          tone={report.errors.databaseEvents24h > 0 ? "warning" : "success"}
          href="/admin/diagnostics"
        />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Submissions by source (7 days)</h3>
          {!report.leadsVisible ? (
            <p className="text-xs text-ink-muted">Your role cannot view leads.</p>
          ) : report.leads.bySource.length === 0 ? (
            <p className="text-xs text-ink-muted">No form submissions in the last 7 days.</p>
          ) : (
            <ul className="space-y-1.5">
              {report.leads.bySource.map((row) => (
                <li key={row.label} className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate text-ink-body">{row.label}</span>
                  <span className="shrink-0 tabular-nums text-ink-heading">
                    <b>{row.last7d}</b>
                    {row.last24h > 0 && <span className="ml-1 text-status-success">+{row.last24h} today</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {report.leadsVisible && (
            <div className="flex h-12 items-end gap-1 pt-2" aria-label="Submissions per day, last 7 days">
              {report.leads.daily.map((day) => (
                <div key={day.date} className="flex flex-1 flex-col items-center gap-0.5" title={`${day.date}: ${day.count}`}>
                  <div
                    className="w-full rounded-sm bg-[color-mix(in_srgb,var(--mt-color-primary)_70%,transparent)]"
                    style={{ height: `${Math.max(3, (day.count / maxDaily) * 36)}px` }}
                  />
                  <span className="text-[9px] text-ink-muted">{day.date.slice(8)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Latest leads</h3>
            {report.leadsVisible && (
              <Link href="/admin/leads" className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline">
                Open CRM <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </div>
          {report.leads.recent.length === 0 ? (
            <p className="text-xs text-ink-muted">{report.leadsVisible ? "No leads yet." : "Your role cannot view leads."}</p>
          ) : (
            <ul className="divide-y divide-line">
              {report.leads.recent.map((lead) => (
                <li key={lead.id} className="py-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-ink-heading">
                      {lead.name}
                      {lead.company ? <span className="font-normal text-ink-muted"> · {lead.company}</span> : null}
                    </span>
                    <span className="shrink-0 text-[11px] text-ink-muted">{relativeTimeLabel(lead.createdAt, now)}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-ink-muted">
                    <span className="truncate">{lead.sourceLabel}</span>
                    {lead.status === "New" && (
                      <span className="rounded-full bg-[color-mix(in_srgb,var(--mt-color-warning)_15%,transparent)] px-1.5 text-[10px] font-semibold text-status-warning">New</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Open errors</h3>
            <Link href="/admin/diagnostics" className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline">
              Error log <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {report.errors.recent.length === 0 ? (
            <p className="flex items-center gap-1.5 text-xs text-status-success">
              <CheckCircle2 className="h-3.5 w-3.5" /> No open errors.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {report.errors.recent.map((error) => (
                <li key={error.id} className="py-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-[11px] text-ink-heading">{error.route}</span>
                    <span className="shrink-0 text-[11px] text-ink-muted">{relativeTimeLabel(error.lastSeenAt, now)}</span>
                  </div>
                  <p className={`line-clamp-2 text-[11px] ${error.severity === "critical" ? "text-status-error" : "text-ink-body"}`}>
                    {error.message}
                    {error.occurrences > 1 ? ` (×${error.occurrences})` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
