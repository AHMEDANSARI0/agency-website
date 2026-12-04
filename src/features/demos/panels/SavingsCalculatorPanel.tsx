"use client";

import React from "react";
import { ArrowRight, Check, Copy } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  SAVINGS_SCENARIO_PRESETS,
  calculateAutomationSavings,
  type SupportedCurrency,
} from "../engine";

interface SavingsCalculatorPanelProps {
  currency: SupportedCurrency;
  setCurrency: React.Dispatch<React.SetStateAction<SupportedCurrency>>;
  teamCount: number;
  setTeamCount: React.Dispatch<React.SetStateAction<number>>;
  weeklyManualHours: number;
  setWeeklyManualHours: React.Dispatch<React.SetStateAction<number>>;
  hourlyCost: number;
  setHourlyCost: React.Dispatch<React.SetStateAction<number>>;
  capturePercent: number;
  setCapturePercent: React.Dispatch<React.SetStateAction<number>>;
  copiedSavings: boolean;
  setCopiedSavings: (value: boolean) => void;
  savingsResult: ReturnType<typeof calculateAutomationSavings>;
  conservativeScenario: ReturnType<typeof calculateAutomationSavings>;
  matureScenario: ReturnType<typeof calculateAutomationSavings>;
  copyText: (text: string, setter: (v: boolean) => void) => Promise<void>;
  buildActiveDiagnosticText: () => string;
  buildContactHref: (serviceSlugOrTitle: string, summaryContext: string) => string;
}

