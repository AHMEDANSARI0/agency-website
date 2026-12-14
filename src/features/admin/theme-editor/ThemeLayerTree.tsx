"use client";

import React, { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  LayoutTemplate,
  PanelBottom,
  PanelTop,
  Plus,
  Trash2,
} from "lucide-react";
import type { PageSectionType } from "@/types/content";
import {
  catalogLabel,
  type EditorSelection,
  type LayerSectionNode,
} from "@/features/admin/theme-editor/layer-tree";

interface ThemeLayerTreeProps {
  pageLabel: string;
  nodes: LayerSectionNode[];
  selection: EditorSelection;
  canReorder: boolean;
  canEditGlobals: boolean;
  addableTypes: PageSectionType[];
  onSelect: (selection: EditorSelection) => void;
  onMove: (from: number, to: number) => void;
  onToggleVisibility: (index: number) => void;
  onRemove: (index: number) => void;
  onRemoveChild?: (childId: string) => void;
  onAdd: (type: PageSectionType) => void;
  /** Replaces the "Add section" list (used by the new home's block designs). */
  addOptions?: { id: string; label: string }[];
  onAddOption?: (id: string) => void;
  /** Extra panel above the page label (home design switcher). */
  headerSlot?: React.ReactNode;
  /** Phase 37: this page's sections are edited in the page builder (the list is replaced by a link). */
  builderHref?: string;
}

const rowBase =
  "group flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-[13px] transition-colors";

function rowTone(selected: boolean) {
  return selected
    ? "bg-[#EBEBEB] font-semibold text-[#303030]"
    : "text-[#303030] hover:bg-[#F1F1F1]";
}

function GroupLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-2 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-[#616161]">
      {children}
    </p>
  );
}

/**
 * Left panel of the theme editor: header, template sections (drag & drop,
 * nested blocks, hide/remove) and footer — in the exact order visitors see.
 */
