import React from "react";
import {
  Globe,
  Layers,
  Search,
} from "lucide-react";
import type { SidebarTab } from "@/features/admin/page-builder/studio-routes";

interface StudioSidebarTabsProps {
  sidebarTab: SidebarTab;
  setSidebarTab: (tab: SidebarTab) => void;
  sectionCount: number;
}

/** Sections / Hero settings / Page SEO tab switcher. */
export function StudioSidebarTabs({
  sidebarTab,
  setSidebarTab,
  sectionCount,
}: StudioSidebarTabsProps) {
  return (
    <div className="grid grid-cols-3 gap-1 rounded-t-2xl border-b border-line-subtle bg-surface-elevated/60 p-2">
      <button
        type="button"
        onClick={() => setSidebarTab("sections")}
        className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
          sidebarTab === "sections"
            ? "bg-surface-card text-ink-heading shadow-sm ring-1 ring-line-subtle"
            : "text-ink-muted hover:text-ink-heading"
        }`}
      >
        <Layers className="h-3.5 w-3.5 text-primary" />
        Sections ({sectionCount})
      </button>

      <button
        type="button"
        onClick={() => setSidebarTab("globe_studio")}
        className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
          sidebarTab === "globe_studio"
            ? "bg-surface-card text-ink-heading shadow-sm ring-1 ring-line-subtle"
            : "text-ink-muted hover:text-ink-heading"
        }`}
      >
        <Globe className="h-3.5 w-3.5 text-primary" />
        Hero settings
      </button>

      <button
        type="button"
        onClick={() => setSidebarTab("seo")}
        className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
          sidebarTab === "seo"
            ? "bg-surface-card text-ink-heading shadow-sm ring-1 ring-line-subtle"
            : "text-ink-muted hover:text-ink-heading"
        }`}
      >
        <Search className="h-3.5 w-3.5 text-primary" />
        Page SEO
      </button>
    </div>
  );
}
