import React from "react";
import {
  Plus,
} from "lucide-react";
import type { PageSectionType } from "@/types/content";
import type { SECTION_CATALOG } from "@/features/admin/page-builder/section-catalog";

interface AddSectionDrawerProps {
  addSectionType: PageSectionType;
  setAddSectionType: (type: PageSectionType) => void;
  availableCatalog: typeof SECTION_CATALOG;
  setShowAddDrawer: (open: boolean) => void;
  addNewSection: () => void;
}

/** Inline "Insert Live Section Block" picker. */
export function AddSectionDrawer({
  addSectionType,
  setAddSectionType,
  availableCatalog,
  setShowAddDrawer,
  addNewSection,
}: AddSectionDrawerProps) {
  return (
    <div className="space-y-2.5 rounded-xl border border-primary/30 bg-surface-elevated p-3">
      <label className="block font-mono text-[10px] uppercase tracking-wider text-primary">
        Insert Live Section Block
      </label>
      <select
        aria-label="Section type to add"
        value={addSectionType}
        onChange={(e) =>
          setAddSectionType(e.target.value as PageSectionType)
        }
        className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-2 text-xs text-ink-heading"
      >
        {availableCatalog.map((item) => (
          <option key={item.type} value={item.type}>
            {item.coreOrder
              ? `[Core 0${item.coreOrder}] `
              : ""}
            {item.label}
          </option>
        ))}
      </select>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setShowAddDrawer(false)}
          className="rounded-lg px-2.5 py-1 text-xs text-ink-muted hover:text-ink-heading"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={addNewSection}
          className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
        >
          <Plus className="h-3.5 w-3.5" />
          Insert Block
        </button>
      </div>
    </div>
  );
}
