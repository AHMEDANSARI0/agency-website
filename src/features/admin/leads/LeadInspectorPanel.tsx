import React from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  DollarSign,
  ExternalLink,
  Mail,
} from "lucide-react";
import { PRIORITY_BADGE_CLASSES } from "@/features/admin/leads/lead-pipeline";
import { LeadActivityTimeline } from "@/features/admin/leads/LeadActivityTimeline";
import { LeadPipelineForm } from "@/features/admin/leads/LeadPipelineForm";
import type { LeadsCrmState } from "@/features/admin/leads/useLeadsCrm";

/** Selected lead inspector: contact actions, metadata, pipeline form and timeline. */
export function LeadInspectorPanel({
  selectedLead,
  copiedEmail,
  handleCopyEmail,
  canManageLeads,
  handleToggleDuplicate,
  saving,
  feedback,
  unifiedTimeline,
  handleAddNote,
  noteInput,
  setNoteInput,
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
}: Pick<
  LeadsCrmState,
  | "selectedLead"
  | "copiedEmail"
  | "handleCopyEmail"
  | "handleToggleDuplicate"
  | "saving"
  | "feedback"
  | "unifiedTimeline"
  | "handleAddNote"
  | "noteInput"
  | "setNoteInput"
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
> & { canManageLeads: boolean }) {
  if (!selectedLead) return null;
  return (
    <div className="space-y-6 rounded-card border border-[var(--mt-border-card)] bg-surface-card p-6 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold text-ink-heading">
              {selectedLead.name}
            </h2>
            <span className="rounded-full bg-accent-subtle px-2.5 py-0.5 text-xs font-semibold text-primary">
              {selectedLead.status}
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                PRIORITY_BADGE_CLASSES[selectedLead.priority || "Medium"]
              }`}
            >
              {selectedLead.priority || "Medium"} Priority
            </span>
            {typeof selectedLead.proposalValue === "number" && (
              <span className="inline-flex items-center gap-0.5 rounded-full border border-status-success/40 bg-status-success/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-status-success">
                <DollarSign className="h-3 w-3" />
                {selectedLead.proposalValue.toLocaleString()}
              </span>
            )}
            {selectedLead.isDuplicateFlag && (
              <span className="inline-flex items-center gap-1 rounded bg-status-warning/15 px-2 py-0.5 text-xs font-semibold text-status-warning">
                <AlertTriangle className="h-3.5 w-3.5" />
                Duplicate Email Flagged
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {selectedLead.company} · Source:{" "}
            <span className="font-mono text-xs text-ink-heading">
              {selectedLead.source || "website_contact_form"}
            </span>{" "}
            · Submitted {selectedLead.createdAt.replace("T", " ").slice(0, 16)} UTC
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopyEmail(selectedLead.email)}
            className="inline-flex items-center gap-1.5 rounded-control border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-heading hover:bg-surface-muted"
          >
            {copiedEmail ? (
              <Check className="h-3.5 w-3.5 text-status-success" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-primary" />
            )}
            <span>{copiedEmail ? "Copied" : "Copy Email"}</span>
          </button>

          <a
            href={`mailto:${selectedLead.email}?subject=${encodeURIComponent(
              `Re: ${selectedLead.company} — Montolab Automation Enquiry`
            )}&body=${encodeURIComponent(
              `Hi ${selectedLead.name.split(" ")[0]},\n\nThank you for reaching out regarding ${selectedLead.interestedService} at ${selectedLead.company}.\n\nWe reviewed your workflow notes and would love to walk through a concrete automation blueprint on a 25-minute discovery call.\n\nBest regards,\nMontolab Engineering`
            )}`}
            className="inline-flex items-center gap-1.5 rounded-control bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            <Mail className="h-3.5 w-3.5" />
            <span>Reply via Email</span>
          </a>

          {canManageLeads && (
            <button
              type="button"
              onClick={handleToggleDuplicate}
              disabled={saving}
              className="rounded-control border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-body hover:bg-surface-muted"
            >
              {selectedLead.isDuplicateFlag
                ? "Clear Duplicate Flag"
                : "Flag Repeat Contact"}
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-control border p-3 text-xs font-medium ${
            feedback.type === "success"
              ? "border-status-success/40 bg-status-success/10 text-ink-heading"
              : "border-status-error/40 bg-status-error/10 text-ink-heading"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Metadata Grid */}
      <div className="grid gap-3 rounded-control border border-line bg-surface-muted/40 p-4 text-xs sm:grid-cols-2">
        <div>
          <span className="font-semibold text-ink-muted">Email:</span>{" "}
          <span className="text-ink-heading">{selectedLead.email}</span>
        </div>
        <div>
          <span className="font-semibold text-ink-muted">Industry:</span>{" "}
          <span className="text-ink-heading">{selectedLead.industry}</span>
        </div>
        <div>
          <span className="font-semibold text-ink-muted">Interested Service:</span>{" "}
          <span className="text-ink-heading">{selectedLead.interestedService}</span>
        </div>
        <div>
          <span className="font-semibold text-ink-muted">Website:</span>{" "}
          {selectedLead.website && /^https?:\/\//i.test(selectedLead.website) ? (
            <a
              href={selectedLead.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-link hover:text-link-hover"
            >
              <span className="truncate">{selectedLead.website}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          ) : (
            <span className="text-ink-muted">
              {selectedLead.website || "Not provided"}
            </span>
          )}
        </div>
        <div>
          <span className="font-semibold text-ink-muted">Budget Range:</span>{" "}
          <span className="text-ink-heading">
            {selectedLead.budgetRange || "Not specified"}
          </span>
        </div>
        <div>
          <span className="font-semibold text-ink-muted">Timeline:</span>{" "}
          <span className="text-ink-heading">
            {selectedLead.timeline || "Not specified"}
          </span>
        </div>
        {selectedLead.expectedClosingDate && (
          <div>
            <span className="font-semibold text-ink-muted">Expected Close:</span>{" "}
            <span className="font-mono text-ink-heading">
              {selectedLead.expectedClosingDate}
            </span>
          </div>
        )}
        {selectedLead.lostReason && (
          <div className="sm:col-span-2">
            <span className="font-semibold text-status-error">Lost Reason:</span>{" "}
            <span className="text-ink-heading">{selectedLead.lostReason}</span>
          </div>
        )}
        <div className="sm:col-span-2">
          <span className="font-semibold text-ink-muted">Email Alert Delivery:</span>{" "}
          <span className="text-ink-heading">
            {selectedLead.emailNotificationStatus === "sent"
              ? "Sent via Resend"
              : selectedLead.emailNotificationStatus === "failed"
                ? "Email failed (safely preserved in CRM)"
                : "Stored directly in CRM (no external email service configured)"}
          </span>
        </div>
      </div>

      {/* Problem Statement */}
      <div className="space-y-3">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            Business Problem &amp; Workflow Bottleneck
          </h3>
          <p className="mt-1.5 whitespace-pre-line rounded-control border border-line bg-surface p-3.5 text-sm text-ink-body">
            {selectedLead.businessProblem}
          </p>
        </div>

        {selectedLead.additionalDetails && (
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              Additional Context / Current Stack
            </h3>
            <p className="mt-1.5 whitespace-pre-line rounded-control border border-line bg-surface p-3.5 text-sm text-ink-body">
              {selectedLead.additionalDetails}
            </p>
          </div>
        )}
      </div>

      {canManageLeads && (
        <LeadPipelineForm
          handleSavePipeline={handleSavePipeline}
          statusDraft={statusDraft}
          setStatusDraft={setStatusDraft}
          priorityDraft={priorityDraft}
          setPriorityDraft={setPriorityDraft}
          proposalValueDraft={proposalValueDraft}
          setProposalValueDraft={setProposalValueDraft}
          expectedCloseDraft={expectedCloseDraft}
          setExpectedCloseDraft={setExpectedCloseDraft}
          followUpDraft={followUpDraft}
          setFollowUpDraft={setFollowUpDraft}
          statusNote={statusNote}
          setStatusNote={setStatusNote}
          lostReasonDraft={lostReasonDraft}
          setLostReasonDraft={setLostReasonDraft}
          saving={saving}
        />
      )}

      <LeadActivityTimeline
        unifiedTimeline={unifiedTimeline}
        selectedLead={selectedLead}
        canManageLeads={canManageLeads}
        handleAddNote={handleAddNote}
        noteInput={noteInput}
        setNoteInput={setNoteInput}
        saving={saving}
      />
    </div>
  );
}
