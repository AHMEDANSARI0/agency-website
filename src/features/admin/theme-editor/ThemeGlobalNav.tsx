"use client";

import React from "react";
import { ArrowUpRight, ChevronRight, PanelBottom, PanelTop } from "lucide-react";
import {
  ADMIN_AREA_LINKS,
  CONTENT_TABS,
  THEME_WORKSPACES,
  adminHrefForContentTab,
  type EditorWorkspace,
} from "@/features/admin/theme-editor/editor-targets";
import type { EditorSelection } from "@/features/admin/theme-editor/layer-tree";

interface ThemeGlobalNavProps {
  selection: EditorSelection;
  workspace: EditorWorkspace | null;
  canEditSettings: boolean;
  canEditTheme: boolean;
  onSelect: (selection: EditorSelection) => void;
  onOpenWorkspace: (workspace: EditorWorkspace) => void;
}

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

function AdminLink({ href, label, hint }: { href: string; label: string; hint?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-[#F1F1F1]"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium text-[#303030]">{label}</span>
        {hint && <span className="block truncate text-[12px] text-[#616161]">{hint}</span>}
      </span>
      <ArrowUpRight className="h-4 w-4 shrink-0 text-[#8A8A8A]" aria-hidden="true" />
    </a>
  );
}

/**
 * Left panel of the "Theme settings" rail tab: colours/fonts/buttons, header,
 * footer and animations. Everything else is an Admin sidebar page (new tab).
 */
export function ThemeGlobalNav({
  selection,
  workspace,
  canEditSettings,
  canEditTheme,
  onSelect,
  onOpenWorkspace,
}: ThemeGlobalNavProps) {
  return (
    <nav aria-label="Theme settings" className="flex h-full min-h-0 flex-col">
      <div className="border-b border-[#E3E3E3] px-3 py-3">
        <p className="text-[13px] font-semibold text-[#303030]">Theme settings</p>
        <p className="mt-0.5 text-[12px] text-[#616161]">
          Colors, fonts, buttons, header, footer and animations for the whole site.
        </p>
      </div>
      <div className="flex-1 space-y-0.5 overflow-y-auto overscroll-contain p-2">
        {canEditTheme &&
          THEME_WORKSPACES.map((item) => (
            <Row
              key={item.kind}
              label={item.label}
              hint={item.hint}
              selected={workspace?.kind === item.kind}
              onClick={() => onOpenWorkspace({ kind: item.kind })}
            />
          ))}
        {canEditSettings && (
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
          </>
        )}

        <div className="mt-3 border-t border-[#E3E3E3] pt-3" data-testid="editor-admin-links">
          <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[#8A8A8A]">
            Managed in Admin
          </p>
          {ADMIN_AREA_LINKS.map((item) => (
            <AdminLink key={item.href} href={item.href} label={item.label} hint={item.hint} />
          ))}
          {CONTENT_TABS.map((item) => (
            <AdminLink key={item.tab} href={adminHrefForContentTab(item.tab)} label={item.label} />
          ))}
        </div>
      </div>
    </nav>
  );
}
