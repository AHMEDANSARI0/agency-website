"use client";

import React from "react";
import { CheckCircle2, CircleAlert, MinusCircle } from "lucide-react";
import type { IndexQualityReport } from "@/lib/seo/index-quality";

/**
 * Phase 44 (C6) — "Will be in sitemap" / "Indexable" plus the index-quality
 * warnings. Warnings never block publishing.
 */
export function IndexQualityPanel({ report, compact = false }: { report: IndexQualityReport; compact?: boolean }) {
  const pill = (ok: boolean) =>
    ok
      ? "border-[color-mix(in_srgb,var(--mt-color-success)_40%,transparent)] bg-[color-mix(in_srgb,var(--mt-color-success)_10%,transparent)]"
      : "border-[color-mix(in_srgb,var(--mt-color-warning)_45%,transparent)] bg-[color-mix(in_srgb,var(--mt-color-warning)_10%,transparent)]";
  return (
    <div className="space-y-3 rounded-lg border border-line bg-surface px-3 py-3 text-xs text-ink-heading" data-testid="index-quality-panel">
      <div className="flex flex-wrap gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold ${pill(report.willBeInSitemap.value)}`}
          title={report.willBeInSitemap.reason}
          data-testid="will-be-in-sitemap"
          data-value={report.willBeInSitemap.value ? "yes" : "no"}
        >
          {report.willBeInSitemap.value ? <CheckCircle2 className="h-3.5 w-3.5 text-status-success" /> : <MinusCircle className="h-3.5 w-3.5 text-status-warning" />}
          Will be in sitemap: {report.willBeInSitemap.value ? "yes" : "no"}
        </span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold ${pill(report.indexable.value)}`}
          title={report.indexable.reason}
          data-testid="indexable"
          data-value={report.indexable.value ? "yes" : "no"}
        >
          {report.indexable.value ? <CheckCircle2 className="h-3.5 w-3.5 text-status-success" /> : <MinusCircle className="h-3.5 w-3.5 text-status-warning" />}
          Indexable: {report.indexable.value ? "yes" : "no"}
        </span>
      </div>
      {!compact && (
        <p className="text-ink-muted">
          {report.willBeInSitemap.value ? report.indexable.reason : report.willBeInSitemap.reason}
        </p>
      )}
      {report.warnings.length === 0 ? (
        <p className="flex items-center gap-1.5 text-status-success">
          <CheckCircle2 className="h-3.5 w-3.5" /> No index-quality warnings ({report.wordCount} words).
        </p>
      ) : (
        <div>
          <p className="font-semibold">
            {report.warnings.length} warning{report.warnings.length === 1 ? "" : "s"} — you can still publish.
          </p>
          <ul className="mt-1.5 space-y-1.5">
            {report.warnings.map((w) => (
              <li key={w.id} className="flex items-start gap-1.5" data-warning-id={w.id}>
                <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-warning" />
                <span>
                  <span className="font-medium">{w.message}</span> <span className="text-ink-muted">{w.hint}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
