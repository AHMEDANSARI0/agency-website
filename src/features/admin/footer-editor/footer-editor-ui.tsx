"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, RotateCcw } from "lucide-react";

export const FE_INPUT =
  "block w-full min-w-0 rounded-lg border border-[#D4D4D4] bg-white px-3 py-2 text-[13px] text-[#303030] placeholder:text-[#A3A3A3] focus:border-[#005BD3] focus:outline-none focus:ring-2 focus:ring-[#005BD3]/15";
export const FE_SMALL_BUTTON =
  "inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E3E3E3] bg-white text-[#616161] hover:border-[#C9C9C9] hover:text-[#303030] disabled:opacity-30";

interface EditorSectionProps {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  badge?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

/** One collapsible card per footer area. Content stays in the DOM (native details). */
export function EditorSection({ id, title, description, icon, badge, defaultOpen, children }: EditorSectionProps) {
  return (
    <details
      open={defaultOpen}
      data-footer-section={id}
      className="group rounded-xl border border-[#E3E3E3] bg-white shadow-[0_1px_0_rgba(0,0,0,0.04)]"
    >
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl px-3.5 py-3 hover:bg-[#FAFAFA] [&::-webkit-details-marker]:hidden">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F1F1F1] text-[#303030]">
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-[#303030]">{title}</span>
          <span className="block truncate text-[11.5px] text-[#616161]">{description}</span>
        </span>
        {badge && (
          <span className="shrink-0 rounded-full bg-[#F1F1F1] px-2 py-0.5 text-[10.5px] font-medium text-[#616161]">
            {badge}
          </span>
        )}
        <ChevronDown className="h-4 w-4 shrink-0 text-[#8A8A8A] transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-4 border-t border-[#EBEBEB] px-3.5 pb-4 pt-3.5">{children}</div>
    </details>
  );
}

/** Small titled group inside a section ("Intro text", "Button 1" ...). */
export function FieldGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2.5">
      <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#8A8A8A]">{title}</p>
      {children}
    </div>
  );
}

interface TextFieldProps {
  id: string;
  label: string;
  /** Saved value ("" = use the fallback). */
  value: string | undefined;
  /** What the site shows when the field is blank. */
  fallback: string;
  onChange: (next: string) => void;
  multiline?: boolean;
  hint?: string;
  list?: string;
  mono?: boolean;
  maxLength?: number;
}

/**
 * Text input that always shows the text the visitor actually sees. Clearing it
 * keeps the field empty while typing (the site then uses the default), and
 * "Reset" restores the default in one click.
 */
export function TextField({ id, label, value, fallback, onChange, multiline, hint, list, mono, maxLength }: TextFieldProps) {
  const display = value && value.trim() ? value : fallback;
  const [draft, setDraft] = useState(display);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  useEffect(() => {
    if (draftRef.current.trim() !== "") setDraft(display);
  }, [display]);

  const update = (next: string) => {
    setDraft(next);
    onChange(next);
  };
  const canReset = Boolean(fallback) && Boolean(value && value.trim()) && value !== fallback;
  const inputId = `footer-${id}`;
  const className = `${FE_INPUT}${mono ? " font-mono text-[12px]" : ""}`;

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-[12px] font-medium text-[#4A4A4A]">
          {label}
        </label>
        {canReset && (
          <button
            type="button"
            onClick={() => {
              setDraft(fallback);
              onChange("");
            }}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#005BD3] hover:underline"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset
          </button>
        )}
      </div>
      {multiline ? (
        <textarea
          id={inputId}
          rows={3}
          value={draft}
          maxLength={maxLength}
          placeholder={fallback}
          onChange={(e) => update(e.target.value)}
          className={`${className} resize-y leading-relaxed`}
        />
      ) : (
        <input
          id={inputId}
          type="text"
          value={draft}
          maxLength={maxLength}
          placeholder={fallback}
          list={list}
          onChange={(e) => update(e.target.value)}
          className={className}
        />
      )}
      {hint && <p className="mt-1 text-[11px] leading-snug text-[#8A8A8A]">{hint}</p>}
    </div>
  );
}

interface SwitchRowProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

/** Label on the left, toggle switch on the right. */
export function SwitchRow({ label, description, checked, onChange }: SwitchRowProps) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[#EBEBEB] bg-[#FAFAFA] px-3 py-2.5">
      <span className="min-w-0">
        <span className="block text-[12.5px] font-medium text-[#303030]">{label}</span>
        {description && <span className="block text-[11px] leading-snug text-[#8A8A8A]">{description}</span>}
      </span>
      <span className="relative inline-flex shrink-0 items-center">
        <input
          type="checkbox"
          role="switch"
          aria-checked={checked}
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span className="h-5 w-9 rounded-full bg-[#CFCFCF] transition-colors peer-checked:bg-[#303030] peer-focus-visible:ring-2 peer-focus-visible:ring-[#005BD3]/40" />
        <span className="pointer-events-none absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" />
      </span>
    </label>
  );
}
