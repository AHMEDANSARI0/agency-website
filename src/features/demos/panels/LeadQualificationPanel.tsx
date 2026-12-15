"use client";

import React from "react";
import { ArrowRight, Check, CheckCircle2, Copy } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  LEAD_DEMO_PRESETS,
  evaluateLeadQualification,
  type LeadDemoInput,
} from "../engine";

interface LeadQualificationPanelProps {
  leadInput: LeadDemoInput;
  setLeadInput: React.Dispatch<React.SetStateAction<LeadDemoInput>>;
  leadResult: ReturnType<typeof evaluateLeadQualification>;
  copiedBrief: boolean;
  setCopiedBrief: (value: boolean) => void;
  copyText: (text: string, setter: (v: boolean) => void) => Promise<void>;
  controlClasses: string;
  buildContactHref: (serviceSlugOrTitle: string, summaryContext: string) => string;
}

export function LeadQualificationPanel({
  leadInput,
  setLeadInput,
  leadResult,
  copiedBrief,
  setCopiedBrief,
  copyText,
  controlClasses,
  buildContactHref,
}: LeadQualificationPanelProps) {
  return (
        <div
          id="demo-panel-lead-qualification"
          role="tabpanel"
          aria-labelledby="demo-tab-lead-qualification"
          className="grid grid-cols-1 gap-6 rounded-card border border-[var(--mt-border-card)] bg-surface-card p-6 shadow-card lg:grid-cols-12 sm:p-8"
        >
          <div className="space-y-5 lg:col-span-6">
            <div>
              <Badge variant="accent">Tool 01 · Inbound Lead Qualification</Badge>
              <h2 className="mt-2 text-xl font-bold text-ink-heading sm:text-2xl">
                Enquiry Scoring, SLA Routing &amp; Pre-Call Dossier
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted sm:text-sm">
                Load a sample US/UK/Canada scenario or customize any field to inspect deterministic fit scoring and CRM owner assignment.
              </p>
            </div>

            <div>
              <span className="block font-mono text-[0.68rem] font-semibold uppercase tracking-wider text-ink-muted">
                Quick-Load Sample Scenarios
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {LEAD_DEMO_PRESETS.map((preset) => {
                  const isCurrent = leadInput.companyName === preset.data.companyName;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setLeadInput({ ...preset.data })}
                      className={`mt-button-pill rounded-full border px-3 py-1.5 text-xs font-semibold ${
                        isCurrent
                          ? "border-transparent bg-[var(--mt-button-primary-bg)] text-[color:var(--mt-button-primary-text)]"
                          : "border-line bg-surface-muted text-ink-heading"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Firm Segment Selector Pills */}
            <div>
              <span className="block text-xs font-semibold text-ink-heading">
                Business Profile
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {[
                  { id: "service_business" as const, label: "Service Business" },
                  { id: "consultant" as const, label: "Advisory / Consultant" },
                  { id: "small_agency" as const, label: "Boutique Agency" },
                ].map((seg) => {
                  const active = leadInput.segment === seg.id;
                  return (
                    <button
                      key={seg.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setLeadInput({ ...leadInput, segment: seg.id })}
                      className={`mt-button-pill rounded-control border px-2.5 py-2 text-xs font-semibold ${
                        active
                          ? "border-transparent bg-[var(--mt-button-primary-bg)] text-[color:var(--mt-button-primary-text)]"
                          : "border-line bg-surface text-ink-body"
                      }`}
                    >
                      {seg.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="demo-company" className="block text-xs font-semibold text-ink-heading">
                  Prospect Company
                </label>
                <input
                  id="demo-company"
                  type="text"
                  value={leadInput.companyName}
                  onChange={(e) => setLeadInput({ ...leadInput, companyName: e.target.value })}
                  className={controlClasses}
                />
              </div>

              <div>
                <label htmlFor="demo-region" className="block text-xs font-semibold text-ink-heading">
                  Operating Region
                </label>
                <select
                  id="demo-region"
                  value={leadInput.region}
                  onChange={(e) =>
                    setLeadInput({
                      ...leadInput,
                      region: e.target.value as LeadDemoInput["region"],
                    })
                  }
                  className={controlClasses}
                >
                  <option value="Americas">Americas</option>
                  <option value="Europe & UK">Europe &amp; UK</option>
                  <option value="Middle East & Asia">Middle East &amp; Asia</option>
                  <option value="Asia-Pacific">Asia-Pacific</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="demo-volume" className="font-semibold text-ink-heading">
                    Monthly Inbound Enquiries
                  </label>
                  <span className="font-mono font-bold text-primary">
                    {leadInput.monthlyEnquiries}/mo
                  </span>
                </div>
                <input
                  id="demo-volume"
                  type="range"
                  min={5}
                  max={200}
                  step={5}
                  value={leadInput.monthlyEnquiries}
                  onChange={(e) =>
                    setLeadInput({ ...leadInput, monthlyEnquiries: Number(e.target.value) })
                  }
                  className="mt-3 w-full accent-[var(--mt-color-primary)]"
                />
              </div>

              <div>
                <label htmlFor="demo-timeline" className="block text-xs font-semibold text-ink-heading">
                  Target Implementation Window
                </label>
                <select
                  id="demo-timeline"
                  value={leadInput.timeline}
                  onChange={(e) =>
                    setLeadInput({
                      ...leadInput,
                      timeline: e.target.value as LeadDemoInput["timeline"],
                    })
                  }
                  className={controlClasses}
                >
                  <option value="immediate">Immediate (2–4 weeks)</option>
                  <option value="near_term">Near-term (1–2 months)</option>
                  <option value="exploratory">Exploratory / Researching</option>
                </select>
              </div>
            </div>

            <label
              htmlFor="demo-budget-defined"
              className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-surface-muted/60 px-4 py-3"
            >
              <span className="text-xs font-semibold text-ink-heading">
                Prospect confirmed an allocated project budget range
              </span>
              <input
                id="demo-budget-defined"
                type="checkbox"
                checked={leadInput.budgetDefined}
                onChange={(e) => setLeadInput({ ...leadInput, budgetDefined: e.target.checked })}
                className="h-4 w-4 rounded border-line-strong text-primary focus:ring-[var(--mt-ring-focus)]"
              />
            </label>

            <div>
              <label htmlFor="demo-problem" className="block text-xs font-semibold text-ink-heading">
                Operational Bottleneck Description
              </label>
              <textarea
                id="demo-problem"
                rows={3}
                value={leadInput.problemSummary}
                onChange={(e) => setLeadInput({ ...leadInput, problemSummary: e.target.value })}
                className={controlClasses}
              />
            </div>
          </div>

          {/* Right Output Console */}
          <div className="flex flex-col justify-between rounded-xl border border-line bg-surface-muted p-5 lg:col-span-6 sm:p-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                <div>
                  <span className="font-mono text-[0.7rem] font-semibold uppercase tracking-wider text-ink-muted">
                    Deterministic Fit Score
                  </span>
                  <div className="mt-1 flex items-baseline gap-2">
                    <p className="text-3xl font-extrabold text-ink-heading">
                      {leadResult.score}
                    </p>
                    <span className="font-mono text-xs text-ink-muted">/ 100 pts</span>
                  </div>
                </div>
                <Badge variant="accent">{leadResult.tier}</Badge>
              </div>

              {/* Visual Fit Score Progress Bar */}
              <div className="mt-4">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${leadResult.score}%` }}
                  />
                </div>
                <div className="mt-1.5 flex justify-between font-mono text-[0.65rem] text-ink-muted">
                  <span>0 · Discovery</span>
                  <span>50 · Standard</span>
                  <span>75+ · Fast-Track</span>
                </div>
              </div>

              {/* Routing Metadata Grid */}
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="rounded-lg border border-line bg-surface p-3">
                  <p className="font-mono text-[0.65rem] uppercase tracking-wider text-ink-muted">
                    Assigned Queue
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-ink-heading">
                    {leadResult.recommendedOwner}
                  </p>
                </div>
                <div className="rounded-lg border border-line bg-surface p-3">
                  <p className="font-mono text-[0.65rem] uppercase tracking-wider text-ink-muted">
                    Response SLA Target
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-primary">
                    {leadResult.targetResponseSla}
                  </p>
                </div>
              </div>

              <ul className="mt-4 space-y-2 text-xs text-ink-body">
                {leadResult.reasons.map((r) => (
                  <li key={r} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[0.7rem] font-semibold uppercase tracking-wider text-ink-muted">
                    Auto-Generated Pre-Call Brief
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(leadResult.preCallBrief, setCopiedBrief)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover"
                  >
                    {copiedBrief ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedBrief ? "Copied" : "Copy Brief"}
                  </button>
                </div>
                <pre className="mt-1.5 overflow-x-auto whitespace-pre-wrap rounded-control border border-line bg-surface p-3.5 font-mono text-xs leading-relaxed text-ink-body">
                  {leadResult.preCallBrief}
                </pre>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <Button
                href={buildContactHref(
                  leadResult.recommendedServiceSlug,
                  `Simulated Lead Qualification (${leadResult.score}/100 - ${leadResult.tier}) for ${leadInput.companyName} (${leadInput.region}, ~${leadInput.monthlyEnquiries} enquiries/mo).`
                )}
                size="sm"
              >
                Scope This Pipeline With Summary
                <ArrowRight className="h-4 w-4" />
              </Button>
              <span className="font-mono text-[0.68rem] text-ink-muted">
                Matched: {leadResult.recommendedServiceTitle}
              </span>
            </div>
          </div>
        </div>
  );
}
