"use client";

import React from "react";
import { CheckCircle2, ExternalLink, Loader2, RefreshCw, TriangleAlert } from "lucide-react";
import type { LiveCheckStatus } from "@/features/admin/live-publish/use-live-publish-check";

interface LivePublishStatusProps {
  status: LiveCheckStatus;
  onRetry: () => void;
  className?: string;
}

/** Small banner: "Checking live site…" → "Live ✓" / "Refresh live site". */
export function LivePublishStatus({ status, onRetry, className = "" }: LivePublishStatusProps) {
  if (status.phase === "idle") return null;
  const checking = status.phase === "checking";
  const live = status.phase === "done" && status.result.state === "live";
  const path = status.phase === "done" ? status.result.path : null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="live-publish-status"
      data-state={checking ? "checking" : status.phase === "done" ? status.result.state : "idle"}
      className={`flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
        live
          ? "border-[color-mix(in_srgb,var(--mt-color-success)_40%,transparent)] bg-[color-mix(in_srgb,var(--mt-color-success)_10%,transparent)] text-ink-heading"
          : checking
            ? "border-line bg-surface-muted text-ink-heading"
            : "border-[color-mix(in_srgb,var(--mt-color-warning)_45%,transparent)] bg-[color-mix(in_srgb,var(--mt-color-warning)_10%,transparent)] text-ink-heading"
      } ${className}`}
    >
      {checking ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
      ) : live ? (
        <CheckCircle2 className="h-3.5 w-3.5 text-status-success" />
      ) : (
        <TriangleAlert className="h-3.5 w-3.5 text-status-warning" />
      )}
      <span className="min-w-0 flex-1">{status.message}</span>
      {path && (
        <a
          href={path}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          View <ExternalLink className="h-3 w-3" />
        </a>
      )}
      {status.phase === "done" && !live && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1 rounded-md border border-line-strong bg-surface px-2 py-1 font-medium hover:bg-surface-muted"
        >
          <RefreshCw className="h-3 w-3" /> Refresh live site
        </button>
      )}
    </div>
  );
}
