import React from "react";
import {
  Clock,
  MessageSquarePlus,
} from "lucide-react";
import type { LeadsCrmState } from "@/features/admin/leads/useLeadsCrm";
import type { LeadRecord } from "@/types/content";

/** Unified chronological activity timeline with quick internal note entry. */
export function LeadActivityTimeline({
  unifiedTimeline,
  selectedLead,
  canManageLeads,
  handleAddNote,
  noteInput,
  setNoteInput,
  saving,
}: Omit<Pick<
  LeadsCrmState,
  | "unifiedTimeline"
  | "selectedLead"
  | "handleAddNote"
  | "noteInput"
  | "setNoteInput"
  | "saving"
>, "selectedLead"> & {
  selectedLead: LeadRecord;
  canManageLeads: boolean;
}) {
  return (
    <div className="space-y-3 border-t border-line pt-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-ink-heading">
          Unified Lead Activity Timeline ({unifiedTimeline.length})
        </h3>
        <span className="font-mono text-[11px] text-ink-muted">
          {selectedLead.notes.length} note(s) · {selectedLead.statusHistory.length} stage event(s)
        </span>
      </div>

      {canManageLeads && (
        <form onSubmit={handleAddNote} className="flex gap-2">
          <input
            type="text"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder="Add internal discovery, budget, or scoping note..."
            aria-label="Add internal note"
            className="flex-1 rounded-control border border-line bg-surface-input px-3 py-2 text-sm text-ink-heading placeholder:text-ink-muted focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            disabled={saving || !noteInput.trim()}
            className="inline-flex items-center gap-1.5 rounded-control border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink-heading hover:bg-surface-muted disabled:opacity-50"
          >
            <MessageSquarePlus className="h-3.5 w-3.5 text-primary" />
            <span>Add Note</span>
          </button>
        </form>
      )}

      {unifiedTimeline.length === 0 ? (
        <p className="text-xs text-ink-muted">No activity recorded yet.</p>
      ) : (
        <ol className="space-y-2">
          {unifiedTimeline.map((item) => (
            <li
              key={item.id}
              className={`rounded-control border p-3 text-xs ${
                item.kind === "note"
                  ? "border-line bg-surface"
                  : "border-line/70 bg-surface-muted/35"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-ink-heading">
                  <Clock className="h-3 w-3 text-primary" />
                  <span>{item.title}</span>
                </span>
                <span className="font-mono text-ink-muted">
                  {item.actor} · {item.timestamp.replace("T", " ").slice(0, 16)} UTC
                </span>
              </div>
              {item.body && (
                <p className="mt-1.5 whitespace-pre-line text-ink-body">
                  {item.body}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
