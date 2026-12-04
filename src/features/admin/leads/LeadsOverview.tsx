import React from "react";
import { PIPELINE_STATUSES } from "@/features/admin/leads/lead-pipeline";
import type { LeadsCrmState } from "@/features/admin/leads/useLeadsCrm";

/** Executive pipeline KPI strip. */
export function LeadKpiStrip({
  leads,
  countsByStatus,
  overdueCount,
  activePipelineValue,
}: Pick<LeadsCrmState, "leads" | "countsByStatus" | "overdueCount" | "activePipelineValue">) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      <div className="rounded-card border border-[var(--mt-border-card)] bg-surface-card p-4 shadow-card">
        <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
          Total Enquiries
        </span>
        <p className="mt-1 text-2xl font-bold text-ink-heading">{leads.length}</p>
      </div>
      <div className="rounded-card border border-[var(--mt-border-card)] bg-surface-card p-4 shadow-card">
        <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
          Awaiting Triage
        </span>
        <p className="mt-1 text-2xl font-bold text-primary">
          {countsByStatus["New"] ?? 0}
        </p>
      </div>
      <div className="rounded-card border border-[var(--mt-border-card)] bg-surface-card p-4 shadow-card">
        <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
          Follow-Ups Due
        </span>
        <p className="mt-1 text-2xl font-bold text-ink-heading">{overdueCount}</p>
      </div>
      <div className="rounded-card border border-[var(--mt-border-card)] bg-surface-card p-4 shadow-card">
        <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
          Won Engagements
        </span>
        <p className="mt-1 text-2xl font-bold text-status-success">
          {countsByStatus["Won"] ?? 0}
        </p>
      </div>
      <div className="col-span-2 rounded-card border border-[var(--mt-border-card)] bg-surface-card p-4 shadow-card lg:col-span-1">
        <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
          Pipeline Value
        </span>
        <p className="mt-1 text-2xl font-bold text-ink-heading">
          {activePipelineValue > 0
            ? `$${activePipelineValue.toLocaleString()}`
            : "$0"}
        </p>
      </div>
    </div>
  );
}

/** Status pipeline filter tabs with live counts. */
export function LeadStatusTabs({
  statusFilter,
  setStatusFilter,
  countsByStatus,
}: Pick<LeadsCrmState, "statusFilter" | "setStatusFilter" | "countsByStatus">) {
  return (
    <div
      className="flex flex-wrap gap-2"
      role="tablist"
      aria-label="Filter leads by status"
    >
      {(["ALL", ...PIPELINE_STATUSES] as const).map((st) => {
        const active = statusFilter === st;
        return (
          <button
            key={st}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => setStatusFilter(st)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-line bg-surface-card text-ink-body hover:bg-surface-muted"
            }`}
          >
            <span>{st === "ALL" ? "All Enquiries" : st}</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[11px] ${
                active
                  ? "bg-white/20 text-primary-foreground"
                  : "bg-surface-muted text-ink-muted"
              }`}
            >
              {countsByStatus[st] ?? 0}
            </span>
          </button>
        );
      })}
    </div>
  );
}
