"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Play, Radar } from "lucide-react";
import type { SitemapMonitorStatus } from "@/lib/seo/sitemap-monitor";

type Status = SitemapMonitorStatus & { canRun?: boolean };

function ago(days: number | null): string {
  if (days === null) return "never";
  if (days < 1 / 24) return "just now";
  if (days < 1) return `${Math.round(days * 24)} h ago`;
  return `${Math.floor(days)} day${Math.floor(days) === 1 ? "" : "s"} ago`;
}

/**
 * Phase 44 (C8) — Live site report: weekly sitemap monitor. Every URL in
 * /sitemap.xml must answer 200 (no redirect), be HTML, self-canonical and not
 * noindex. Warns when the last check is older than 7 days.
 */
export function SitemapMonitorPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/seo/sitemap-monitor", { cache: "no-store" }).catch(() => null);
    if (res?.ok) setStatus(await res.json());
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function runNow() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/seo/sitemap-monitor", { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) setError(String(json.error || "The check failed."));
      else setStatus(json);
    } catch {
      setError("Network problem — the check did not run.");
    } finally {
      setBusy(false);
    }
  }

  const latest = status?.record?.latest;
  const sitewide = latest ? [...latest.sitemap.findings, ...latest.robots.findings] : [];

  return (
    <section className="rounded-card border border-line bg-surface-card p-4 shadow-card sm:p-6" data-testid="sitemap-monitor">
      <div className="flex flex-col justify-between gap-3 border-b border-line pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink-heading">
            <Radar className="h-4 w-4 text-primary" /> Sitemap monitor
          </h2>
          <p className="text-xs text-ink-muted">
            Checks every URL in /sitemap.xml: HTTP 200 without redirect, self-canonical, not noindex. Runs weekly; read-only.
          </p>
        </div>
        {status?.canRun && (
          <button
            type="button"
            onClick={() => void runNow()}
            disabled={busy}
            data-testid="sitemap-monitor-run"
            className="inline-flex items-center gap-1.5 self-start rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />} {busy ? "Checking…" : "Run now"}
          </button>
        )}
      </div>

      {status?.stale && (
        <p className="mt-4 flex items-start gap-2 rounded-lg border border-[color-mix(in_srgb,var(--mt-color-warning)_45%,transparent)] bg-[color-mix(in_srgb,var(--mt-color-warning)_10%,transparent)] px-3 py-2 text-xs text-ink-heading" data-testid="sitemap-monitor-stale">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-warning" />
          {latest
            ? `Last check was ${ago(status.ageDays)} (more than ${status.staleAfterDays} days). Run it now, and check that the weekly job is set up (SITEMAP_MONITOR_SECRET on Netlify).`
            : "The sitemap has not been checked yet. Click “Run now”."}
        </p>
      )}
      {error && <p className="mt-3 text-xs text-status-error">{error}</p>}

      {latest && (
        <div className="mt-4 space-y-3 text-xs">
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-ink-body">
            <span>
              Last run: <strong className="text-ink-heading">{ago(status?.ageDays ?? null)}</strong> ({latest.trigger === "scheduled" ? "weekly job" : "manual"})
            </span>
            <span>
              URLs checked: <strong className="text-ink-heading">{latest.checked}</strong> of {latest.total}
              {!latest.complete && " — the next run continues"}
            </span>
            <span>
              Result:{" "}
              <strong className={latest.errorCount ? "text-status-error" : "text-status-success"} data-testid="sitemap-monitor-result">
                {latest.errorCount ? `${latest.errorCount} problem${latest.errorCount === 1 ? "" : "s"}` : "all good"}
              </strong>
              {latest.warningCount > 0 && ` · ${latest.warningCount} warning(s)`}
            </span>
          </div>
          {latest.errorCount === 0 && latest.warningCount === 0 ? (
            <p className="flex items-center gap-1.5 text-status-success">
              <CheckCircle2 className="h-3.5 w-3.5" /> Every checked URL is indexable.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {sitewide.map((f, i) => (
                <li key={`s${i}`} className="flex items-start gap-1.5">
                  <AlertTriangle className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${f.level === "error" ? "text-status-error" : "text-status-warning"}`} />
                  <span>{f.message}</span>
                </li>
              ))}
              {latest.problems.flatMap((p) =>
                p.findings.map((f, i) => (
                  <li key={`${p.url}${i}`} className="flex items-start gap-1.5">
                    <AlertTriangle className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${f.level === "error" ? "text-status-error" : "text-status-warning"}`} />
                    <span className="break-all">{f.message}</span>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