export function ThemeLayerTree({
  pageLabel,
  nodes,
  selection,
  canReorder,
  canEditGlobals,
  addableTypes,
  onSelect,
  onMove,
  onToggleVisibility,
  onRemove,
  onRemoveChild,
  onAdd,
  addOptions,
  onAddOption,
  headerSlot,
  builderHref,
}: ThemeLayerTreeProps) {
  const addList = addOptions ?? addableTypes.map((type) => ({ id: type, label: catalogLabel(type) }));
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dropAt, setDropAt] = useState<number | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const selectedSectionId = selection.kind === "section" ? selection.id : null;

  const finishDrag = () => {
    setDragFrom(null);
    setDropAt(null);
  };

  return (
    <nav aria-label="Page sections" className="flex h-full min-h-0 flex-col">
      {headerSlot}
      <div className="border-b border-[#E3E3E3] px-3 py-3">
        <p className="text-[13px] font-semibold text-[#303030]">{pageLabel}</p>
        <button
          type="button"
          onClick={() => onSelect({ kind: "page" })}
          className={`mt-1 inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[12px] ${
            selection.kind === "page"
              ? "bg-[#EBEBEB] text-[#303030]"
              : "text-[#616161] hover:bg-[#F1F1F1]"
          }`}
        >
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          Page settings &amp; SEO
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4" data-lenis-prevent="">
        <GroupLabel>Header</GroupLabel>
        <button
          type="button"
          disabled={!canEditGlobals}
          onClick={() => onSelect({ kind: "header" })}
          className={`${rowBase} ${rowTone(selection.kind === "header")} disabled:cursor-not-allowed disabled:opacity-50`}
        >
          <PanelTop className="h-4 w-4 shrink-0 text-[#616161]" aria-hidden="true" />
          <span className="truncate">Header &amp; menu</span>
        </button>

        <GroupLabel>Template</GroupLabel>
        {builderHref ? (
          // Phase 37: page sections are edited only in the page builder; the
          // theme editor keeps colours, fonts, buttons, header and footer.
          <a
            href={builderHref}
            data-testid="open-page-builder"
            className="mx-1 flex flex-col gap-1 rounded-lg border border-[#CFE0FF] bg-[#F2F7FF] px-3 py-3 text-[12.5px] text-[#1F4FB8] hover:bg-[#E6F0FF]"
          >
            <span className="flex items-center gap-2 font-semibold">
              <LayoutTemplate className="h-4 w-4 shrink-0" aria-hidden="true" />
              Edit sections in the page builder →
            </span>
            <span className="text-[11.5px] text-[#4A5A80]">
              Drag &amp; drop, add blocks and change every text of this page with a live preview.
            </span>
          </a>
        ) : (
          <>
          <ol
            className="space-y-0.5"
            aria-label="Template sections in page order"
            data-testid="theme-layer-sections"
          >
            {nodes.map((node) => {
              const isSelected = selectedSectionId === node.id;
              const isOpen = expanded[node.id] ?? isSelected;
              const showDropLine =
                dropAt === node.index && dragFrom !== null && dragFrom !== node.index;
              return (
                <li
                  key={node.id}
                  draggable={canReorder}
                  onDragStart={(e) => {
                    setDragFrom(node.index);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", String(node.index));
                  }}
                  onDragOver={(e) => {
                    if (!canReorder) return;
                    e.preventDefault();
                    if (dropAt !== node.index) setDropAt(node.index);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const from =
                      dragFrom ?? Number.parseInt(e.dataTransfer.getData("text/plain"), 10);
                    if (!Number.isNaN(from)) onMove(from, node.index);
                    finishDrag();
                  }}
                  onDragEnd={finishDrag}
                  className={`relative rounded-lg ${dragFrom === node.index ? "opacity-40" : ""}`}
                >
                  {showDropLine && (
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-1 h-0.5 rounded bg-[#005BD3] ${
                        (dragFrom ?? 0) > node.index ? "-top-0.5" : "-bottom-0.5"
                      }`}
                    />
                  )}
                  <div className={`${rowBase} ${rowTone(isSelected)} ${node.isVisible ? "" : "text-[#8A8A8A]"}`}>
                    <button
                      type="button"
                      aria-label={isOpen ? `Collapse ${node.label}` : `Expand ${node.label}`}
                      aria-expanded={isOpen}
                      onClick={() =>
                        setExpanded((prev) => ({ ...prev, [node.id]: !isOpen }))
                      }
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[#616161] hover:bg-[#E3E3E3]"
                    >
                      {node.children.length > 0 ? (
                        isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" />
                        )
                      ) : null}
                    </button>
                    <LayoutTemplate className="h-4 w-4 shrink-0 text-[#616161]" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => onSelect({ kind: "section", id: node.id })}
                      aria-current={isSelected ? "true" : undefined}
                      title={catalogLabel(node.type)}
                      className="min-w-0 flex-1 truncate text-left"
                    >
                      {node.label}
                    </button>
                    <span className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                      <button
                        type="button"
                        aria-label={node.isVisible ? `Hide ${node.label}` : `Show ${node.label}`}
                        title={node.isVisible ? "Hide section" : "Show section"}
                        onClick={() => onToggleVisibility(node.index)}
                        className="flex h-6 w-6 items-center justify-center rounded text-[#616161] hover:bg-[#E3E3E3]"
                      >
                        {node.isVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${node.label}`}
                        title="Remove section"
                        disabled={nodes.length <= 1 && node.type !== "hero" && node.type !== "cta_banner"}
                        onClick={() => onRemove(node.index)}
                        className="flex h-6 w-6 items-center justify-center rounded text-[#616161] hover:bg-[#E3E3E3] disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      {canReorder && (
                        <span
                          aria-hidden="true"
                          title="Drag to reorder"
                          className="flex h-6 w-5 cursor-grab items-center justify-center text-[#8A8A8A]"
                        >
                          <GripVertical className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </span>
                    {!node.isVisible && (
                      <EyeOff className="h-3.5 w-3.5 shrink-0 text-[#8A8A8A] group-hover:hidden" aria-label="Hidden" />
                    )}
                  </div>

                  {isOpen && node.children.length > 0 && (
                    <ul className="mb-1 ml-7 border-l border-[#E3E3E3] pl-2">
                      {node.children.map((child) => (
                        <li key={child.id} className="group/child flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onSelect({ kind: "section", id: node.id })}
                            className="block min-w-0 flex-1 truncate rounded-md px-2 py-1 text-left text-[12px] text-[#616161] hover:bg-[#F1F1F1] hover:text-[#303030]"
                          >
                            {child.label}
                          </button>
                          {child.removable && onRemoveChild && (
                            <button
                              type="button"
                              aria-label={`Remove block ${child.label}`}
                              title="Remove block"
                              onClick={() => onRemoveChild(child.id)}
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#616161] opacity-0 transition-opacity hover:bg-[#E3E3E3] focus:opacity-100 group-hover/child:opacity-100"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>

          {addList.length > 0 && (
            <div className="mt-1">
              <button
                type="button"
                aria-expanded={showAdd}
                onClick={() => setShowAdd((v) => !v)}
                className={`${rowBase} font-medium text-[#005BD3] hover:bg-[#F1F1F1]`}
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                Add section
              </button>
              {showAdd && (
                <ul
                  aria-label="Sections you can add"
                  className="mx-1 mt-1 max-h-72 overflow-y-auto rounded-xl border border-[#E3E3E3] bg-white p-1 shadow-[0_4px_16px_rgba(0,0,0,0.08)]"
                >
                  {addList.map((option) => (
                    <li key={option.id}>
                      <button
                        type="button"
                        onClick={() => {
                          if (addOptions && onAddOption) onAddOption(option.id);
                          else onAdd(option.id as PageSectionType);
                          setShowAdd(false);
                        }}
                        className="block w-full rounded-lg px-2.5 py-1.5 text-left text-[12px] text-[#303030] hover:bg-[#F1F1F1]"
                      >
                        {option.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          </>
        )}

        <GroupLabel>Footer</GroupLabel>
        <button
          type="button"
          disabled={!canEditGlobals}
          onClick={() => onSelect({ kind: "footer" })}
          className={`${rowBase} ${rowTone(selection.kind === "footer")} disabled:cursor-not-allowed disabled:opacity-50`}
        >
          <PanelBottom className="h-4 w-4 shrink-0 text-[#616161]" aria-hidden="true" />
          <span className="truncate">Footer</span>
        </button>
      </div>
    </nav>
  );
}
