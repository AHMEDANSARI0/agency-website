import React from "react";
import {
  Columns3,
  Download,
  List,
  Search,
  Upload,
  X,
} from "lucide-react";
import { LEAD_PRIORITIES } from "@/features/admin/leads/lead-pipeline";
import type { LeadsCrmState } from "@/features/admin/leads/useLeadsCrm";
import type { LeadPriority } from "@/types/content";

/** Search, Split/Kanban switcher, CSV import/export and attribution filters. */
export function LeadsToolbar({
  searchQuery,
  setSearchQuery,
  viewMode,
  setViewMode,
  canManageLeads,
  setImportOpen,
  setImportFeedback,
  exportUrl,
  filteredLeads,
  sourceFilter,
  setSourceFilter,
  availableSources,
  priorityFilter,
  setPriorityFilter,
  duplicatesOnly,
  setDuplicatesOnly,
  followUpOnly,
  setFollowUpOnly,
  importOpen,
  importCsvText,
  setImportCsvText,
  importing,
  importFeedback,
  handleCsvFileSelected,
  handleRunCsvImport,
}: Pick<
  LeadsCrmState,
  | "searchQuery"
  | "setSearchQuery"
  | "viewMode"
  | "setViewMode"
  | "setImportOpen"
  | "setImportFeedback"
  | "exportUrl"
  | "filteredLeads"
  | "sourceFilter"
  | "setSourceFilter"
  | "availableSources"
  | "priorityFilter"
  | "setPriorityFilter"
  | "duplicatesOnly"
  | "setDuplicatesOnly"
  | "followUpOnly"
  | "setFollowUpOnly"
  | "importOpen"
  | "importCsvText"
  | "setImportCsvText"
  | "importing"
  | "importFeedback"
  | "handleCsvFileSelected"
  | "handleRunCsvImport"
> & { canManageLeads: boolean }) {
  return (
    <div className="space-y-3 rounded-card border border-[var(--mt-border-card)] bg-surface-card p-4 shadow-card">
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, email, company, source, industry, or problem..."
            aria-label="Search leads"
            className="w-full rounded-control border border-line bg-surface-input py-2 pl-9 pr-3.5 text-sm text-ink-heading placeholder:text-ink-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-[var(--mt-ring-focus)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Split vs Kanban Switcher */}
          <div
            role="group"
            aria-label="CRM display mode"
            className="inline-flex rounded-control border border-line bg-surface-muted p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode("split")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === "split"
                  ? "bg-surface text-primary shadow-xs"
                  : "text-ink-muted hover:text-ink-heading"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>Split List</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === "kanban"
                  ? "bg-surface text-primary shadow-xs"
                  : "text-ink-muted hover:text-ink-heading"
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" />
              <span>Kanban Board</span>
            </button>
          </div>

          {canManageLeads && (
            <button
              type="button"
              onClick={() => {
                setImportOpen((v) => !v);
                setImportFeedback(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-control border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink-heading hover:bg-surface-muted"
            >
              <Upload className="h-3.5 w-3.5 text-primary" />
              <span>Import CSV</span>
            </button>
          )}

          <a
            href={exportUrl}
            className="inline-flex items-center gap-1.5 rounded-control bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary-hover"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV ({filteredLeads.length})</span>
          </a>
        </div>
      </div>

      {/* Attribution Source, Priority & Quick Toggles */}
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3 text-xs">
        <label className="flex items-center gap-1.5 text-ink-muted">
          <span className="font-semibold">Source:</span>
          <select
            aria-label="Filter by lead source"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="rounded-control border border-line bg-surface px-2.5 py-1.5 text-xs text-ink-heading"
          >
            <option value="ALL">All Sources ({availableSources.length})</option>
            {availableSources.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-1.5 text-ink-muted">
          <span className="font-semibold">Priority:</span>
          <select
            aria-label="Filter by lead priority"
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as "ALL" | LeadPriority)
            }
            className="rounded-control border border-line bg-surface px-2.5 py-1.5 text-xs text-ink-heading"
          >
            <option value="ALL">All Priorities</option>
            {LEAD_PRIORITIES.map((pr) => (
              <option key={pr} value={pr}>
                {pr}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={() => setDuplicatesOnly((v) => !v)}
          aria-pressed={duplicatesOnly}
          className={`rounded-control border px-3 py-1.5 text-xs font-medium transition-colors ${
            duplicatesOnly
              ? "border-primary bg-accent-subtle text-primary"
              : "border-line bg-surface text-ink-body hover:bg-surface-muted"
          }`}
        >
          Repeat Contacts Only
        </button>

        <button
          type="button"
          onClick={() => setFollowUpOnly((v) => !v)}
          aria-pressed={followUpOnly}
          className={`rounded-control border px-3 py-1.5 text-xs font-medium transition-colors ${
            followUpOnly
              ? "border-primary bg-accent-subtle text-primary"
              : "border-line bg-surface text-ink-body hover:bg-surface-muted"
          }`}
        >
          Scheduled Follow-Ups
        </button>
      </div>

      <LeadCsvImportPanel
        canManageLeads={canManageLeads}
        importOpen={importOpen}
        setImportOpen={setImportOpen}
        importCsvText={importCsvText}
        setImportCsvText={setImportCsvText}
        importing={importing}
        importFeedback={importFeedback}
        handleCsvFileSelected={handleCsvFileSelected}
        handleRunCsvImport={handleRunCsvImport}
      />
    </div>
  );
}

/** CSV import drawer (manage permission only). */
export function LeadCsvImportPanel({
  canManageLeads,
  importOpen,
  setImportOpen,
  importCsvText,
  setImportCsvText,
  importing,
  importFeedback,
  handleCsvFileSelected,
  handleRunCsvImport,
}: Pick<
  LeadsCrmState,
  | "importOpen"
  | "setImportOpen"
  | "importCsvText"
  | "setImportCsvText"
  | "importing"
  | "importFeedback"
  | "handleCsvFileSelected"
  | "handleRunCsvImport"
> & { canManageLeads: boolean }) {
  if (!importOpen || !canManageLeads) return null;
  return (
    <form
      onSubmit={handleRunCsvImport}
      className="space-y-3 rounded-control border border-primary/30 bg-surface-muted/50 p-4"
    >
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-ink-heading">
            Import Leads from CSV
          </h3>
          <p className="text-[11px] text-ink-muted">
            Supports Montolab exported CSVs or spreadsheets with `Name`, `Email`, `Company`, `Industry`, `Status`, `Priority`, `Proposal Value`, and `Source` columns (max 250 rows/batch).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setImportOpen(false)}
          aria-label="Close CSV import panel"
          className="rounded p-1 text-ink-muted hover:text-ink-heading"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={handleCsvFileSelected}
          className="text-xs text-ink-body file:mr-3 file:rounded-control file:border-0 file:bg-accent-subtle file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary"
        />
      </div>

      <textarea
        rows={4}
        value={importCsvText}
        onChange={(e) => setImportCsvText(e.target.value)}
        placeholder={
          'Name,Email,Company,Industry,Interested Service,Priority,Proposal Value,Business Problem\n"Jane Doe",jane@example.com,"Acme Ops","Logistics","AI Workflow Automation",High,6500,"Automate carrier invoice triage"'
        }
        className="w-full rounded-control border border-line bg-surface p-3 font-mono text-xs text-ink-heading"
      />

      {importFeedback && (
        <p
          role="status"
          className={`text-xs font-medium ${
            importFeedback.type === "success"
              ? "text-status-success"
              : "text-status-error"
          }`}
        >
          {importFeedback.text}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setImportOpen(false)}
          className="rounded-control border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-body"
        >
          Close
        </button>
        <button
          type="submit"
          disabled={importing || !importCsvText.trim()}
          className="rounded-control bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
        >
          {importing ? "Importing..." : "Validate & Import Rows"}
        </button>
      </div>
    </form>
  );
}
