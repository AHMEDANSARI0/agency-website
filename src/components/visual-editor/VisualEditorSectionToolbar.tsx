"use client";

import React, { useEffect, useState } from "react";

export type VeToolbarAction =
  | "move_up"
  | "move_down"
  | "duplicate"
  | "toggle_visibility"
  | "remove";

interface VisualEditorSectionToolbarProps {
  sectionId: string;
  label: string;
  isFirst: boolean;
  isLast: boolean;
  basic?: boolean;
}

const ACTIONS: { id: VeToolbarAction; label: string; path: string }[] = [
  { id: "move_up", label: "Move section up", path: "M12 19V5M5 12l7-7 7 7" },
  { id: "move_down", label: "Move section down", path: "M12 5v14M19 12l-7 7-7-7" },
  { id: "duplicate", label: "Duplicate section", path: "M8 8h12v12H8zM4 16V4h12" },
  { id: "toggle_visibility", label: "Hide section", path: "M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10 10 0 0 1 12 5c5 0 9 4.5 10 7a13 13 0 0 1-3 4.2M6.6 6.6A13 13 0 0 0 2 12c1 2.5 5 7 10 7a9.8 9.8 0 0 0 5.4-1.6" },
  { id: "remove", label: "Remove section", path: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" },
];

interface Box {
  top: number;
  left: number;
  width: number;
}

/**
 * Floating toolbar pinned to the selected section inside the editor canvas
 * (move / duplicate / hide / remove), like Shopify's section toolbar. Only
 * ever loaded inside the admin theme editor (`?ve=1`).
 */
export default function VisualEditorSectionToolbar({
  sectionId,
  label,
  isFirst,
  isLast,
  basic = false,
}: VisualEditorSectionToolbarProps) {
  const [box, setBox] = useState<Box | null>(null);

  useEffect(() => {
    let frame = 0;
    let last = "";
    const tick = () => {
      const node = document.querySelector<HTMLElement>(
        `[data-ve-section-id="${CSS.escape(sectionId)}"]`
      );
      const rect = node?.getBoundingClientRect();
      const next =
        rect && rect.height > 0 && rect.bottom > 40 && rect.top < window.innerHeight
          ? { top: Math.max(rect.top, 0) + 8, left: rect.left, width: rect.width }
          : null;
      const key = next ? `${next.top}|${next.left}|${next.width}` : "none";
      if (key !== last) {
        last = key;
        setBox(next);
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [sectionId]);

  if (!box) return null;

  const send = (action: VeToolbarAction) => {
    window.parent.postMessage(
      { type: "MONTOLAB_VE_SECTION_ACTION", sectionId, action },
      window.location.origin
    );
  };

  return (
    <div
      data-ve-toolbar=""
      role="toolbar"
      aria-label={`${label} actions`}
      style={{
        position: "fixed",
        top: box.top,
        left: box.left + 8,
        maxWidth: Math.max(box.width - 16, 120),
        zIndex: 2147483000,
        display: "flex",
        alignItems: "center",
        gap: 2,
        padding: 3,
        borderRadius: 10,
        background: "#FFFFFF",
        color: "#303030",
        boxShadow: "0 0 0 1px rgba(0,0,0,0.08), 0 4px 14px rgba(0,0,0,0.16)",
        font: "500 12px/1 system-ui, -apple-system, sans-serif",
      }}
    >
      <span
        style={{
          padding: "0 8px",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          maxWidth: 220,
        }}
      >
        {label}
      </span>
      {ACTIONS.filter(
        (action) =>
          !basic || action.id === "toggle_visibility" || action.id === "remove"
      ).map((action) => {
        const disabled =
          (action.id === "move_up" && isFirst) ||
          (action.id === "move_down" && isLast);
        return (
          <button
            key={action.id}
            type="button"
            title={action.label}
            aria-label={action.label}
            disabled={disabled}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              send(action.id);
            }}
            style={{
              display: "flex",
              width: 26,
              height: 26,
              alignItems: "center",
              justifyContent: "center",
              border: 0,
              borderRadius: 7,
              background: "transparent",
              color: action.id === "remove" ? "#8E1F0B" : "#303030",
              cursor: disabled ? "not-allowed" : "pointer",
              opacity: disabled ? 0.35 : 1,
            }}
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d={action.path} />
            </svg>
          </button>
        );
      })}
    </div>
  );
}
