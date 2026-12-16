"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Circle, ExternalLink, Loader2, Save } from "lucide-react";
import type { IndexingChecklistItem, IndexingChecklistState } from "@/lib/seo/search-console";

interface SearchConsoleState {
  siteUrl: string;
  sitemapUrl: string;
  indexNowConfigured: boolean;
  verification: { googleSiteVerification: string; bingSiteVerification: string };
  items: IndexingChecklistItem[];
  checklist: IndexingChecklistState;
}

const inputClass =
  "mt-1 block w-full rounded-lg border border-line bg-surface px-3 py-2 font-mono text-xs text-ink-heading focus:border-primary focus:outline-none";

async function send(body: unknown): Promise<{ ok: boolean; json: Record<string, unknown> }> {
  try {
    const res = await fetch("/api/admin/seo/search-console", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { ok: res.ok, json: (await res.json().catch(() => ({}))) as Record<string, unknown> };
  } catch {
    return { ok: false, json: { error: "Network error." } };
  }
}

/**
 * Phase 44 (C4) — Admin → SEO → Search Console: optional verification tokens
 * and the manual indexing checklist (verify domain, sitemap, inspect URLs, Bing).
 */
export function SearchConsolePanel() {
  const [state, setState] = useState<SearchConsoleState | null>(null);
  const [google, setGoogle] = useState("");
  const [bing, setBing] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const apply = useCallback((next: SearchConsoleState) => {
    setState(next);
    setGoogle(next.verification.googleSiteVerification);
    setBing(next.verification.bingSiteVerification);
  }, []);

  useEffect(() => {
    let alive = true;
    fetch("/api/admin/seo/search-console", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((json: SearchConsoleState) => alive && apply(json))
      .catch(() => alive && setMessage({ tone: "error", text: "Could not load the Search Console settings." }));
    return () => {
      alive = false;
    };
  }, [apply]);

  async function saveVerification() {
    setBusy("verification");
    setMessage(null);
    const { ok, json } = await send({ mode: "verification", googleSiteVerification: google, bingSiteVerification: bing });
    setBusy(null);
    if (!ok) return setMessage({ tone: "error", text: String(json.error || "Could not save.") });
    apply(json as unknown as SearchConsoleState);
    setMessage({ tone: "ok", text: "Saved. The meta tags are live on every page after the next page load." });
  }

  async function toggle(id: string, done: boolean) {
    setBusy(id);
    const { ok, json } = await send({ mode: "checklist", id, done });
    setBusy(null);
    if (!ok) return setMessage({ tone: "error", text: String(json.error || "Could not update the checklist.") });
    apply(json as unknown as SearchConsoleState);
  }

  if (!state) {
    return (
      <div className="rounded-2xl border border-line bg-surface-card p-6 text-sm text-ink-muted" data-testid="search-console-panel">
        {message ? message.text : <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</span>}
      </div>
    );
  }

  const doneCount = state.items.filter((i) => state.checklist.items[i.id]?.done).length;

  return (
    <div className="space-y-6" data-testid="search-console-panel">
      <section className="rounded-2xl border border-line bg-surface-card p-5 shadow-card">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-ink-heading">Indexing checklist</h2>
          <span className="text-xs font-medium text-ink-muted" data-testid="indexing-checklist-progress">
            {doneCount} of {state.items.length} done
          </span>
        </div>
        <p className="mt-1 text-xs text-ink-muted">
          Do these once after launch. Tick each step when it is done — the ticks are only a reminder for you.
        </p>
        <ol className="mt-4 space-y-3">
          {state.items.map((item) => {
            const done = state.checklist.items[item.id];
            return (
              <li key={item.id} className="rounded-xl border border-line bg-surface px-4 py-3" data-checklist-id={item.id}>
                <div className="flex flex-wrap items-start gap-3">
                  <button
                    type="button"
                    onClick={() => void toggle(item.id, !done?.done)}
                    disabled={busy === item.id}
                    aria-pressed={Boolean(done?.done)}
                    className="mt-0.5 text-primary disabled:opacity-60"
                    aria-label={done?.done ? `Mark “${item.title}” as not done` : `Mark “${item.title}” as done`}
                  >
                    {busy === item.id ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : done?.done ? (
                      <CheckCircle2 className="h-5 w-5 text-status-success" />
                    ) : (
                      <Circle className="h-5 w-5 text-ink-muted" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink-heading">{item.title}</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-ink-body">
                      {item.steps.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                    {done?.done && (
                      <p className="mt-1 text-[11px] text-ink-muted">
                        Done {done.at ? new Date(done.at).toLocaleDateString() : ""} {done.by ? `· ${done.by}` : ""}
                      </p>
                    )}
                  </div>
                  {item.link && (
                    <a href={item.link.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                      {item.link.label} <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-xs text-ink-muted">
          IndexNow (Bing, Yandex):{" "}
          <span className={state.indexNowConfigured ? "font-semibold text-status-success" : "font-semibold text-status-warning"}>
            {state.indexNowConfigured ? "on" : "off — set INDEXNOW_KEY on Netlify"}
          </span>
          . Sitemap: <a className="font-mono text-primary hover:underline" href={state.sitemapUrl} target="_blank" rel="noreferrer">{state.sitemapUrl}</a>
        </p>
      </section>

      <section className="rounded-2xl border border-line bg-surface-card p-5 shadow-card">
        <h2 className="text-base font-semibold text-ink-heading">Site verification meta tags (optional)</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Recommended: verify Google with a DNS TXT record (Domain property) — then leave these empty. Use them only for a
          URL-prefix property or Bing. Paste the token or the whole &lt;meta …&gt; tag.
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="block text-xs font-medium text-ink-muted">
            Google site verification
            <input value={google} onChange={(e) => setGoogle(e.target.value)} placeholder="e.g. AbC123…" className={inputClass} data-testid="google-verification-input" />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Bing (msvalidate.01)
            <input value={bing} onChange={(e) => setBing(e.target.value)} placeholder="e.g. 1A2B3C…" className={inputClass} />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void saveVerification()}
            disabled={busy === "verification"}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-60"
          >
            {busy === "verification" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save verification
          </button>
          {message && (
            <span role={message.tone === "error" ? "alert" : "status"} className={`text-xs ${message.tone === "error" ? "text-status-error" : "text-status-success"}`}>
              {message.text}
            </span>
          )}
        </div>
      </section>
    </div>
  );
}
