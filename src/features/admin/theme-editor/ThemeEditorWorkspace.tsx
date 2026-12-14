"use client";

import React from "react";
import { ArrowLeft } from "lucide-react";
import type { ThemeConfiguration, ThemePreset } from "@/types/theme";
import { CardMotionManager } from "@/features/admin/CardMotionManager";
import { ThemeManagerClient } from "@/features/admin/ThemeManagerClient";
import {
  THEME_WORKSPACES,
  type EditorWorkspace,
} from "@/features/admin/theme-editor/editor-targets";

/**
 * Theme-wide data the editor needs besides page sections. Phase 35: brand,
 * business settings and the content libraries are Admin sidebar pages now.
 */
export interface ThemeEditorGlobalData {
  theme: ThemeConfiguration | null;
  presets: ThemePreset[];
  cardMotion: unknown | null;
}

interface ThemeEditorWorkspaceProps {
  workspace: EditorWorkspace;
  data: ThemeEditorGlobalData;
  onClose: () => void;
}

function workspaceTitle(workspace: EditorWorkspace): string {
  return THEME_WORKSPACES.find((t) => t.kind === workspace.kind)?.label ?? "Theme";
}

function NoAccess() {
  return (
    <p className="rounded-xl border border-[#E3E3E3] bg-white p-6 text-[13px] text-[#616161]">
      Your role can’t edit this area.
    </p>
  );
}

/**
 * Center workspace for theme-wide managers (colors/typography, animations).
 * Scrolls on its own; the side panels stay fixed.
 */
export function ThemeEditorWorkspace({ workspace, data, onClose }: ThemeEditorWorkspaceProps) {
  let body: React.ReactNode = <NoAccess />;
  if (workspace.kind === "theme" && data.theme) {
    body = <ThemeManagerClient initialConfig={data.theme} builtInPresets={data.presets} embedded />;
  } else if (workspace.kind === "motion" && data.cardMotion) {
    body = <CardMotionManager initial={data.cardMotion} />;
  }

  return (
    <section
      aria-label={workspaceTitle(workspace)}
      data-testid="theme-editor-workspace"
      className="flex h-full min-h-0 flex-col bg-[#F1F1F1]"
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-[#E3E3E3] bg-white px-3 py-2">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-[#303030] hover:bg-[#F1F1F1]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to live preview
        </button>
        <span className="truncate text-[13px] font-semibold text-[#303030]">
          {workspaceTitle(workspace)}
        </span>
        <span className="ml-auto hidden text-[12px] text-[#616161] md:inline">
          This area saves with its own buttons. The preview refreshes when you go back.
        </span>
      </div>
      <div
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 md:p-6"
        data-lenis-prevent=""
      >
        <div className="mx-auto max-w-5xl">{body}</div>
      </div>
    </section>
  );
}
