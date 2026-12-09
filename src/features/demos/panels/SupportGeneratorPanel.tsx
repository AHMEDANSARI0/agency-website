"use client";

import React from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  ESCALATION_TRIGGERS,
  SUPPORT_SAMPLE_PROMPTS,
  generateGroundedSupportReply,
  getSupportDomainPack,
  type SupportDomainId,
} from "../engine";

interface SupportGeneratorPanelProps {
  supportDomain: SupportDomainId;
  setSupportDomain: React.Dispatch<React.SetStateAction<SupportDomainId>>;
  supportQuery: string;
  setSupportQuery: React.Dispatch<React.SetStateAction<string>>;
  showKnowledgeInspector: boolean;
  setShowKnowledgeInspector: React.Dispatch<React.SetStateAction<boolean>>;
  copiedSupport: boolean;
  setCopiedSupport: (value: boolean) => void;
  supportResult: ReturnType<typeof generateGroundedSupportReply>;
  domainPack: ReturnType<typeof getSupportDomainPack>;
  copyText: (text: string, setter: (v: boolean) => void) => Promise<void>;
  controlClasses: string;
  buildContactHref: (serviceSlugOrTitle: string, summaryContext: string) => string;
}

export function SupportGeneratorPanel({
  supportDomain,
  setSupportDomain,
  supportQuery,
  setSupportQuery,
  showKnowledgeInspector,
  setShowKnowledgeInspector,
  copiedSupport,
  setCopiedSupport,
  supportResult,
  domainPack,
  copyText,
  controlClasses,
  buildContactHref,
}: SupportGeneratorPanelProps) {
  return (
        <div
          id="demo-panel-support-generator"
          role="tabpanel"
          aria-labelledby="demo-tab-support-generator"
          className="grid grid-cols-1 gap-6 rounded-card border border-[var(--mt-border-card)] bg-surface-card p-6 shadow-card lg:grid-cols-12 sm:p-8"
        >
          <div className="space-y-5 lg:col-span-6">
            <div>
              <Badge variant="accent">Tool 02 · Policy-Grounded AI Support</Badge>
              <h2 className="mt-2 text-xl font-bold text-ink-heading sm:text-2xl">
                Approved SOP Triage &amp; Human Escalation Guardrails
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted sm:text-sm">
                Test routine policy questions vs. sensitive discount, refund, legal, or out-of-scope prompts to see how Montolab prevents ungrounded guessing.
              </p>
            </div>

            <div>
              <span className="block font-mono text-[0.68rem] font-semibold uppercase tracking-wider text-ink-muted">
                Test Prompts (Routine vs. Guardrail Edge Cases)
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {SUPPORT_SAMPLE_PROMPTS.map((sample) => {
                  const active = supportQuery === sample.question;
                  return (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => {
                        setSupportDomain(sample.domain);
                        setSupportQuery(sample.question);
                      }}
                      className={`mt-button-pill rounded-full border px-3 py-1.5 text-xs font-semibold ${
                        active
                          ? "border-transparent bg-[var(--mt-button-primary-bg)] text-[color:var(--mt-button-primary-text)]"
                          : "border-line bg-surface-muted text-ink-heading"
                      }`}
                    >
                      {sample.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="support-domain" className="block text-xs font-semibold text-ink-heading">
                Active Approved Knowledge Pack
              </label>
              <select
                id="support-domain"
                value={supportDomain}
                onChange={(e) => setSupportDomain(e.target.value as SupportDomainId)}
                className={controlClasses}
              >
                <option value="advisory">B2B Advisory &amp; Tax Practice SOPs</option>
                <option value="agency">Boutique Digital &amp; Ops Agency Playbook</option>
                <option value="service_ops">Commercial Service Operator Manual</option>
              </select>
            </div>

            <div>
              <label htmlFor="support-msg" className="block text-xs font-semibold text-ink-heading">
                Incoming Client Message
              </label>
              <textarea
                id="support-msg"
                rows={3}
                value={supportQuery}
                onChange={(e) => setSupportQuery(e.target.value)}
                placeholder="Type a client question (try mentioning kickoff documents, weekly status, or 'discount' / 'liability')..."
                className={controlClasses}
              />
            </div>

            {/* Approved Knowledge Base & Guardrails Inspector */}
            <div className="rounded-xl border border-line bg-surface-muted/70 p-4">
              <button
                type="button"
                aria-expanded={showKnowledgeInspector}
                onClick={() => setShowKnowledgeInspector((prev) => !prev)}
                className="flex w-full items-center justify-between text-left text-xs font-bold text-ink-heading"
              >
                <span className="inline-flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-primary" />
                  <span>Inspect Active SOP Rules ({domainPack.entries.length}) &amp; Hard Escalation Triggers</span>
                </span>
                <span className="font-mono text-[0.68rem] text-primary">
                  {showKnowledgeInspector ? "Hide" : "Show"}
                </span>
              </button>

              {showKnowledgeInspector && (
                <div className="mt-3 space-y-3 border-t border-line pt-3 text-xs">
                  {domainPack.entries.map((entry) => (
                    <div key={entry.title} className="rounded-lg border border-line bg-surface p-3">
                      <p className="font-bold text-ink-heading">{entry.title}</p>
                      <p className="mt-1 text-ink-body">{entry.approvedAnswer}</p>
                    </div>
                  ))}
                  <div className="rounded-lg border border-amber-500/25 bg-surface p-3">
                    <p className="font-semibold text-ink-heading">
                      Mandatory Human Escalation Triggers:
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {ESCALATION_TRIGGERS.map((t) => (
                        <span
                          key={t.keyword}
                          className="rounded-full bg-surface-muted px-2.5 py-0.5 font-mono text-[0.68rem] font-semibold text-ink-heading"
                        >
                          &ldquo;{t.keyword}&rdquo;
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-line bg-surface-muted p-5 lg:col-span-6 sm:p-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
                <Badge
                  variant={
                    supportResult.mode === "grounded_auto_draft" ? "accent" : "outline"
                  }
                >
                  {supportResult.confidenceLabel}
                </Badge>
                <span className="font-mono text-xs text-ink-muted">
                  {supportResult.matchedPolicyTitle}
                </span>
              </div>

              {supportResult.mode === "grounded_auto_draft" ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-primary/25 bg-accent-subtle/50 p-3.5 text-xs text-ink-body">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>
                    <strong className="text-ink-heading">Verified SOP Match:</strong> Reply drafted strictly from your approved policy pack with zero invented promises.
                  </span>
                </div>
              ) : (
                <div className="flex items-start gap-2.5 rounded-xl border border-status-warning/40 bg-surface p-3.5 text-xs text-ink-body">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-status-warning" />
                  <span>
                    <strong className="text-ink-heading">Guardrail Engaged: </strong>
                    {supportResult.guardrailTriggered}
                  </span>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[0.7rem] font-semibold uppercase tracking-wider text-ink-muted">
                    Simulated Client Reply Draft
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(supportResult.customerDraftReply, setCopiedSupport)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover"
                  >
                    {copiedSupport ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedSupport ? "Copied" : "Copy Draft"}
                  </button>
                </div>
                <div className="mt-1.5 whitespace-pre-wrap rounded-control border border-line bg-surface p-4 text-sm leading-relaxed text-ink-body">
                  {supportResult.customerDraftReply}
                </div>
              </div>

              {supportResult.internalEscalationNote && (
                <div>
                  <span className="font-mono text-[0.7rem] font-semibold uppercase tracking-wider text-ink-muted">
                    Internal Team Escalation Dossier
                  </span>
                  <pre className="mt-1.5 overflow-x-auto whitespace-pre-wrap rounded-control border border-line bg-surface p-3.5 font-mono text-xs leading-relaxed text-ink-body">
                    {supportResult.internalEscalationNote}
                  </pre>
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <Button
                href={buildContactHref(
                  "ai-customer-support",
                  `Tested Policy-Grounded AI Support (${domainPack.name} — ${supportResult.confidenceLabel}). Looking to configure approved SOP triage with human escalation.`
                )}
                size="sm"
              >
                Scope Grounded Support System
                <ArrowRight className="h-4 w-4" />
              </Button>
              <span className="font-mono text-[0.68rem] text-ink-muted">
                Zero hallucinated policies
              </span>
            </div>
          </div>
        </div>
  );
}
