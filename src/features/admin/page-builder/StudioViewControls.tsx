import React from "react";
import {
  Layers,
  Maximize2,
  Monitor,
  Moon,
  PanelLeft,
  Smartphone,
  Sun,
  Tablet,
} from "lucide-react";
import type {
  StudioLayoutMode,
  StudioViewport,
} from "@/features/admin/page-builder/studio-routes";

interface StudioViewControlsProps {
  layoutMode: StudioLayoutMode;
  setLayoutMode: (mode: StudioLayoutMode) => void;
  viewport: StudioViewport;
  setViewport: (viewport: StudioViewport) => void;
  canvasTheme: "dark" | "light";
  setCanvasTheme: React.Dispatch<React.SetStateAction<"dark" | "light">>;
}

/** Layout mode (split/canvas/inspector), viewport size and canvas theme toggles. */
export function StudioViewControls({
  layoutMode,
  setLayoutMode,
  viewport,
  setViewport,
  canvasTheme,
  setCanvasTheme,
}: StudioViewControlsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex rounded-xl border border-line-subtle bg-surface-elevated p-0.5">
        {(
          [
            { id: "split", label: "Split Studio", icon: PanelLeft },
            { id: "canvas", label: "Full Canvas", icon: Maximize2 },
            { id: "inspector", label: "Inspector", icon: Layers },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setLayoutMode(id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              layoutMode === id
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-ink-muted hover:text-ink-heading"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>

      {layoutMode !== "inspector" && (
        <div
          className="inline-flex rounded-xl border border-line-subtle bg-surface-elevated p-0.5"
          role="group"
          aria-label="Canvas viewport size"
        >
          {(
            [
              { id: "desktop", label: "Desktop", icon: Monitor },
              { id: "tablet", label: "Tablet", icon: Tablet },
              { id: "mobile", label: "Mobile", icon: Smartphone },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              title={label}
              onClick={() => setViewport(id)}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition ${
                viewport === id
                  ? "bg-surface-card text-ink-heading shadow-sm ring-1 ring-line-subtle"
                  : "text-ink-muted hover:text-ink-heading"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>
      )}

      {layoutMode !== "inspector" && (
        <button
          type="button"
          onClick={() =>
            setCanvasTheme((t) => (t === "dark" ? "light" : "dark"))
          }
          title="Switch live canvas theme mode"
          className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle bg-surface-elevated px-2.5 py-1.5 text-xs font-medium text-ink-body hover:text-ink-heading"
        >
          {canvasTheme === "dark" ? (
            <>
              <Moon className="h-3.5 w-3.5 text-primary" />
              <span className="hidden xl:inline">Dark</span>
            </>
          ) : (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-500" />
              <span className="hidden xl:inline">Light</span>
            </>
          )}
        </button>
      )}

    </div>
  );
}
