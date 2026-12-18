"use client";

import React, { useEffect, useRef } from "react";
import { AlertTriangle } from "lucide-react";
import { sampleTextSummary, type SampleTextFinding } from "@/features/admin/builder/sample-check";

/**
 * Phase 47 — blocking confirm before Save / Publish when blocks still contain
 * builder sample text. "Go back and edit" is the default (focused, Escape).
 * Publishing anyway is safe: the live site skips every sample part.
 */
export function SampleTextDialog({
  findings,
  publish,
  onCancel,
  onConfirm,
}: {
  findings: SampleTextFinding[];
  publish: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const backRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    backRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const summary = sampleTextSummary(findings);
  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/40 p-4" data-testid="sample-text-dialog">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="sample-text-dialog-title"
        aria-describedby="sample-text-dialog-desc"
        className="w-full max-w-lg rounded-xl bg-white p-5 font-sans text-[#1F2937] shadow-2xl"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" aria-hidden="true" />
          <div className="min-w-0">
            <h2 id="sample-text-dialog-title" className="text-[15px] font-semibold">
              {summary}
            </h2>
            <p id="sample-text-dialog-desc" className="mt-1 text-[13px] leading-relaxed text-[#4A4F5C]">
              Replace the example text before {publish ? "publishing" : "saving"}. Until you do, these parts are
              skipped on the live site{publish ? "" : " when you publish"} — visitors never see sample text.
            </p>
          </div>
        </div>
        <ul className="mt-4 max-h-60 space-y-2 overflow-auto rounded-lg border border-[#E3E5EA] bg-[#F9FAFB] p-3 text-[13px]">
          {findings.map((f) => (
            <li key={f.id}>
              <span className="font-semibold">
                {f.position}. {f.label}
              </span>
              <span className="block text-[12px] text-[#6B7280]">
                {f.phrases
                  .slice(0, 3)
                  .map((p) => `“${p.length > 60 ? `${p.slice(0, 57)}…` : p}”`)
                  .join(", ")}
                {f.phrases.length > 3 ? ` +${f.phrases.length - 3} more` : ""}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onConfirm}
            data-testid="sample-text-continue"
            className="h-9 rounded-lg border border-[#DCDEE3] bg-white px-3 text-[13px] font-semibold text-[#303030] hover:bg-[#F6F6F7]"
          >
            {publish ? "Publish anyway (sample parts stay hidden)" : "Save draft anyway"}
          </button>
          <button
            ref={backRef}
            type="button"
            onClick={onCancel}
            data-testid="sample-text-back"
            className="h-9 rounded-lg bg-[#303030] px-3 text-[13px] font-semibold text-white hover:bg-[#1A1A1A]"
          >
            Go back and edit
          </button>
        </div>
      </div>
    </div>
  );
}
