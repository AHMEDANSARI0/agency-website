"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Calculator,
  ClipboardCheck,
  Download,
  Filter,
  Info,
  MessageSquareText,
  RotateCcw,
  Workflow,
} from "lucide-react";
import {
  LEAD_DEMO_PRESETS,
  SUPPORT_SAMPLE_PROMPTS,
  buildWorkflowAuditPayload,
  calculateAutomationSavings,
  evaluateLeadQualification,
  evaluateReadinessAssessment,
  generateGroundedSupportReply,
  getSupportDomainPack,
  simulateWorkflowExecution,
  type DemoTabId,
  type LeadDemoInput,
  type ReadinessAnswers,
  type SupportDomainId,
  type SupportedCurrency,
  type WorkflowActionId,
  type WorkflowTriggerId,
} from "./engine";
import { LeadQualificationPanel } from "./panels/LeadQualificationPanel";
import { ReadinessAssessmentPanel } from "./panels/ReadinessAssessmentPanel";
import { SavingsCalculatorPanel } from "./panels/SavingsCalculatorPanel";
import { SupportGeneratorPanel } from "./panels/SupportGeneratorPanel";
import { WorkflowBuilderPanel } from "./panels/WorkflowBuilderPanel";

interface InteractiveDemosHubProps {
  initialTab?: DemoTabId;
}

const TABS: Array<{
  id: DemoTabId;
  step: string;
  label: string;
  shortLabel: string;
  summary: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "lead-qualification",
    step: "01",
    label: "Lead Qualification",
    shortLabel: "Lead Scoring",
    summary: "Fit scoring, SLA routing & pre-call brief",
    icon: Filter,
  },
  {
    id: "support-generator",
    step: "02",
    label: "AI Support Triage",
    shortLabel: "AI Support",
    summary: "SOP-grounded replies & human escalation",
    icon: MessageSquareText,
  },
  {
    id: "workflow-builder",
    step: "03",
    label: "Workflow Simulator",
    shortLabel: "Workflow",
    summary: "Atomic DB commit & API outage resilience",
    icon: Workflow,
  },
  {
    id: "savings-calculator",
    step: "04",
    label: "Savings Calculator",
    shortLabel: "Calculator",
    summary: "USD / GBP / CAD reclaimed capacity model",
    icon: Calculator,
  },
  {
    id: "readiness-assessment",
    step: "05",
    label: "Readiness Diagnostic",
    shortLabel: "Readiness",
    summary: "4-pillar maturity score & 3-week pilot plan",
    icon: ClipboardCheck,
  },
];

const DEFAULT_READINESS: ReadinessAnswers = {
  sopClarity: 2,
  dataTracking: 2,
  weeklyRepetitiveVolume: 3,
  humanOwnerAssigned: 2,
  primaryBottleneck: "leads",
};

