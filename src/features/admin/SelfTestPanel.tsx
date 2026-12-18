"use client";

import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Play, Wrench, XCircle } from "lucide-react";
import type { SelfTestCheck, SelfTestReport, SelfTestStatus } from "@/features/system/self-test";

function overallOf(checks: SelfTestCheck[]): SelfTestStatus {
  return checks.some((c) => c.status === "fail") ? "fail" : checks.some((c) => c.status === "warn") ? "warn" : "pass";
}

/**
 * Step 2 of the publishing check runs as its own request: the site applies a
 * cache refresh only after the request that asked for it has finished.
 */
async function finishPublishingCheck(report: SelfTestReport): Promise<SelfTestReport> {
  const previous = report.checks.find((c) => c.id === "publishing");
  let check: SelfTestCheck;
  try {
    const res = await fetch("/api/admin/system/self-test", {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ verifyProbe: report.pendingProbe, previous }),
    });
    const json = (await res.json().catch(() => ({}))) as { check?: SelfTestCheck };
    check = res.ok && json.check
      ? json.check
      : { id: "publishing", label: previous?.label ?? "Publishing", status: "fail", detail: `The unpublish check did not run (HTTP ${res.status}).`, fix: "Run the self-test again." };
  } catch {
    check = { id: "publishing", label: previous?.label ?? "Publishing", status: "fail", detail: "Network problem during the unpublish check.", fix: "Run the self-test again." };
  }
  const checks = report.checks.map((c) => (c.id === "publishing" ? check : c));
  return { ...report, checks, overall: overallOf(checks), pendingProbe: undefined };
}

const STATUS_META: Record<SelfTestStatus, { label: string; cls: string; Icon: typeof CheckCircle2 }> = {
  pass: { label: "PASS", cls: "text-status-success", Icon: CheckCircle2 },
  warn: { label: "WARN", cls: "text-status-warning", Icon: AlertTriangle },
  fail: { label: "FAIL", cls: "text-status-error", Icon: XCircle },
};

/**
 * Phase 47 — Admin → Diagnostics → "Builder & publishing self-test".
 * One click: database, uploads, publish → live → unpublish, sign-in secret,
 * site address, allowed hosts, optional keys, Admin API errors. PASS / WARN /
 * FAIL with a one-line fix each; secret values are never shown.
 */
export function SelfTestPanel({ canRun }: { canRun: boolean }) {
  const [report, setReport] = useState<SelfTestReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/system/self-test", { method: "POST", cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(String((json as { error?: string }).error || `The self-test did not run (HTTP ${res.status}).`));
        return;
      }
      const first = json as SelfTestReport;
      setReport(first);
      if (first.pendingProbe) setReport(await finishPublishingCheck(first));
    } catch {
      setError("Network problem — the self-test did not run.");
    } finally {
      setBusy(false);
    }
  }

  const counts = report
    ? (["pass", "warn", "fail"] as const).map((s) => `${report.checks.filter((c) => c.status === s).length} ${STATUS_META[s].label}`)
    : [];

  return (
    <section className="rounded-card border border-line bg-surface-card p-4 shadow-card sm:p-6" data-testid="builder-self-test">
      <div className="flex flex-col justify-between gap-3 border-b border-line pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink-heading">
            <Wrench className="h-4 w-4 text-primary" aria-hidden="true" /> Builder &amp; publishing self-test
          </h2>
          <p className="text-xs text-ink-muted">
            Checks saving, uploads, publishing and the keys they need. Creates a hidden test page and a test image, then deletes
            both. Secret values are never shown.
          </p>
        </div>
        {canRun ? (
          <button
            type="button"
            onClick={() => void run()}
            disabled={busy}
            data-testid="builder-self-test-run"
            className="inline-flex items-center gap-1.5 self-start rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
            {busy ? "Running…" : "Run self-test"}
          </button>
        ) : (
          <p className="text-xs text-ink-muted">Only a super admin can run it.</p>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 text-xs text-status-error">
          {error}
        </p>
      )}

      {report && (
        <div className="mt-4 space-y-3">
          <p className="text-xs text-ink-body" data-testid="builder-self-test-overall">
            Result:{" "}
            <strong className={STATUS_META[report.overall].cls}>{STATUS_META[report.overall].label}</strong> · {counts.join(" · ")} ·{" "}
            {new Date(report.ranAt).toLocaleString()}
          </p>
          <ul className="divide-y divide-line rounded-lg border border-line">
            {report.checks.map((c) => {
              const meta = STATUS_META[c.status];
              return (
                <li key={c.id} className="flex items-start gap-3 px-3 py-2.5 text-xs" data-self-test={c.id} data-status={c.status}>
                  <meta.Icon className={`mt-0.5 h-4 w-4 shrink-0 ${meta.cls}`} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink-heading">
                      <span className={`mr-1.5 font-mono ${meta.cls}`}>{meta.label}</span>
                      {c.label}
                    </p>
                    <p className="mt-0.5 text-ink-body">{c.detail}</p>
                    {c.fix && c.status !== "pass" && (
                      <p className="mt-0.5 text-ink-muted">
                        <strong className="text-ink-heading">Fix:</strong> {c.fix}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
