"use client";

import React from "react";
import Link from "next/link";
import {
  ExternalLink,
  Monitor,
  Plus,
  Redo2,
  Smartphone,
  Tablet,
  Undo2,
  X,
} from "lucide-react";
import type { StudioViewport } from "@/features/admin/page-builder/studio-routes";

interface RouteOption {
  slug: string;
  label: string;
  path: string;
}

interface ThemeEditorTopBarProps {
  routes: RouteOption[];
  selectedSlug: string;
  routePath: string;
  viewport: StudioViewport;
  isDirty: boolean;
  saving: boolean;
  canUndo: boolean;
  canRedo: boolean;
  canPublish: boolean;
  statusLabel: string;
  onSelectPage: (slug: string) => void;
  onViewport: (viewport: StudioViewport) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onPublish: () => void;
  /** Opens "Add a new page" (hidden when the role cannot create pages). */
  onNewPage?: () => void;
}

const VIEWPORTS: { id: StudioViewport; label: string; icon: typeof Monitor }[] = [
  { id: "desktop", label: "Desktop", icon: Monitor },
  { id: "tablet", label: "Tablet", icon: Tablet },
  { id: "mobile", label: "Mobile", icon: Smartphone },
];

const iconBtn =
  "flex h-8 w-8 items-center justify-center rounded-lg text-[#303030] transition-colors hover:bg-[#F1F1F1] disabled:cursor-not-allowed disabled:text-[#B5B5B5] disabled:hover:bg-transparent";

/** Shopify-style editor top bar: exit, page picker, device toggle, history and save. */
export function ThemeEditorTopBar({
  routes,
  selectedSlug,
  routePath,
  viewport,
  isDirty,
  saving,
  canUndo,
  canRedo,
  canPublish,
  statusLabel,
  onSelectPage,
  onViewport,
  onUndo,
  onRedo,
  onSave,
  onPublish,
  onNewPage,
}: ThemeEditorTopBarProps) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#E3E3E3] bg-white px-3">
      <div className="flex min-w-0 items-center gap-2">
        <Link
          href="/admin/storefront"
          aria-label="Exit theme editor"
          title="Exit"
          className={iconBtn}
        >
          <X className="h-4 w-4" />
        </Link>
        <span className="hidden text-[13px] font-semibold text-[#303030] sm:inline">
          Theme editor
        </span>
        <span
          className={`hidden rounded-full px-2 py-0.5 text-[11px] font-medium md:inline ${
            isDirty ? "bg-[#FFF1E3] text-[#5E4200]" : "bg-[#F1F1F1] text-[#616161]"
          }`}
        >
          {isDirty ? "Unsaved changes" : statusLabel}
        </span>
      </div>

      <div className="flex min-w-0 items-center gap-2">
        <label className="sr-only" htmlFor="theme-editor-page">
          Page to customize
        </label>
        <select
          id="theme-editor-page"
          value={selectedSlug}
          onChange={(e) => onSelectPage(e.target.value)}
          className="h-8 max-w-[44vw] rounded-lg border border-[#E3E3E3] bg-white px-2 text-[13px] font-medium text-[#303030] focus:border-[#005BD3] focus:outline-none sm:max-w-[260px]"
        >
          {routes.map((route) => (
            <option key={route.slug} value={route.slug}>
              {route.label}
            </option>
          ))}
        </select>
        {onNewPage && (
          <button
            type="button"
            onClick={onNewPage}
            aria-label="Add a new page"
            title="Add a new page"
            data-testid="add-page-button"
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#E3E3E3] px-2 text-[13px] font-medium text-[#303030] hover:bg-[#F1F1F1]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span className="hidden xl:inline">Add page</span>
          </button>
        )}
        <div
          role="group"
          aria-label="Preview device"
          className="hidden items-center rounded-lg border border-[#E3E3E3] p-0.5 md:flex"
        >
          {VIEWPORTS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                aria-pressed={viewport === item.id}
                title={item.label}
                onClick={() => onViewport(item.id)}
                className={`flex h-7 w-8 items-center justify-center rounded-md ${
                  viewport === item.id
                    ? "bg-[#EBEBEB] text-[#303030]"
                    : "text-[#616161] hover:bg-[#F7F7F7]"
                }`}
              >
                <Icon className="h-4 w-4" />
              </button>
            );
          })}
        </div>
        <a
          href={routePath}
          target="_blank"
          rel="noreferrer"
          aria-label="Open live page in a new tab"
          title="View live page"
          className={`${iconBtn} hidden md:flex`}
        >
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label="Undo"
          title="Undo (Ctrl+Z)"
          className={iconBtn}
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          aria-label="Redo"
          title="Redo (Ctrl+Shift+Z)"
          className={iconBtn}
        >
          <Redo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={saving || !isDirty}
          className="h-8 rounded-lg border border-[#E3E3E3] bg-white px-3 text-[13px] font-semibold text-[#303030] hover:bg-[#F7F7F7] disabled:cursor-not-allowed disabled:text-[#B5B5B5]"
        >
          {saving ? "Saving…" : "Save"}
        </button>
        {canPublish && (
          <button
            type="button"
            onClick={onPublish}
            disabled={saving}
            className="h-8 rounded-lg bg-[#303030] px-3 text-[13px] font-semibold text-white shadow-[inset_0_-1px_0_rgba(0,0,0,0.4)] hover:bg-[#1A1A1A] disabled:opacity-50"
          >
            Publish
          </button>
        )}
      </div>
    </header>
  );
}
