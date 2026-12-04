import React from "react";
import {
  ArrowRight,
  Calendar,
} from "lucide-react";
import {
  NEXT_STAGE_MAP,
  PIPELINE_STATUSES,
  PRIORITY_BADGE_CLASSES,
  isFollowUpOverdue,
} from "@/features/admin/leads/lead-pipeline";
import type { LeadsCrmState } from "@/features/admin/leads/useLeadsCrm";

/** 6-column Kanban pipeline board with quick stage advance. */
export function LeadKanbanBoard({
  filteredLeads,
  selectedLead,
  canManageLeads,
  saving,
  handleSelectLead,
  handleQuickAdvance,
}: Pick<
  LeadsCrmState,
  | "filteredLeads"
  | "selectedLead"
  | "saving"
  | "handleSelectLead"
  | "handleQuickAdvance"
> & { canManageLeads: boolean }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
      {PIPELINE_STATUSES.map((stage) => {
        const stageLeads = filteredLeads.filter((l) => l.status === stage);
        const nextStage = NEXT_STAGE_MAP[stage];
        return (
          <div
            key={stage}
            className="flex flex-col rounded-card border border-line bg-surface-muted/40 p-3"
          >
            <div className="mb-3 flex items-center justify-between px-1">
              <span className="text-xs font-bold text-ink-heading">
                {stage}
              </span>
              <span className="rounded-full bg-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-primary">
                {stageLeads.length}
              </span>
            </div>

            <div className="space-y-2.5">
              {stageLeads.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line py-6 text-center text-[11px] text-ink-muted">
                  Empty stage
                </p>
              ) : (
                stageLeads.map((lead) => {
                  const isSelected = selectedLead?.id === lead.id;
                  const pr = lead.priority || "Medium";
                  return (
                    <div
                      key={lead.id}
                      className={`rounded-xl border bg-surface-card p-3 transition-all ${
                        isSelected
                          ? "border-primary ring-2 ring-[var(--mt-ring-focus)]"
                          : "border-line hover:border-line-strong"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectLead(lead)}
                        className="w-full text-left"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <p className="truncate text-xs font-bold text-ink-heading">
                            {lead.name}
                          </p>
                          <span
                            className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${PRIORITY_BADGE_CLASSES[pr]}`}
                          >
                            {pr}
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-ink-muted">
                          {lead.company}
                          {typeof lead.proposalValue === "number"
                            ? ` · $${lead.proposalValue.toLocaleString()}`
                            : ""}
                        </p>
                        <p className="mt-1.5 line-clamp-2 text-[11px] text-ink-body">
                          {lead.businessProblem}
                        </p>
                      </button>
                      {canManageLeads && nextStage && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleQuickAdvance(lead, nextStage)}
                          className="mt-2.5 inline-flex w-full items-center justify-between rounded-md border border-line bg-surface-muted px-2 py-1 text-[10px] font-semibold text-primary hover:bg-accent-subtle"
                        >
                          <span>Move → {nextStage}</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Master list for the classic split view. */
export function LeadSplitList({
  filteredLeads,
  selectedLead,
  todayIso,
  handleSelectLead,
}: Pick<LeadsCrmState, "filteredLeads" | "selectedLead" | "todayIso" | "handleSelectLead">) {
  return (
    <div className="space-y-2.5 lg:col-span-5">
      {filteredLeads.map((lead) => {
        const isSelected = selectedLead?.id === lead.id;
        const isOverdue = isFollowUpOverdue(lead, todayIso);
        const pr = lead.priority || "Medium";

        return (
          <button
            key={lead.id}
            type="button"
            onClick={() => handleSelectLead(lead)}
            className={`w-full rounded-card border p-4 text-left transition-all ${
              isSelected
                ? "border-primary bg-surface-card ring-2 ring-[var(--mt-ring-focus)]"
                : "border-line bg-surface-card hover:border-line-strong"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink-heading">
                  {lead.name}
                </p>
                <p className="truncate text-xs text-ink-muted">
                  {lead.company} · {lead.industry}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${PRIORITY_BADGE_CLASSES[pr]}`}
                >
                  {pr}
                </span>
                <span className="rounded-full border border-line bg-surface-muted px-2.5 py-0.5 text-[11px] font-semibold text-ink-heading">
                  {lead.status}
                </span>
              </div>
            </div>

            <p className="mt-2 line-clamp-2 text-xs text-ink-body">
              {lead.businessProblem}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
              <span>{lead.createdAt.slice(0, 10)}</span>
              <span>·</span>
              <span className="font-medium text-primary">
                {lead.interestedService}
              </span>
              {typeof lead.proposalValue === "number" && (
                <span className="rounded bg-status-success/10 px-1.5 py-0.5 font-mono font-semibold text-status-success">
                  ${lead.proposalValue.toLocaleString()}
                </span>
              )}
              {lead.isDuplicateFlag && (
                <span className="rounded bg-status-warning/15 px-1.5 py-0.5 font-semibold text-status-warning">
                  Repeat Email
                </span>
              )}
              {lead.followUpDate && (
                <span
                  className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium ${
                    isOverdue
                      ? "bg-status-error/15 text-status-error"
                      : "bg-surface-muted text-ink-heading"
                  }`}
                >
                  <Calendar className="h-3 w-3" />
                  {lead.followUpDate.slice(0, 10)}
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
