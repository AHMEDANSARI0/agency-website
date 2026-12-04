import React, { useMemo, useState } from "react";
import type { LeadPriority, LeadRecord, LeadStatus } from "@/types/content";
import {
  PIPELINE_STATUSES,
  buildLeadTimeline,
  filterLeads,
  isFollowUpOverdue,
  leadSourceOf,
  parseProposalValue,
} from "@/features/admin/leads/lead-pipeline";

/**
 * All Lead CRM client state: filters, selection, inspector drafts (kept here so
 * they survive Split <-> Kanban switches), PATCH/import network actions and the
 * derived pipeline metrics. Presentational components receive slices of it.
 */
export function useLeadsCrm(initialLeads: LeadRecord[]) {
  const [leads, setLeads] = useState<LeadRecord[]>(initialLeads);
  const [viewMode, setViewMode] = useState<"split" | "kanban">("split");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | LeadStatus>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<"ALL" | LeadPriority>(
    "ALL"
  );
  const [sourceFilter, setSourceFilter] = useState<string>("ALL");
  const [duplicatesOnly, setDuplicatesOnly] = useState(false);
  const [followUpOnly, setFollowUpOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialLeads[0]?.id ?? null
  );

  // Inspector edit states
  const [statusDraft, setStatusDraft] = useState<LeadStatus>("New");
  const [priorityDraft, setPriorityDraft] = useState<LeadPriority>("Medium");
  const [proposalValueDraft, setProposalValueDraft] = useState<string>("");
  const [expectedCloseDraft, setExpectedCloseDraft] = useState<string>("");
  const [lostReasonDraft, setLostReasonDraft] = useState<string>("");
  const [statusNote, setStatusNote] = useState("");
  const [followUpDraft, setFollowUpDraft] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // CSV Import Modal states
  const [importOpen, setImportOpen] = useState(false);
  const [importCsvText, setImportCsvText] = useState("");
  const [importing, setImporting] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  const availableSources = useMemo(
    () => Array.from(new Set(leads.map(leadSourceOf))).sort(),
    [leads]
  );

  const filteredLeads = useMemo(
    () =>
      filterLeads(leads, {
        searchQuery,
        statusFilter,
        priorityFilter,
        sourceFilter,
        duplicatesOnly,
        followUpOnly,
      }),
    [
      leads,
      searchQuery,
      statusFilter,
      priorityFilter,
      sourceFilter,
      duplicatesOnly,
      followUpOnly,
    ]
  );

  const selectedLead = useMemo(() => {
    if (!selectedId) return filteredLeads[0] ?? null;
    return leads.find((l) => l.id === selectedId) ?? filteredLeads[0] ?? null;
  }, [leads, selectedId, filteredLeads]);

  function syncDraftsFromLead(lead: LeadRecord) {
    setStatusDraft(lead.status);
    setPriorityDraft(lead.priority || "Medium");
    setProposalValueDraft(
      lead.proposalValue !== null && lead.proposalValue !== undefined
        ? String(lead.proposalValue)
        : ""
    );
    setExpectedCloseDraft(
      lead.expectedClosingDate ? lead.expectedClosingDate.slice(0, 10) : ""
    );
    setLostReasonDraft(lead.lostReason || "");
    setStatusNote("");
    setFollowUpDraft(lead.followUpDate ? lead.followUpDate.slice(0, 10) : "");
  }

  function handleSelectLead(lead: LeadRecord) {
    setSelectedId(lead.id);
    syncDraftsFromLead(lead);
    setFeedback(null);
  }

  React.useEffect(() => {
    if (selectedLead) {
      syncDraftsFromLead(selectedLead);
    }
  }, [selectedLead?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const unifiedTimeline = useMemo(
    () => (selectedLead ? buildLeadTimeline(selectedLead) : []),
    [selectedLead]
  );

  async function patchLead(
    leadId: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/leads/${encodeURIComponent(leadId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        lead?: LeadRecord;
      };
      if (!res.ok || !data.lead) {
        setFeedback({
          type: "error",
          text: data.error || "Unable to update lead record.",
        });
        setSaving(false);
        return false;
      }
      setLeads((prev) =>
        prev.map((item) => (item.id === data.lead!.id ? data.lead! : item))
      );
      setFeedback({ type: "success", text: successMsg });
      setSaving(false);
      return true;
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while saving lead changes.",
      });
      setSaving(false);
      return false;
    }
  }

  async function handleSavePipeline(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedLead) return;

    const { valid, value: parsedProposal } = parseProposalValue(proposalValueDraft);
    if (!valid) {
      setFeedback({
        type: "error",
        text: "Proposal value must be a valid non-negative number.",
      });
      return;
    }

    const ok = await patchLead(
      selectedLead.id,
      {
        status: statusDraft,
        priority: priorityDraft,
        proposalValue: parsedProposal,
        expectedClosingDate: expectedCloseDraft.trim()
          ? expectedCloseDraft.trim()
          : null,
        lostReason: lostReasonDraft.trim() ? lostReasonDraft.trim() : null,
        statusNote: statusNote.trim() || undefined,
        followUpDate: followUpDraft.trim() ? followUpDraft.trim() : null,
      },
      "Pipeline stage, commercial terms, and follow-up schedule saved."
    );
    if (ok) setStatusNote("");
  }

  async function handleQuickAdvance(lead: LeadRecord, nextStatus: LeadStatus) {
    await patchLead(
      lead.id,
      {
        status: nextStatus,
        statusNote: `Quick-advanced from ${lead.status} to ${nextStatus}`,
      },
      `${lead.name} moved to ${nextStatus}.`
    );
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedLead || !noteInput.trim()) return;
    const ok = await patchLead(
      selectedLead.id,
      { noteText: noteInput.trim() },
      "Internal note recorded."
    );
    if (ok) setNoteInput("");
  }

  async function handleToggleDuplicate() {
    if (!selectedLead) return;
    await patchLead(
      selectedLead.id,
      { isDuplicateFlag: !selectedLead.isDuplicateFlag },
      selectedLead.isDuplicateFlag
        ? "Duplicate flag marked resolved."
        : "Lead flagged as repeat contact."
    );
  }

  async function handleCopyEmail(email: string) {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  }

  async function handleCsvFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setImportCsvText(text);
    setImportFeedback(null);
  }

  async function handleRunCsvImport(e: React.FormEvent) {
    e.preventDefault();
    if (!importCsvText.trim()) return;
    setImporting(true);
    setImportFeedback(null);
    try {
      const res = await fetch("/api/admin/leads/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvText: importCsvText }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        importedCount?: number;
        skippedCount?: number;
        leads?: LeadRecord[];
      };
      if (!res.ok || !data.leads) {
        setImportFeedback({
          type: "error",
          text: data.error || "CSV import failed.",
        });
        setImporting(false);
        return;
      }

      setLeads((prev) => [...data.leads!, ...prev]);
      if (data.leads[0]) {
        setSelectedId(data.leads[0].id);
      }
      setImportFeedback({
        type: "success",
        text: `Imported ${data.importedCount} lead(s) (${data.skippedCount || 0} row(s) skipped).`,
      });
      setImportCsvText("");
      setImporting(false);
    } catch {
      setImportFeedback({
        type: "error",
        text: "Network error while uploading CSV batch.",
      });
      setImporting(false);
    }
  }

  const countsByStatus = useMemo(() => {
    const map: Record<string, number> = { ALL: leads.length };
    for (const s of PIPELINE_STATUSES) {
      map[s] = leads.filter((l) => l.status === s).length;
    }
    return map;
  }, [leads]);

  const overdueCount = useMemo(
    () => leads.filter((l) => isFollowUpOverdue(l, todayIso)).length,
    [leads, todayIso]
  );

  const activePipelineValue = useMemo(
    () =>
      leads
        .filter((l) => l.status !== "Lost")
        .reduce(
          (sum, l) =>
            sum + (typeof l.proposalValue === "number" ? l.proposalValue : 0),
          0
        ),
    [leads]
  );

  const exportUrl = `/api/admin/leads/export?status=${encodeURIComponent(
    statusFilter
  )}&source=${encodeURIComponent(sourceFilter)}&priority=${encodeURIComponent(
    priorityFilter
  )}`;

  return {
    leads,
    viewMode,
    setViewMode,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    priorityFilter,
    setPriorityFilter,
    sourceFilter,
    setSourceFilter,
    duplicatesOnly,
    setDuplicatesOnly,
    followUpOnly,
    setFollowUpOnly,
    statusDraft,
    setStatusDraft,
    priorityDraft,
    setPriorityDraft,
    proposalValueDraft,
    setProposalValueDraft,
    expectedCloseDraft,
    setExpectedCloseDraft,
    lostReasonDraft,
    setLostReasonDraft,
    statusNote,
    setStatusNote,
    followUpDraft,
    setFollowUpDraft,
    noteInput,
    setNoteInput,
    copiedEmail,
    saving,
    feedback,
    importOpen,
    setImportOpen,
    importCsvText,
    setImportCsvText,
    importing,
    importFeedback,
    setImportFeedback,
    todayIso,
    availableSources,
    filteredLeads,
    selectedLead,
    unifiedTimeline,
    countsByStatus,
    overdueCount,
    activePipelineValue,
    exportUrl,
    handleSelectLead,
    handleSavePipeline,
    handleQuickAdvance,
    handleAddNote,
    handleToggleDuplicate,
    handleCopyEmail,
    handleCsvFileSelected,
    handleRunCsvImport,
  };
}

export type LeadsCrmState = ReturnType<typeof useLeadsCrm>;
