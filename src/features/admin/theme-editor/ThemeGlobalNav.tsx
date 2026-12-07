"use client";

import React from "react";
import { ChevronRight, PanelBottom, PanelTop } from "lucide-react";
import {
  CONTENT_TABS,
  SETTINGS_PANELS,
  THEME_WORKSPACES,
  type EditorRailTab,
  type EditorWorkspace,
  type SettingsPanel,
} from "@/features/admin/theme-editor/editor-targets";
import type { EditorSelection } from "@/features/admin/theme-editor/layer-tree";

interface ThemeGlobalNavProps {
  tab: Exclude<EditorRailTab, "sections">;
  selection: EditorSelection;
  workspace: EditorWorkspace | null;
  canEditSettings: boolean;
  onSelect: (selection: EditorSelection) => void;
  onOpenWorkspace: (workspace: EditorWorkspace) => void;
}

const TITLES = {
  theme: ["Theme settings", "Colors, fonts, logo and animations for the whole site."],
  settings: ["Site settings", "Header, footer, business details, pricing and 404 page."],
  content: ["Content", "Services, projects, blog posts, FAQs, testimonials and team."],
} as const;

function Row({
  label,
  hint,
  selected,
  icon,
  onClick,
}: {
  label: string;
  hint?: string;
  selected: boolean;
  icon?: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={selected ? "true" : undefined}
      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
        selected ? "bg-[#EBEBEB]" : "hover:bg-[#F1F1F1]"
      }`}
    >
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium text-[#303030]">{label}</span>
        {hint && <span className="block truncate text-[12px] text-[#616161]">{hint}</span>}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-[#8A8A8A]" aria-hidden="true" />
    </button>
  );
}

/** Left panel for the Theme settings / Site settings / Content rail tabs. */
export function ThemeGlobalNav({
  tab,
  selection,
  workspace,
  canEditSettings,
  onSelect,
  onOpenWorkspace,
}: ThemeGlobalNavProps) {
  const [title, hint] = TITLES[tab];
  const settingsSelected = (panel: SettingsPanel) =>
    selection.kind === "settings" && selection.panel === panel && !workspace;

  return (
    <nav aria-label={title} className="flex h-full min-h-0 flex-col">
      <div className="border-b border-[#E3E3E3] px-3 py-3">
        <p className="text-[13px] font-semibold text-[#303030]">{title}</p>
        <p className="mt-0.5 text-[12px] text-[#616161]">{hint}</p>
      </div>
      <div className="flex-1 space-y-0.5 overflow-y-auto overscroll-contain p-2">
        {tab === "theme" &&
          THEME_WORKSPACES.map((item) => (
            <Row
              key={item.kind}
              label={item.label}
              hint={item.hint}
              selected={workspace?.kind === item.kind}
              onClick={() => onOpenWorkspace({ kind: item.kind })}
            />
          ))}

        {tab === "settings" &&
          (canEditSettings ? (
            <>
              <Row
                label="Header & menu"
                hint="Logo position, links, dropdowns, button"
                icon={<PanelTop className="h-4 w-4 shrink-0 text-[#616161]" aria-hidden="true" />}
                selected={selection.kind === "header" && !workspace}
                onClick={() => onSelect({ kind: "header" })}
              />
              <Row
                label="Footer"
                hint="Columns, links, subscribe box, legal bar"
                icon={<PanelBottom className="h-4 w-4 shrink-0 text-[#616161]" aria-hidden="true" />}
                selected={selection.kind === "footer" && !workspace}
                onClick={() => onSelect({ kind: "footer" })}
              />
              {SETTINGS_PANELS.map((item) => (
                <Row
                  key={item.id}
                  label={item.label}
                  hint={item.hint}
                  selected={settingsSelected(item.id)}
                  onClick={() => onSelect({ kind: "settings", panel: item.id })}
                />
              ))}
            </>
          ) : (
            <p className="p-2 text-[12px] text-[#616161]">
              Your role can’t change global site settings.
            </p>
          ))}

        {tab === "content" &&
          CONTENT_TABS.map((item) => (
            <Row
              key={item.tab}
              label={item.label}
              selected={workspace?.kind === "content" && workspace.tab === item.tab}
              onClick={() => onOpenWorkspace({ kind: "content", tab: item.tab })}
            />
          ))}
      </div>
    </nav>
  );
}
