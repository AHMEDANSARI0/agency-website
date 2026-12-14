import type { EditorSelection } from "@/features/admin/theme-editor/layer-tree";

/**
 * Phase 37 — pages edited in the page builder edit their sections only there:
 * the theme editor keeps theme, header and footer, and never opens the old
 * section editor for them (that code stays as a hidden fallback).
 */
export function guardBuilderSelection(selection: EditorSelection, sectionsInBuilder: boolean): EditorSelection {
  return sectionsInBuilder && selection.kind === "section" ? { kind: "none" } : selection;
}
