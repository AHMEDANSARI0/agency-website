"use client";

import React from "react";
import type { LeadRecord } from "@/types/content";
import { LeadKanbanBoard, LeadSplitList } from "@/features/admin/leads/LeadBoards";
import { LeadInspectorPanel } from "@/features/admin/leads/LeadInspectorPanel";
import { LeadKpiStrip, LeadStatusTabs } from "@/features/admin/leads/LeadsOverview";
import { LeadsToolbar } from "@/features/admin/leads/LeadsToolbar";
import { useLeadsCrm } from "@/features/admin/leads/useLeadsCrm";

interface LeadsCrmClientProps {
  initialLeads: LeadRecord[];
  canManageLeads: boolean;
}

/**
 * Admin Lead & Enquiry CRM. State lives in useLeadsCrm; this file only composes
 * the KPI strip, toolbar, status tabs, Split/Kanban views and the inspector.
 */
export function LeadsCrmClient({
  initialLeads,
  canManageLeads,
}: LeadsCrmClientProps) {
  const crm = useLeadsCrm(initialLeads);

  const inspectorPanel = (
    <LeadInspectorPanel
      selectedLead={crm.selectedLead}
      copiedEmail={crm.copiedEmail}
      handleCopyEmail={crm.handleCopyEmail}
      canManageLeads={canManageLeads}
      handleToggleDuplicate={crm.handleToggleDuplicate}
      saving={crm.saving}
      feedback={crm.feedback}
      unifiedTimeline={crm.unifiedTimeline}
      handleAddNote={crm.handleAddNote}
      noteInput={crm.noteInput}
      setNoteInput={crm.setNoteInput}
      handleSavePipeline={crm.handleSavePipeline}
      statusDraft={crm.statusDraft}
      setStatusDraft={crm.setStatusDraft}
      priorityDraft={crm.priorityDraft}
      setPriorityDraft={crm.setPriorityDraft}
      proposalValueDraft={crm.proposalValueDraft}
      setProposalValueDraft={crm.setProposalValueDraft}
      expectedCloseDraft={crm.expectedCloseDraft}
      setExpectedCloseDraft={crm.setExpectedCloseDraft}
      followUpDraft={crm.followUpDraft}
      setFollowUpDraft={crm.setFollowUpDraft}
      statusNote={crm.statusNote}
      setStatusNote={crm.setStatusNote}
      lostReasonDraft={crm.lostReasonDraft}
      setLostReasonDraft={crm.setLostReasonDraft}
    />
  );

  return (
    <div className="space-y-6">
      {/* Executive Pipeline KPI Strip */}
      <LeadKpiStrip
        leads={crm.leads}
        countsByStatus={crm.countsByStatus}
        overdueCount={crm.overdueCount}
        activePipelineValue={crm.activePipelineValue}
      />

      {/* Toolbar + View Mode Switcher + Attribution Filters */}
      <LeadsToolbar
        searchQuery={crm.searchQuery}
        setSearchQuery={crm.setSearchQuery}
        viewMode={crm.viewMode}
        setViewMode={crm.setViewMode}
        canManageLeads={canManageLeads}
        setImportOpen={crm.setImportOpen}
        setImportFeedback={crm.setImportFeedback}
        exportUrl={crm.exportUrl}
        filteredLeads={crm.filteredLeads}
        sourceFilter={crm.sourceFilter}
        setSourceFilter={crm.setSourceFilter}
        availableSources={crm.availableSources}
        priorityFilter={crm.priorityFilter}
        setPriorityFilter={crm.setPriorityFilter}
        duplicatesOnly={crm.duplicatesOnly}
        setDuplicatesOnly={crm.setDuplicatesOnly}
        followUpOnly={crm.followUpOnly}
        setFollowUpOnly={crm.setFollowUpOnly}
        importOpen={crm.importOpen}
        importCsvText={crm.importCsvText}
        setImportCsvText={crm.setImportCsvText}
        importing={crm.importing}
        importFeedback={crm.importFeedback}
        handleCsvFileSelected={crm.handleCsvFileSelected}
        handleRunCsvImport={crm.handleRunCsvImport}
      />

      {/* Status Pipeline Filter Tabs */}
      <LeadStatusTabs
        statusFilter={crm.statusFilter}
        setStatusFilter={crm.setStatusFilter}
        countsByStatus={crm.countsByStatus}
      />

      {/* Empty State */}
      {crm.filteredLeads.length === 0 ? (
        <div className="rounded-card border border-line bg-surface-card p-12 text-center shadow-card">
          <p className="text-base font-semibold text-ink-heading">
            No matching enquiries found
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            Adjust your filters, import a CSV batch, or submit a test enquiry via the public /contact form.
          </p>
        </div>
      ) : crm.viewMode === "kanban" ? (
        /* 6-Column Kanban Pipeline Board + Selected Lead Inspector */
        <div className="space-y-6">
          <LeadKanbanBoard
            filteredLeads={crm.filteredLeads}
            selectedLead={crm.selectedLead}
            canManageLeads={canManageLeads}
            saving={crm.saving}
            handleSelectLead={crm.handleSelectLead}
            handleQuickAdvance={crm.handleQuickAdvance}
          />

          {inspectorPanel}
        </div>
      ) : (
        /* Classic Master-Detail Split View */
        <div className="grid gap-6 lg:grid-cols-12">
          <LeadSplitList
            filteredLeads={crm.filteredLeads}
            selectedLead={crm.selectedLead}
            todayIso={crm.todayIso}
            handleSelectLead={crm.handleSelectLead}
          />

          <div className="lg:col-span-7">{inspectorPanel}</div>
        </div>
      )}
    </div>
  );
}
