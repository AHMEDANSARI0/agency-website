import React from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  GripVertical,
  Trash2,
} from "lucide-react";
import type { PageSectionBlock } from "@/types/content";
import type { SidebarTab } from "@/features/admin/page-builder/studio-routes";

interface SectionRowHeaderProps {
  section: PageSectionBlock;
  idx: number;
  sectionCount: number;
  selectedSlug: string;
  isExpanded: boolean;
  displayLabel: string;
  setSelectedSectionId: (id: string | null) => void;
  postSyncToCanvas: (scrollToSectionId?: string | null) => void;
  setSidebarTab: (tab: SidebarTab) => void;
  reorderSections: (fromIndex: number, toIndex: number) => void;
  toggleVisibility: (index: number) => void;
  removeSection: (index: number) => void;
}

/** Section row: drag grip, expand toggle, label and row actions. */
export function SectionRowHeader({
  section,
  idx,
  sectionCount,
  selectedSlug,
  isExpanded,
  displayLabel,
  setSelectedSectionId,
  postSyncToCanvas,
  setSidebarTab,
  reorderSections,
  toggleVisibility,
  removeSection,
}: SectionRowHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2 px-2.5 py-2.5">
      <div className="flex min-w-0 items-center gap-2">
        {selectedSlug === "home" && (
          <span
            title="Drag to reorder section"
            className="cursor-grab text-ink-muted hover:text-ink-heading active:cursor-grabbing"
          >
            <GripVertical className="h-4 w-4" />
          </span>
        )}

        <button
          type="button"
          onClick={() => {
            const nextId = isExpanded ? null : section.id;
            setSelectedSectionId(nextId);
            if (nextId) postSyncToCanvas(nextId);
          }}
          className="flex min-w-0 items-center gap-1.5 text-left"
        >
          {isExpanded ? (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-primary" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
          )}
          <span className="font-mono text-[10px] font-semibold text-primary">
            {String(idx + 1).padStart(2, "0")}
          </span>
          <span className="truncate text-xs font-semibold text-ink-heading">
            {displayLabel}
          </span>
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {section.type === "hero" &&
          selectedSlug === "home" && (
            <button
              type="button"
              onClick={() =>
                setSidebarTab("globe_studio")
              }
              className="rounded-md bg-primary/15 px-2 py-1 font-mono text-[10px] font-semibold text-primary hover:bg-primary/25"
            >
              Hero settings
            </button>
          )}
        {selectedSlug === "home" && (
          <>
            <button
              type="button"
              aria-label="Move section up"
              disabled={idx === 0}
              onClick={() =>
                reorderSections(idx, idx - 1)
              }
              className="rounded p-1 text-ink-muted hover:bg-surface-card hover:text-ink-heading disabled:opacity-30"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Move section down"
              disabled={idx === sectionCount - 1}
              onClick={() =>
                reorderSections(idx, idx + 1)
              }
              className="rounded p-1 text-ink-muted hover:bg-surface-card hover:text-ink-heading disabled:opacity-30"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          </>
        )}
        <button
          type="button"
          aria-label="Toggle section visibility"
          onClick={() => toggleVisibility(idx)}
          className="rounded p-1 text-ink-muted hover:bg-surface-card hover:text-ink-heading"
        >
          {section.isVisible ? (
            <Eye className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <EyeOff className="h-3.5 w-3.5 text-amber-400" />
          )}
        </button>
        <button
          type="button"
          aria-label="Remove section"
          disabled={sectionCount <= 1}
          onClick={() => removeSection(idx)}
          className="rounded p-1 text-ink-muted hover:text-red-400 disabled:opacity-30"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