export function SavingsCalculatorPanel({
  currency,
  setCurrency,
  teamCount,
  setTeamCount,
  weeklyManualHours,
  setWeeklyManualHours,
  hourlyCost,
  setHourlyCost,
  capturePercent,
  setCapturePercent,
  copiedSavings,
  setCopiedSavings,
  savingsResult,
  conservativeScenario,
  matureScenario,
  copyText,
  buildActiveDiagnosticText,
  buildContactHref,
}: SavingsCalculatorPanelProps) {
  return (
        <div
          id="demo-panel-savings-calculator"
          role="tabpanel"
          aria-labelledby="demo-tab-savings-calculator"
          className="grid grid-cols-1 gap-6 rounded-card border border-[var(--mt-border-card)] bg-surface-card p-6 shadow-card lg:grid-cols-12 sm:p-8"
        >
          <div className="space-y-5 lg:col-span-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <Badge variant="accent">Tool 04 · Capacity &amp; Cost Model</Badge>
                <h2 className="mt-2 text-xl font-bold text-ink-heading sm:text-2xl">
                  Multi-Currency Admin Time &amp; Value Estimator
                </h2>
              </div>

              <div
                role="group"
                aria-label="Select currency"
                className="inline-flex rounded-control border border-line bg-surface-muted p-1"
              >
                {(["USD", "GBP", "CAD"] as SupportedCurrency[]).map((cur) => (
                  <button
                    key={cur}
                    type="button"
                    onClick={() => setCurrency(cur)}
                    aria-pressed={currency === cur}
                    className={`rounded-md px-3 py-1 font-mono text-xs font-bold transition-colors ${
                      currency === cur
                        ? "bg-primary text-primary-foreground"
                        : "text-ink-body hover:text-ink-heading"
                    }`}
                  >
                    {cur}
                  </button>
                ))}
              </div>
            </div>

            {/* Regional Benchmark Presets */}
            <div>
              <span className="block font-mono text-[0.68rem] font-semibold uppercase tracking-wider text-ink-muted">
                Benchmark Team Profiles
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {SAVINGS_SCENARIO_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setCurrency(preset.currency);
                      setTeamCount(preset.teamMembersCount);
                      setWeeklyManualHours(preset.manualHoursPerPersonPerWeek);
                      setHourlyCost(preset.hourlyCost);
                      setCapturePercent(preset.captureRatePercent);
                    }}
                    className="rounded-full border border-line bg-surface-muted px-3 py-1.5 text-xs font-semibold text-ink-heading transition-colors hover:border-primary/40"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4 rounded-xl border border-line bg-surface-muted/55 p-4">
              <div>
                <div className="flex justify-between text-xs">
                  <label htmlFor="calc-staff" className="font-semibold text-ink-heading">
                    Team Members Handling Repetitive Admin / Triage
                  </label>
                  <span className="font-mono font-bold text-primary">{teamCount} staff</span>
                </div>
                <input
                  id="calc-staff"
                  type="range"
                  min={1}
                  max={25}
                  value={teamCount}
                  onChange={(e) => setTeamCount(Number(e.target.value))}
                  className="mt-2 w-full accent-[var(--mt-color-primary)]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <label htmlFor="calc-hours" className="font-semibold text-ink-heading">
                    Manual Copy-Paste / Triage Hours per Person / Week
                  </label>
                  <span className="font-mono font-bold text-primary">{weeklyManualHours} hrs/wk</span>
                </div>
                <input
                  id="calc-hours"
                  type="range"
                  min={1}
                  max={20}
                  value={weeklyManualHours}
                  onChange={(e) => setWeeklyManualHours(Number(e.target.value))}
                  className="mt-2 w-full accent-[var(--mt-color-primary)]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <label htmlFor="calc-rate" className="font-semibold text-ink-heading">
                    Blended Hourly Team Cost ({currency})
                  </label>
                  <span className="font-mono font-bold text-primary">
                    {savingsResult.currencySymbol}
                    {hourlyCost}/hr
                  </span>
                </div>
                <input
                  id="calc-rate"
                  type="range"
                  min={20}
                  max={160}
                  step={5}
                  value={hourlyCost}
                  onChange={(e) => setHourlyCost(Number(e.target.value))}
                  className="mt-2 w-full accent-[var(--mt-color-primary)]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <label htmlFor="calc-capture" className="font-semibold text-ink-heading">
                    Conservative Automation Share (Keeps Human Review)
                  </label>
                  <span className="font-mono font-bold text-primary">{capturePercent}%</span>
                </div>
                <input
                  id="calc-capture"
                  type="range"
                  min={30}
                  max={70}
                  step={5}
                  value={capturePercent}
                  onChange={(e) => setCapturePercent(Number(e.target.value))}
                  className="mt-2 w-full accent-[var(--mt-color-primary)]"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-line bg-surface-muted p-5 lg:col-span-6 sm:p-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Illustrative Capacity Model ({currency})
                </span>
                <button
                  type="button"
                  onClick={() => copyText(buildActiveDiagnosticText(), setCopiedSavings)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover"
                >
                  {copiedSavings ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedSavings ? "Copied Estimate" : "Copy Estimate"}
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="rounded-xl border border-line bg-surface p-4">
                  <span className="text-xs text-ink-muted">Monthly Hours Reclaimed</span>
                  <p className="mt-1 text-2xl font-extrabold text-ink-heading">
                    {savingsResult.monthlyHoursReclaimed} hrs/mo
                  </p>
                </div>

                <div className="rounded-xl border border-line bg-surface p-4">
                  <span className="text-xs text-ink-muted">Annual Capacity Reclaimed</span>
                  <p className="mt-1 text-2xl font-extrabold text-ink-heading">
                    {savingsResult.annualHoursReclaimed} hrs/yr
                  </p>
                  <p className="mt-0.5 font-mono text-[0.7rem] text-primary">
                    ≈ {savingsResult.annualWorkweeksReclaimed} full 40-hr workweeks
                  </p>
                </div>

                <div className="rounded-xl border border-line bg-surface p-4">
                  <span className="text-xs text-ink-muted">Monthly Capacity Value</span>
                  <p className="mt-1 text-2xl font-extrabold text-primary">
                    {savingsResult.currencySymbol}
                    {savingsResult.monthlyValueReclaimed.toLocaleString()}
                  </p>
                </div>

                <div className="rounded-xl border border-primary/35 bg-surface p-4">
                  <span className="text-xs text-ink-muted">Annual Capacity Value</span>
                  <p className="mt-1 text-2xl font-extrabold text-primary">
                    {savingsResult.currencySymbol}
                    {savingsResult.annualValueReclaimed.toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Weekly Allocation Visual Bar */}
              <div className="mt-5 rounded-xl border border-line bg-surface p-4">
                <div className="flex flex-wrap justify-between gap-2 text-xs">
                  <span className="font-semibold text-ink-heading">
                    Weekly Team Admin Split ({savingsResult.totalWeeklyManualHours} hrs/wk total)
                  </span>
                  <span className="font-mono text-primary">
                    {capturePercent}% Automated · {100 - capturePercent}% Human Judgment
                  </span>
                </div>
                <div className="mt-2.5 flex h-3 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="bg-primary transition-all duration-300"
                    style={{ width: `${capturePercent}%` }}
                  />
                </div>
                <p className="mt-2 text-[0.72rem] text-ink-muted">
                  {savingsResult.weeklyHoursRetainedHuman} hrs/wk stay intentionally with your team for relationship approvals and exceptions.
                </p>
              </div>

              {/* 3-Tier Sensitivity Comparison */}
              <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                {[
                  {
                    label: "Conservative (35%)",
                    val: `${conservativeScenario.currencySymbol}${conservativeScenario.annualValueReclaimed.toLocaleString()}/yr`,
                    hrs: `${conservativeScenario.annualHoursReclaimed} hrs`,
                  },
                  {
                    label: `Selected (${capturePercent}%)`,
                    val: `${savingsResult.currencySymbol}${savingsResult.annualValueReclaimed.toLocaleString()}/yr`,
                    hrs: `${savingsResult.annualHoursReclaimed} hrs`,
                    highlight: true,
                  },
                  {
                    label: "Mature (65%)",
                    val: `${matureScenario.currencySymbol}${matureScenario.annualValueReclaimed.toLocaleString()}/yr`,
                    hrs: `${matureScenario.annualHoursReclaimed} hrs`,
                  },
                ].map((tier) => (
                  <div
                    key={tier.label}
                    className={`rounded-lg border p-2.5 ${
                      tier.highlight
                        ? "border-primary bg-accent-subtle/60"
                        : "border-line bg-surface"
                    }`}
                  >
                    <p className="font-mono text-[0.65rem] text-ink-muted">{tier.label}</p>
                    <p className="mt-0.5 font-bold text-ink-heading">{tier.val}</p>
                    <p className="font-mono text-[0.65rem] text-primary">{tier.hrs}</p>
                  </div>
                ))}
              </div>

              <p className="mt-3 text-[0.72rem] leading-relaxed text-ink-muted">
                <strong>Methodology Note:</strong> Straightforward multiplication of entered hours × {capturePercent}% capture ratio. Provided for internal planning — never a guaranteed financial claim.
              </p>
            </div>

            <div className="mt-5 border-t border-line pt-4">
              <Button
                href={buildContactHref(
                  "workflow-automation",
                  `Capacity Calculator Estimate (${currency}): ${teamCount} staff × ${weeklyManualHours} hrs/wk at ${savingsResult.currencySymbol}${hourlyCost}/hr (${capturePercent}% share) = ~${savingsResult.annualHoursReclaimed} hrs/yr (${savingsResult.currencySymbol}${savingsResult.annualValueReclaimed.toLocaleString()}/yr).`
                )}
                size="sm"
              >
                Validate Estimate With Montolab
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
  );
}
