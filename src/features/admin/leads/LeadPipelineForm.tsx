import React from "react";
import {
  LEAD_PRIORITIES,
  PIPELINE_STATUSES,
  addDaysIso,
} from "@/features/admin/leads/lead-pipeline";
import type { LeadsCrmState } from "@/features/admin/leads/useLeadsCrm";
import type { LeadPriority, LeadStatus } from "@/types/content";

/** Pipeline stage, deal valuation and follow-up schedule form. */
export function LeadPipelineForm({
  handleSavePipeline,
  statusDraft,
  setStatusDraft,
  priorityDraft,
  setPriorityDraft,
  proposalValueDraft,
  setProposalValueDraft,
  expectedCloseDraft,
  setExpectedCloseDraft,
  followUpDraft,
  setFollowUpDraft,
  statusNote,
  setStatusNote,
  lostReasonDraft,
  setLostReasonDraft,
  saving,
}: Pick<
  LeadsCrmState,
  | "handleSavePipeline"
  | "statusDraft"
  | "setStatusDraft"
  | "priorityDraft"
  | "setPriorityDraft"
  | "proposalValueDraft"
  | "setProposalValueDraft"
  | "expectedCloseDraft"
  | "setExpectedCloseDraft"
  | "followUpDraft"
  | "setFollowUpDraft"
  | "statusNote"
  | "setStatusNote"
  | "lostReasonDraft"
  | "setLostReasonDraft"
  | "saving"
>) {
  return (
    <form
      onSubmit={handleSavePipeline}
      className="space-y-4 rounded-control border border-line bg-surface-muted/40 p-4"
    >
      <h3 className="text-xs font-bold uppercase tracking-wider text-ink-heading">
        Pipeline Stage, Deal Valuation &amp; Follow-Up Schedule
      </h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="lead-status-select"
            className="mb-1 block text-xs font-medium text-ink-muted"
          >
            Lead Status
          </label>
          <select
            id="lead-status-select"
            value={statusDraft}
            onChange={(e) => setStatusDraft(e.target.value as LeadStatus)}
            className="w-full rounded-control border border-line bg-surface-input px-3 py-2 text-sm text-ink-heading focus:border-primary focus:outline-none"
          >
            {PIPELINE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="lead-priority-select"
            className="mb-1 block text-xs font-medium text-ink-muted"
          >
            Priority
          </label>
          <select
            id="lead-priority-select"
            value={priorityDraft}
            onChange={(e) =>
              setPriorityDraft(e.target.value as LeadPriority)
            }
            className="w-full rounded-control border border-line bg-surface-input px-3 py-2 text-sm text-ink-heading focus:border-primary focus:outline-none"
          >
            {LEAD_PRIORITIES.map((pr) => (
              <option key={pr} value={pr}>
                {pr}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="lead-proposal-value"
            className="mb-1 block text-xs font-medium text-ink-muted"
          >
            Proposal Value (USD)
          </label>
          <input
            id="lead-proposal-value"
            type="number"
            min="0"
            step="100"
            value={proposalValueDraft}
            onChange={(e) => setProposalValueDraft(e.target.value)}
            placeholder="e.g. 4500"
            className="w-full rounded-control border border-line bg-surface-input px-3 py-2 text-sm text-ink-heading placeholder:text-ink-muted focus:border-primary focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="lead-expected-close"
            className="mb-1 block text-xs font-medium text-ink-muted"
          >
            Expected Closing Date
          </label>
          <input
            id="lead-expected-close"
            type="date"
            value={expectedCloseDraft}
            onChange={(e) => setExpectedCloseDraft(e.target.value)}
            className="w-full rounded-control border border-line bg-surface-input px-3 py-2 text-sm text-ink-heading focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label
              htmlFor="lead-followup-date"
              className="block text-xs font-medium text-ink-muted"
            >
              Follow-Up Reminder Date
            </label>
            <div className="flex items-center gap-1 text-[11px]">
              <button
                type="button"
                onClick={() => setFollowUpDraft(addDaysIso(1))}
                className="rounded border border-line bg-surface px-1.5 py-0.5 text-ink-muted hover:text-primary"
              >
                +1d
              </button>
              <button
                type="button"
                onClick={() => setFollowUpDraft(addDaysIso(3))}
                className="rounded border border-line bg-surface px-1.5 py-0.5 text-ink-muted hover:text-primary"
              >
                +3d
              </button>
              <button
                type="button"
                onClick={() => setFollowUpDraft(addDaysIso(7))}
                className="rounded border border-line bg-surface px-1.5 py-0.5 text-ink-muted hover:text-primary"
              >
                +7d
              </button>
            </div>
          </div>
          <div className="flex gap-2">
            <input
              id="lead-followup-date"
              type="date"
              value={followUpDraft}
              onChange={(e) => setFollowUpDraft(e.target.value)}
              className="w-full rounded-control border border-line bg-surface-input px-3 py-2 text-sm text-ink-heading focus:border-primary focus:outline-none"
            />
            {followUpDraft && (
              <button
                type="button"
                onClick={() => setFollowUpDraft("")}
                className="rounded-control border border-line bg-surface px-2.5 text-xs text-ink-muted hover:text-ink-heading"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="lead-status-note"
            className="mb-1 block text-xs font-medium text-ink-muted"
          >
            Optional Stage Transition Note
          </label>
          <input
            id="lead-status-note"
            type="text"
            value={statusNote}
            onChange={(e) => setStatusNote(e.target.value)}
            placeholder="e.g., Discovery call booked for Thursday"
            className="w-full rounded-control border border-line bg-surface-input px-3 py-2 text-sm text-ink-heading placeholder:text-ink-muted focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      {(statusDraft === "Lost" || lostReasonDraft) && (
        <div>
          <label
            htmlFor="lead-lost-reason"
            className="mb-1 block text-xs font-medium text-ink-muted"
          >
            Lost / Disqualification Reason
          </label>
          <input
            id="lead-lost-reason"
            type="text"
            value={lostReasonDraft}
            onChange={(e) => setLostReasonDraft(e.target.value)}
            placeholder="e.g., Budget deferred to Q3, internal engineering build, out of scope"
            className="w-full rounded-control border border-line bg-surface-input px-3 py-2 text-sm text-ink-heading placeholder:text-ink-muted focus:border-primary focus:outline-none"
          />
        </div>
      )}

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center justify-center rounded-control bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
      >
        {saving ? "Saving..." : "Update Pipeline & Follow-Up"}
      </button>
    </form>
  );
}
