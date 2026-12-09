"use client";

import React from "react";
import { ArrowRight, Check, CheckCircle2, Copy } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  evaluateReadinessAssessment,
  type ReadinessAnswers,
} from "../engine";

interface ReadinessAssessmentPanelProps {
  readiness: ReadinessAnswers;
  setReadiness: React.Dispatch<React.SetStateAction<ReadinessAnswers>>;
  copiedReadiness: boolean;
  setCopiedReadiness: (value: boolean) => void;
  readinessResult: ReturnType<typeof evaluateReadinessAssessment>;
  copyText: (text: string, setter: (v: boolean) => void) => Promise<void>;
  buildActiveDiagnosticText: () => string;
  controlClasses: string;
  buildContactHref: (serviceSlugOrTitle: string, summaryContext: string) => string;
}

export function ReadinessAssessmentPanel({
  readiness,
  setReadiness,
  copiedReadiness,
  setCopiedReadiness,
  readinessResult,
  copyText,
  buildActiveDiagnosticText,
  controlClasses,
  buildContactHref,
}: ReadinessAssessmentPanelProps) {
  return (
        <div
          id="demo-panel-readiness-assessment"
          role="tabpanel"
          aria-labelledby="demo-tab-readiness-assessment"
          className="grid grid-cols-1 gap-6 rounded-card border border-[var(--mt-border-card)] bg-surface-card p-6 shadow-card lg:grid-cols-12 sm:p-8"
        >
          <div className="space-y-4 lg:col-span-6">
            <div>
              <Badge variant="accent">Tool 05 · 5-Point Maturity Diagnostic</Badge>
              <h2 className="mt-2 text-xl font-bold text-ink-heading sm:text-2xl">
                Automation Readiness &amp; Pilot Roadmap
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted sm:text-sm">
                Benchmark your current SOP clarity, data structure, volume, and exception ownership to generate a tailored 3-week pilot plan.
              </p>
            </div>

            <div>
              <label htmlFor="rd-sop" className="block text-xs font-semibold text-ink-heading">
                1. How clearly documented is your current process?
              </label>
              <select
                id="rd-sop"
                value={readiness.sopClarity}
                onChange={(e) =>
                  setReadiness({
                    ...readiness,
                    sopClarity: Number(e.target.value) as 1 | 2 | 3,
                  })
                }
                className={controlClasses}
              >
                <option value={1}>Ad-hoc — handled differently each time</option>
                <option value={2}>Partially outlined in notes or emails</option>
                <option value={3}>Clear, repeatable steps our team agrees on</option>
              </select>
            </div>

            <div>
              <label htmlFor="rd-data" className="block text-xs font-semibold text-ink-heading">
                2. Where do enquiries and tasks currently live?
              </label>
              <select
                id="rd-data"
                value={readiness.dataTracking}
                onChange={(e) =>
                  setReadiness({
                    ...readiness,
                    dataTracking: Number(e.target.value) as 1 | 2 | 3,
                  })
                }
                className={controlClasses}
              >
                <option value={1}>Scattered across shared email inboxes &amp; chats</option>
                <option value={2}>Tracked manually in spreadsheets</option>
                <option value={3}>Tracked in a structured CRM or project database</option>
              </select>
            </div>

            <div>
              <label htmlFor="rd-vol" className="block text-xs font-semibold text-ink-heading">
                3. Weekly team time spent on this repetitive process
              </label>
              <select
                id="rd-vol"
                value={readiness.weeklyRepetitiveVolume}
                onChange={(e) =>
                  setReadiness({
                    ...readiness,
                    weeklyRepetitiveVolume: Number(e.target.value) as 1 | 2 | 3,
                  })
                }
                className={controlClasses}
              >
                <option value={1}>Under 3 hours/week</option>
                <option value={2}>3 to 10 hours/week</option>
                <option value={3}>10+ hours/week across the team</option>
              </select>
            </div>

            <div>
              <label htmlFor="rd-owner" className="block text-xs font-semibold text-ink-heading">
                4. Internal ownership for reviewing exceptions
              </label>
              <select
                id="rd-owner"
                value={readiness.humanOwnerAssigned}
                onChange={(e) =>
                  setReadiness({
                    ...readiness,
                    humanOwnerAssigned: Number(e.target.value) as 1 | 2 | 3,
                  })
                }
                className={controlClasses}
              >
                <option value={1}>No clear single owner yet</option>
                <option value={2}>Founder reviews occasionally</option>
                <option value={3}>Dedicated operations or practice owner</option>
              </select>
            </div>

            <div>
              <span className="block text-xs font-semibold text-ink-heading">
                5. Highest-priority bottleneck for the next 90 days
              </span>
              <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {[
                  { id: "leads" as const, label: "Lead Qualification" },
                  { id: "support" as const, label: "Client Support Triage" },
                  { id: "operations" as const, label: "Internal Handoffs" },
                ].map((goal) => {
                  const active = readiness.primaryBottleneck === goal.id;
                  return (
                    <button
                      key={goal.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setReadiness({ ...readiness, primaryBottleneck: goal.id })
                      }
                      className={`mt-button-pill rounded-control border px-3 py-2 text-xs font-semibold ${
                        active
                          ? "border-transparent bg-[var(--mt-button-primary-bg)] text-[color:var(--mt-button-primary-text)]"
                          : "border-line bg-surface text-ink-body"
                      }`}
                    >
                      {goal.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-line bg-surface-muted p-5 lg:col-span-6 sm:p-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
                <div>
                  <span className="font-mono text-[0.7rem] font-semibold uppercase tracking-wider text-ink-muted">
                    Readiness Score
                  </span>
                  <p className="mt-0.5 text-3xl font-extrabold text-ink-heading">
                    {readinessResult.score} / 100
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="accent">{readinessResult.stageLabel}</Badge>
                  <button
                    type="button"
                    onClick={() => copyText(buildActiveDiagnosticText(), setCopiedReadiness)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover"
                  >
                    {copiedReadiness ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedReadiness ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>

              <p className="mt-3.5 text-sm leading-relaxed text-ink-body">
                {readinessResult.summary}
              </p>

              {/* 4-Pillar Readiness Breakdown Bars */}
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {readinessResult.pillars.map((pillar) => (
                  <div key={pillar.label} className="rounded-lg border border-line bg-surface p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-ink-heading">{pillar.label}</span>
                      <span className="font-mono text-[0.68rem] text-primary">
                        {pillar.status}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${pillar.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Action Steps */}
              <div className="mt-4">
                <h3 className="font-mono text-[0.7rem] font-semibold uppercase tracking-wider text-ink-muted">
                  Preparation Checklist
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs text-ink-body">
                  {readinessResult.actionChecklist.map((step) => (
                    <li key={step} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Suggested 3-Week Pilot Roadmap */}
              <div className="mt-4 rounded-xl border border-primary/25 bg-surface p-4">
                <p className="font-mono text-[0.68rem] font-semibold uppercase tracking-wider text-primary">
                  Recommended Starting Pilot · {readinessResult.recommendedServiceName}
                </p>
                <ol className="mt-2 space-y-1.5 text-xs text-ink-heading">
                  {readinessResult.pilotMilestonePlan.map((milestone) => (
                    <li key={milestone}>• {milestone}</li>
                  ))}
                </ol>
              </div>
            </div>

            <div className="mt-5 border-t border-line pt-4">
              <Button
                href={buildContactHref(
                  readinessResult.recommendedServiceSlug,
                  `Readiness Assessment Result: ${readinessResult.score}/100 (${readinessResult.stageLabel}). Priority Bottleneck: ${readiness.primaryBottleneck}. Recommended Pilot: ${readinessResult.recommendedServiceName}.`
                )}
                size="sm"
              >
                Scope {readinessResult.recommendedServiceName}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
  );
}
