"use client";

import React, { useState } from "react";
import { CheckCircle2, Globe, Loader2 } from "lucide-react";
import { requestLiveRefresh } from "@/features/admin/live-publish/live-publish-check";

type RefreshState = "idle" | "working" | "done" | "error";

/**
 * Phase 38: the website keeps pages cached for a day (fast for visitors). Every
 * Admin save already refreshes them; this button is for changes made outside
 * the Admin (for example directly in the database): it empties the whole site
 * cache at once.
 */
export function RefreshLiveSiteButton() {
  const [state, setState] = useState<RefreshState>("idle");

  const run = async () => {
    if (state === "working") return;
    setState("working");
    const serverNow = await requestLiveRefresh(["/"]);
    setState(serverNow === null ? "error" : "done");
    window.setTimeout(() => setState("idle"), 6000);
  };

  const label =
    state === "working"
      ? "Refreshing…"
      : state === "done"
        ? "Live site refreshed"
        : state === "error"
          ? "Failed — try again"
          : "Refresh live site";

  return (
    <button
      type="button"
      onClick={() => void run()}
      disabled={state === "working"}
      data-testid="refresh-live-site"
      title="Clears the website cache so visitors get the newest content (Admin saves do this automatically)."
      className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2 py-1 font-medium text-ink-muted hover:text-ink-heading disabled:opacity-50"
    >
      {state === "working" ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : state === "done" ? (
        <CheckCircle2 className="h-3.5 w-3.5 text-status-success" />
      ) : (
        <Globe className="h-3.5 w-3.5" />
      )}
      <span aria-live="polite">{label}</span>
    </button>
  );
}
