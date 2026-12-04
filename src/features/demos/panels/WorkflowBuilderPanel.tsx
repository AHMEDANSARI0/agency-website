"use client";

import React from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Play,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  simulateWorkflowExecution,
  type WorkflowActionId,
  type WorkflowTriggerId,
} from "../engine";

interface WorkflowBuilderPanelProps {
  wfTrigger: WorkflowTriggerId;
  setWfTrigger: React.Dispatch<React.SetStateAction<WorkflowTriggerId>>;
  wfAction: WorkflowActionId;
  setWfAction: React.Dispatch<React.SetStateAction<WorkflowActionId>>;
  simulateOutage: boolean;
  setSimulateOutage: React.Dispatch<React.SetStateAction<boolean>>;
  runCount: number;
  setRunCount: React.Dispatch<React.SetStateAction<number>>;
  copiedAuditJson: boolean;
  setCopiedAuditJson: (value: boolean) => void;
  wfSteps: ReturnType<typeof simulateWorkflowExecution>;
  wfAuditJson: string;
  totalWfLatency: number;
  copyText: (text: string, setter: (v: boolean) => void) => Promise<void>;
  controlClasses: string;
  buildContactHref: (serviceSlugOrTitle: string, summaryContext: string) => string;
}

export function WorkflowBuilderPanel({
  wfTrigger,
  setWfTrigger,
  wfAction,
  setWfAction,
  simulateOutage,
  setSimulateOutage,
  runCount,
  setRunCount,
  copiedAuditJson,
  setCopiedAuditJson,
  wfSteps,
  wfAuditJson,
  totalWfLatency,
  copyText,
  controlClasses,
  buildContactHref,
}: WorkflowBuilderPanelProps) {
  return (
        <div
          id="demo-panel-workflow-builder"
          role="tabpanel"
          aria-labelledby="demo-tab-workflow-builder"
          className="grid grid-cols-1 gap-6 rounded-card border border-[var(--mt-border-card)] bg-surface-card p-6 shadow-card lg:grid-cols-12 sm:p-8"
        >
          <div className="space-y-5 lg:col-span-5">
            <div>
              <Badge variant="accent">Tool 03 · Fault-Tolerant Orchestration</Badge>
              <h2 className="mt-2 text-xl font-bold text-ink-heading sm:text-2xl">
                Pipeline &amp; Outage Resilience Simulator
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted sm:text-sm">
                Configure an operational trigger and action, then inject a simulated email API outage to verify zero-data-loss persistence.
              </p>
            </div>

            <div>
              <label htmlFor="wf-trigger" className="block text-xs font-semibold text-ink-heading">
                1. Inbound Event Trigger
              </label>
              <select
                id="wf-trigger"
                value={wfTrigger}
                onChange={(e) => setWfTrigger(e.target.value as WorkflowTriggerId)}
                className={controlClasses}
              >
                <option value="new_lead">Inbound Website Enquiry Submitted</option>
                <option value="proposal_won">CRM Opportunity Marked &apos;Won&apos;</option>
                <option value="support_ticket">Client Support Message Received</option>
              </select>
            </div>

            <div>
              <label htmlFor="wf-action" className="block text-xs font-semibold text-ink-heading">
                2. Primary Automated Execution
              </label>
              <select
                id="wf-action"
                value={wfAction}
                onChange={(e) => setWfAction(e.target.value as WorkflowActionId)}
                className={controlClasses}
              >
                <option value="crm_and_brief">Create CRM Record + Pre-Call Brief</option>
                <option value="provision_onboarding">Provision Onboarding Checklist &amp; Tasks</option>
                <option value="triage_and_escalate">Match Approved SOP or Route Human Summary</option>
              </select>
            </div>

            <label
              htmlFor="wf-outage-toggle"
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                simulateOutage
                  ? "border-status-warning/50 bg-amber-500/10"
                  : "border-line bg-surface-muted"
              }`}
            >
              <input
                id="wf-outage-toggle"
                type="checkbox"
                checked={simulateOutage}
                onChange={(e) => setSimulateOutage(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-line-strong text-primary focus:ring-[var(--mt-ring-focus)]"
              />
              <span className="text-xs leading-relaxed text-ink-body">
                <strong className="block text-ink-heading">
                  Inject Simulated Email Provider Outage
                </strong>
                Test how Montolab commits records to PostgreSQL first with retry flags when downstream notification APIs fail.
              </span>
            </label>

            {/* Fragile Chain vs Montolab Comparison Card */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-line bg-surface p-3">
                <p className="font-mono text-[0.65rem] uppercase text-ink-muted">
                  Fragile Zap Chain
                </p>
                <p className="mt-1 font-bold text-ink-heading">
                  {simulateOutage ? "Step Fails · Lead Lost" : "Runs Without Audit Log"}
                </p>
              </div>
              <div className="rounded-xl border border-primary/30 bg-accent-subtle/50 p-3">
                <p className="font-mono text-[0.65rem] uppercase text-primary">
                  Montolab Pipeline
                </p>
                <p className="mt-1 font-bold text-ink-heading">
                  {simulateOutage ? "DB Saved · Queued Retry" : "Committed + Audited"}
                </p>
              </div>
            </div>

            <Button
              type="button"
              size="sm"
              onClick={() => setRunCount((c) => c + 1)}
              className="w-full sm:w-auto"
            >
              <Play className="h-3.5 w-3.5" />
              Execute Simulation Trace (Run #{runCount})
            </Button>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-line bg-surface-muted p-5 lg:col-span-7 sm:p-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-ink-heading">
                  Execution Trace · Run #{runCount}
                </span>
                <span className="font-mono text-xs text-primary">
                  Total Deterministic Latency: ~{totalWfLatency}ms · 0 Records Lost
                </span>
              </div>

              <ol className="mt-4 space-y-3">
                {wfSteps.map((step) => (
                  <li
                    key={step.stepNumber}
                    className="rounded-xl border border-line bg-surface p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-ink-heading">
                        0{step.stepNumber}. {step.nodeName}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[0.68rem] text-ink-muted">
                          {step.latencyMs}ms
                        </span>
                        <Badge
                          variant={step.status === "passed" ? "accent" : "outline"}
                        >
                          {step.status === "passed" ? "Committed" : "Safe Fallback Engaged"}
                        </Badge>
                      </div>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-body">{step.detail}</p>
                  </li>
                ))}
              </ol>

              {/* Inspectable Audit Payload */}
              <div className="mt-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[0.68rem] font-semibold uppercase tracking-wider text-ink-muted">
                    Idempotent Audit Log Payload
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(wfAuditJson, setCopiedAuditJson)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover"
                  >
                    {copiedAuditJson ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedAuditJson ? "Copied JSON" : "Copy JSON"}
                  </button>
                </div>
                <pre className="mt-1.5 overflow-x-auto rounded-control border border-line bg-surface p-3 font-mono text-[0.72rem] leading-relaxed text-ink-body">
                  {wfAuditJson}
                </pre>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <Button
                href={buildContactHref(
                  "workflow-automation",
                  `Simulated Workflow Architecture (Trigger: ${wfTrigger}, Action: ${wfAction}, Outage Resilience Tested: ${simulateOutage ? "Yes" : "Standard"}).`
                )}
                size="sm"
              >
                Scope Fault-Tolerant Workflow
                <ArrowRight className="h-4 w-4" />
              </Button>
              <span className="font-mono text-[0.68rem] text-ink-muted">
                Idempotency + dead-letter queue standard
              </span>
            </div>
          </div>
        </div>
  );
}
