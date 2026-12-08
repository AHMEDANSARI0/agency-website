"use client";

import React from "react";
import type { ServiceFormState } from "./cms-helpers";
import type { ServiceDetailFormState } from "./service-detail-form";

type Key = keyof ServiceDetailFormState;

interface FieldDef {
  key: Key;
  label: string;
  hint?: string;
  rows?: number;
}

const SECTIONS: { title: string; fields: FieldDef[] }[] = [
  {
    title: "Detail page — header & automation scope",
    fields: [
      { key: "outcomeHeadline", label: "Header text under the title", rows: 2 },
      { key: "automatedText", label: "\"Automated\" list", hint: "One item per line", rows: 4 },
      { key: "humanText", label: "\"Kept human-approved\" list", hint: "One item per line", rows: 3 },
    ],
  },
  {
    title: "Detail page — steps, integrations & industries",
    fields: [
      { key: "processStepsText", label: "How it works steps", hint: "One per line: Title | Description", rows: 5 },
      { key: "integrationsText", label: "Integrations", hint: "One per line: Category: Tool, Tool", rows: 4 },
      { key: "useCasesText", label: "Industry scenarios", hint: "One per line: Industry | Scenario | Outcome", rows: 4 },
    ],
  },
  {
    title: "Detail page — live demo card & FAQ",
    fields: [
      { key: "demoBadge", label: "Demo card label" },
      { key: "demoTitle", label: "Demo card title" },
      { key: "demoDescription", label: "Demo card text", rows: 2 },
      { key: "demoCtaLabel", label: "Demo button text" },
      { key: "faqsText", label: "Service FAQ", hint: "One per line: Question | Answer", rows: 5 },
    ],
  },
];

/**
 * Phase 22 — every per-service text on /services/[slug] that used to be fixed
 * in code (blueprint copy, steps, industries, FAQ) is edited here.
 */
export function ServiceDetailFields({
  form,
  onChange,
}: {
  form: ServiceFormState;
  onChange: (next: ServiceFormState) => void;
}) {
  return (
    <div className="space-y-4" data-service-detail-fields="">
      {SECTIONS.map((section) => (
        <details key={section.title} className="rounded-control border border-line bg-surface-muted/40 p-3">
          <summary className="cursor-pointer text-xs font-semibold text-ink-heading">{section.title}</summary>
          <div className="mt-3 space-y-3">
            {section.fields.map((f) => {
              const value = form[f.key] ?? "";
              const set = (v: string) => onChange({ ...form, [f.key]: v });
              const id = `svc-detail-${f.key}`;
              return (
                <div key={f.key}>
                  <label htmlFor={id} className="block text-xs font-medium text-ink-muted">
                    {f.label}
                    {f.hint && <span className="ml-1 font-normal opacity-75">({f.hint})</span>}
                  </label>
                  {f.rows ? (
                    <textarea
                      id={id}
                      rows={f.rows}
                      value={value}
                      onChange={(e) => set(e.target.value)}
                      className="mt-1 w-full rounded-control border border-line bg-surface px-3 py-2 text-xs text-ink-heading"
                    />
                  ) : (
                    <input
                      id={id}
                      type="text"
                      value={value}
                      onChange={(e) => set(e.target.value)}
                      className="mt-1 w-full rounded-control border border-line bg-surface px-3 py-2 text-xs text-ink-heading"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </details>
      ))}
    </div>
  );
}
