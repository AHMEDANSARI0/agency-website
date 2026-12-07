"use client";

import React from "react";
import { FileText, LayoutTemplate, Palette, Settings } from "lucide-react";
import type { EditorRailTab } from "@/features/admin/theme-editor/editor-targets";

const TABS: { id: EditorRailTab; label: string; icon: typeof LayoutTemplate }[] = [
  { id: "sections", label: "Sections", icon: LayoutTemplate },
  { id: "theme", label: "Theme settings", icon: Palette },
  { id: "settings", label: "Site settings", icon: Settings },
  { id: "content", label: "Content", icon: FileText },
];

interface ThemeEditorRailProps {
  active: EditorRailTab;
  available: EditorRailTab[];
  onChange: (tab: EditorRailTab) => void;
}

/** Narrow icon rail on the far left (Shopify: Sections · Theme settings · …). */
export function ThemeEditorRail({ active, available, onChange }: ThemeEditorRailProps) {
  return (
    <nav
      aria-label="Editor areas"
      className="flex w-14 shrink-0 flex-col items-center gap-1 border-r border-[#E3E3E3] bg-white py-2"
    >
      {TABS.filter((tab) => available.includes(tab.id)).map((tab) => {
        const Icon = tab.icon;
        const selected = active === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            title={tab.label}
            aria-label={tab.label}
            aria-pressed={selected}
            onClick={() => onChange(tab.id)}
            className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
              selected
                ? "bg-[#EBEBEB] text-[#303030]"
                : "text-[#616161] hover:bg-[#F1F1F1] hover:text-[#303030]"
            }`}
          >
            <Icon className="h-[18px] w-[18px]" />
          </button>
        );
      })}
    </nav>
  );
}