export function InteractiveDemosHub({
  initialTab = "lead-qualification",
}: InteractiveDemosHubProps) {
  const [activeTab, setActiveTab] = useState<DemoTabId>(initialTab);
  const tabButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlTab = new URLSearchParams(window.location.search).get("tab");
      if (urlTab && TABS.some((t) => t.id === urlTab)) {
        setActiveTab(urlTab as DemoTabId);
        return;
      }
    }
    setActiveTab(initialTab);
  }, [initialTab]);

  // --- State 1: Lead Qualification ---
  const [leadInput, setLeadInput] = useState<LeadDemoInput>(LEAD_DEMO_PRESETS[0].data);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const leadResult = evaluateLeadQualification(leadInput);

  // --- State 2: AI Support Generator ---
  const [supportDomain, setSupportDomain] = useState<SupportDomainId>("advisory");
  const [supportQuery, setSupportQuery] = useState<string>(SUPPORT_SAMPLE_PROMPTS[0].question);
  const [showKnowledgeInspector, setShowKnowledgeInspector] = useState(true);
  const [copiedSupport, setCopiedSupport] = useState(false);
  const supportResult = generateGroundedSupportReply(supportDomain, supportQuery);
  const domainPack = getSupportDomainPack(supportDomain);

  // --- State 3: Workflow Builder ---
  const [wfTrigger, setWfTrigger] = useState<WorkflowTriggerId>("new_lead");
  const [wfAction, setWfAction] = useState<WorkflowActionId>("crm_and_brief");
  const [simulateOutage, setSimulateOutage] = useState(false);
  const [runCount, setRunCount] = useState(1);
  const [copiedAuditJson, setCopiedAuditJson] = useState(false);
  const wfSteps = simulateWorkflowExecution({
    trigger: wfTrigger,
    action: wfAction,
    simulateExternalEmailOutage: simulateOutage,
  });
  const wfAuditJson = buildWorkflowAuditPayload({
    trigger: wfTrigger,
    action: wfAction,
    simulateExternalEmailOutage: simulateOutage,
    runCount,
  });
  const totalWfLatency = wfSteps.reduce((acc, s) => acc + s.latencyMs, 0);

  // --- State 4: Savings Calculator ---
  const [currency, setCurrency] = useState<SupportedCurrency>("USD");
  const [teamCount, setTeamCount] = useState(5);
  const [weeklyManualHours, setWeeklyManualHours] = useState(6);
  const [hourlyCost, setHourlyCost] = useState(65);
  const [capturePercent, setCapturePercent] = useState(50);
  const [copiedSavings, setCopiedSavings] = useState(false);
  const savingsResult = calculateAutomationSavings({
    currency,
    teamMembersCount: teamCount,
    manualHoursPerPersonPerWeek: weeklyManualHours,
    hourlyCost,
    captureRatePercent: capturePercent,
  });
  const conservativeScenario = calculateAutomationSavings({
    currency,
    teamMembersCount: teamCount,
    manualHoursPerPersonPerWeek: weeklyManualHours,
    hourlyCost,
    captureRatePercent: 35,
  });
  const matureScenario = calculateAutomationSavings({
    currency,
    teamMembersCount: teamCount,
    manualHoursPerPersonPerWeek: weeklyManualHours,
    hourlyCost,
    captureRatePercent: 65,
  });

  // --- State 5: Readiness Assessment ---
  const [readiness, setReadiness] = useState<ReadinessAnswers>(DEFAULT_READINESS);
  const [copiedReadiness, setCopiedReadiness] = useState(false);
  const readinessResult = evaluateReadinessAssessment(readiness);

  const controlClasses =
    "mt-1.5 block w-full rounded-control border border-[var(--mt-border-input)] bg-surface-input px-3.5 py-2.5 text-sm text-ink-heading focus:border-primary focus:outline-none focus:ring-2 focus:ring-[var(--mt-ring-focus)]";

  function selectTab(nextTab: DemoTabId) {
    setActiveTab(nextTab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", nextTab);
      window.history.replaceState(null, "", url.toString());
    }
  }

  function handleTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    let targetIndex = -1;
    if (event.key === "ArrowRight") {
      targetIndex = (index + 1) % TABS.length;
    } else if (event.key === "ArrowLeft") {
      targetIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (event.key === "Home") {
      targetIndex = 0;
    } else if (event.key === "End") {
      targetIndex = TABS.length - 1;
    }
    if (targetIndex !== -1) {
      event.preventDefault();
      const next = TABS[targetIndex];
      if (next) {
        selectTab(next.id);
        tabButtonRefs.current[targetIndex]?.focus();
      }
    }
  }

  function resetCurrentTab() {
    if (activeTab === "lead-qualification") {
      setLeadInput({ ...LEAD_DEMO_PRESETS[0].data });
    } else if (activeTab === "support-generator") {
      setSupportDomain("advisory");
      setSupportQuery(SUPPORT_SAMPLE_PROMPTS[0].question);
    } else if (activeTab === "workflow-builder") {
      setWfTrigger("new_lead");
      setWfAction("crm_and_brief");
      setSimulateOutage(false);
      setRunCount(1);
    } else if (activeTab === "savings-calculator") {
      setCurrency("USD");
      setTeamCount(5);
      setWeeklyManualHours(6);
      setHourlyCost(65);
      setCapturePercent(50);
    } else if (activeTab === "readiness-assessment") {
      setReadiness({ ...DEFAULT_READINESS });
    }
  }

  function buildActiveDiagnosticText(): string {
    if (activeTab === "lead-qualification") {
      return leadResult.preCallBrief;
    }
    if (activeTab === "support-generator") {
      return [
        `[SIMULATED SUPPORT TRIAGE BRIEF]`,
        `Domain Pack: ${domainPack.name}`,
        `Decision Mode: ${supportResult.confidenceLabel}`,
        `Matched Rule: ${supportResult.matchedPolicyTitle}`,
        supportResult.guardrailTriggered ? `Guardrail Reason: ${supportResult.guardrailTriggered}` : null,
        `Draft Reply:\n${supportResult.customerDraftReply}`,
      ]
        .filter(Boolean)
        .join("\n");
    }
    if (activeTab === "workflow-builder") {
      return `[SIMULATED WORKFLOW EXECUTION TRACE]\n${wfAuditJson}`;
    }
    if (activeTab === "savings-calculator") {
      return [
        `[SIMULATED CAPACITY ESTIMATE — ${currency}]`,
        `Staff: ${teamCount} | Weekly Manual Hours/Person: ${weeklyManualHours} hrs | Blended Cost: ${savingsResult.currencySymbol}${hourlyCost}/hr`,
        `Automation Share: ${capturePercent}%`,
        `Monthly Reclaimed: ${savingsResult.monthlyHoursReclaimed} hrs (${savingsResult.currencySymbol}${savingsResult.monthlyValueReclaimed.toLocaleString()})`,
        `Annual Reclaimed: ${savingsResult.annualHoursReclaimed} hrs / ${savingsResult.annualWorkweeksReclaimed} workweeks (${savingsResult.currencySymbol}${savingsResult.annualValueReclaimed.toLocaleString()})`,
      ].join("\n");
    }
    return [
      `[SIMULATED AUTOMATION READINESS REPORT]`,
      `Readiness Score: ${readinessResult.score}/100 (${readinessResult.stageLabel})`,
      `Recommended Starting System: ${readinessResult.recommendedServiceName}`,
      `Summary: ${readinessResult.summary}`,
      `Action Steps:\n- ${readinessResult.actionChecklist.join("\n- ")}`,
    ].join("\n");
  }

  function downloadDiagnosticBrief() {
    const content = `${buildActiveDiagnosticText()}\n\nGenerated in Montolab Interactive Lab (Deterministic Simulation — Non-Binding Estimate)\n`;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `montolab-${activeTab}-brief.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function copyText(text: string, setter: (v: boolean) => void) {
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      setTimeout(() => setter(false), 1800);
    } catch {
      setter(false);
    }
  }

  const activeTabIndex = Math.max(
    0,
    TABS.findIndex((t) => t.id === activeTab)
  );
  const activeTabMeta = TABS[activeTabIndex] ?? TABS[0];

  const buildContactHref = (serviceSlugOrTitle: string, summaryContext: string) => {
    const params = new URLSearchParams({
      service: serviceSlugOrTitle,
      intent: "call",
      source: `demo_lab_${activeTab}`,
      context: summaryContext.slice(0, 420),
    });
    return `/contact?${params.toString()}`;
  };

  return (
    <div className="space-y-7">
      {/* Top Executive Lab Telemetry & Transparency Bar */}
      <div className="mt-card flex flex-col justify-between gap-4 border-primary/25 bg-accent-subtle/55 p-4 sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-start gap-3 sm:items-center">
          <div className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-primary text-primary-foreground sm:mt-0">
            <Info className="h-4 w-4" />
          </div>
          <p className="text-xs leading-relaxed text-ink-body">
            <strong className="text-ink-heading">Deterministic Simulation Console:</strong>{" "}
            All five tools execute locally in your browser using deterministic schemas and sample SOP packs (zero paid AI calls, zero data stored). Outputs are illustrative engineering previews.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={resetCurrentTab}
            className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-surface px-4 py-1.5 text-xs font-semibold text-ink-heading transition-colors hover:border-primary/40"
          >
            <RotateCcw className="h-3.5 w-3.5 text-ink-muted" />
            <span>Reset Inputs</span>
          </button>
          <button
            type="button"
            onClick={downloadDiagnosticBrief}
            className="inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-surface px-4 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-accent-subtle"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Brief (.txt)</span>
          </button>
        </div>
      </div>

      {/* Accessible 5-Tool Selector Deck */}
      <div
        role="tablist"
        aria-label="Montolab interactive demonstrations"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
      >
        {TABS.map((tab, idx) => {
          const Icon = tab.icon;
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabButtonRefs.current[idx] = el;
              }}
              id={`demo-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`demo-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => selectTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`flex flex-col items-start rounded-[20px] border p-4 text-left transition-all ${
                selected
                  ? "border-primary bg-[var(--mt-btn-primary-bg,var(--mt-color-primary))] text-primary-foreground shadow-sm"
                  : "border-line bg-surface-card text-ink-body shadow-sm hover:border-primary/40 hover:text-ink-heading"
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span
                  className={`font-mono text-[0.68rem] font-bold uppercase tracking-wider ${
                    selected ? "text-primary-foreground/85" : "text-primary"
                  }`}
                >
                  Tool {tab.step}
                </span>
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    selected ? "text-primary-foreground" : "text-primary"
                  }`}
                />
              </div>
              <span
                className={`mt-1.5 text-sm font-bold ${
                  selected ? "text-primary-foreground" : "text-ink-heading"
                }`}
              >
                {tab.label}
              </span>
              <span
                className={`mt-0.5 line-clamp-1 text-[0.7rem] ${
                  selected ? "text-primary-foreground/85" : "text-ink-muted"
                }`}
              >
                {tab.summary}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Tool Subheader Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-ink-muted">
        <span className="font-mono">
          Active Module: <strong className="text-ink-heading">Tool {activeTabMeta.step} of 05 · {activeTabMeta.label}</strong>
        </span>
        <span className="font-mono">Tip: Use ← / → arrow keys on tabs to switch modules</span>
      </div>


      {activeTab === "lead-qualification" && (
        <LeadQualificationPanel
          leadInput={leadInput}
          setLeadInput={setLeadInput}
          leadResult={leadResult}
          copiedBrief={copiedBrief}
          setCopiedBrief={setCopiedBrief}
          copyText={copyText}
          controlClasses={controlClasses}
          buildContactHref={buildContactHref}
        />
      )}

      {activeTab === "support-generator" && (
        <SupportGeneratorPanel
          supportDomain={supportDomain}
          setSupportDomain={setSupportDomain}
          supportQuery={supportQuery}
          setSupportQuery={setSupportQuery}
          showKnowledgeInspector={showKnowledgeInspector}
          setShowKnowledgeInspector={setShowKnowledgeInspector}
          copiedSupport={copiedSupport}
          setCopiedSupport={setCopiedSupport}
          supportResult={supportResult}
          domainPack={domainPack}
          copyText={copyText}
          controlClasses={controlClasses}
          buildContactHref={buildContactHref}
        />
      )}

      {activeTab === "workflow-builder" && (
        <WorkflowBuilderPanel
          wfTrigger={wfTrigger}
          setWfTrigger={setWfTrigger}
          wfAction={wfAction}
          setWfAction={setWfAction}
          simulateOutage={simulateOutage}
          setSimulateOutage={setSimulateOutage}
          runCount={runCount}
          setRunCount={setRunCount}
          copiedAuditJson={copiedAuditJson}
          setCopiedAuditJson={setCopiedAuditJson}
          wfSteps={wfSteps}
          wfAuditJson={wfAuditJson}
          totalWfLatency={totalWfLatency}
          copyText={copyText}
          controlClasses={controlClasses}
          buildContactHref={buildContactHref}
        />
      )}

      {activeTab === "savings-calculator" && (
        <SavingsCalculatorPanel
          currency={currency}
          setCurrency={setCurrency}
          teamCount={teamCount}
          setTeamCount={setTeamCount}
          weeklyManualHours={weeklyManualHours}
          setWeeklyManualHours={setWeeklyManualHours}
          hourlyCost={hourlyCost}
          setHourlyCost={setHourlyCost}
          capturePercent={capturePercent}
          setCapturePercent={setCapturePercent}
          copiedSavings={copiedSavings}
          setCopiedSavings={setCopiedSavings}
          savingsResult={savingsResult}
          conservativeScenario={conservativeScenario}
          matureScenario={matureScenario}
          copyText={copyText}
          buildActiveDiagnosticText={buildActiveDiagnosticText}
          buildContactHref={buildContactHref}
        />
      )}

      {activeTab === "readiness-assessment" && (
        <ReadinessAssessmentPanel
          readiness={readiness}
          setReadiness={setReadiness}
          copiedReadiness={copiedReadiness}
          setCopiedReadiness={setCopiedReadiness}
          readinessResult={readinessResult}
          copyText={copyText}
          buildActiveDiagnosticText={buildActiveDiagnosticText}
          controlClasses={controlClasses}
          buildContactHref={buildContactHref}
        />
      )}
    </div>
  );
}
