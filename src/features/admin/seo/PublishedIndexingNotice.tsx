"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Link2, Loader2, SearchCheck, X } from "lucide-react";
import { REQUEST_INDEXING_STEPS } from "@/lib/seo/search-console";

export interface PublishedIndexingNoticeProps {
  /** Public path of the page that was just published ("/about", "/blog/x"). */
  path: string;
  /** Offer "Add to main menu" / "Add to footer" for this page slug (pages only). */
  linkOfferSlug?: string;
  linkLabel?: string;
  onDismiss?: () => void;
}

interface LinkState {
  linked: { header: boolean; footer: boolean };
  canEditMenus: boolean;
}

/**
 * Phase 44 (C4 + C5) — shown after a page / article / service / case study is
 * published: the public URL with a copy button, the manual Search Console
 * "Request indexing" steps, and (pages only) menu / footer link checkboxes.
 */
export function PublishedIndexingNotice({ path, linkOfferSlug, linkLabel, onDismiss }: PublishedIndexingNoticeProps) {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const [links, setLinks] = useState<LinkState | null>(null);
  const [addHeader, setAddHeader] = useState(false);
  const [addFooter, setAddFooter] = useState(false);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkMessage, setLinkMessage] = useState<string | null>(null);

  useEffect(() => setOrigin(window.location.origin), []);

  useEffect(() => {
    if (!linkOfferSlug) return;
    let alive = true;
    fetch(`/api/admin/pages/links?slug=${encodeURIComponent(linkOfferSlug)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: LinkState | null) => {
        if (!alive || !json) return;
        setLinks(json);
        // Pre-tick the menu for a page that is not linked anywhere yet (Googlebot finds pages through links).
        if (!json.linked.header && !json.linked.footer) setAddHeader(true);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [linkOfferSlug]);

  const url = `${origin}${path === "/" ? "" : path}` || path;

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy this URL:", url);
    }
  }

  async function addLinks() {
    if (!linkOfferSlug) return;
    setLinkBusy(true);
    setLinkMessage(null);
    try {
      const res = await fetch("/api/admin/pages/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: linkOfferSlug, label: linkLabel, addToHeader: addHeader, addToFooter: addFooter }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLinkMessage(String(json.error || "Could not add the links."));
        return;
      }
      setLinks((prev) => (prev ? { ...prev, linked: json.linked } : prev));
      setLinkMessage("Links added — they are live now.");
    } finally {
      setLinkBusy(false);
    }
  }

  const unlinked = links && (!links.linked.header || !links.linked.footer);

  return (
    <div
      role="status"
      data-testid="published-indexing-notice"
      className="space-y-3 rounded-lg border border-line bg-surface-muted px-3 py-3 text-xs text-ink-heading"
    >
      <div className="flex flex-wrap items-center gap-2">
        <SearchCheck className="h-4 w-4 text-primary" />
        <span className="font-semibold">Published. Want Google to see it sooner?</span>
        <span className="flex-1" />
        {onDismiss && (
          <button type="button" onClick={onDismiss} aria-label="Dismiss" className="text-ink-muted">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 max-w-full truncate rounded bg-surface px-2 py-1 font-mono text-[11px]" data-testid="published-url">
          {url}
        </code>
        <button
          type="button"
          onClick={() => void copyUrl()}
          className="inline-flex items-center gap-1 rounded-md border border-line-strong bg-surface px-2 py-1 font-medium hover:bg-surface-muted"
        >
          {copied ? <Check className="h-3 w-3 text-status-success" /> : <Copy className="h-3 w-3" />} {copied ? "Copied" : "Copy URL"}
        </button>
        <a
          href="https://search.google.com/search-console/inspect"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          URL Inspection <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      <details>
        <summary className="cursor-pointer font-medium text-ink-body">How to request indexing (manual, optional)</summary>
        <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-ink-body">
          {REQUEST_INDEXING_STEPS.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </details>

      {linkOfferSlug && links && (
        <div className="rounded-md border border-line bg-surface px-3 py-2" data-testid="publish-link-offer">
          <p className="flex items-center gap-1.5 font-medium">
            <Link2 className="h-3.5 w-3.5 text-primary" /> Internal links (Google finds pages through links)
          </p>
          <p className="mt-1 text-ink-muted">
            Header menu: {links.linked.header ? "linked ✓" : "not linked"} · Footer: {links.linked.footer ? "linked ✓" : "not linked"}
          </p>
          {unlinked && links.canEditMenus && (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {!links.linked.header && (
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={addHeader} onChange={(e) => setAddHeader(e.target.checked)} /> Add to main menu
                </label>
              )}
              {!links.linked.footer && (
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={addFooter} onChange={(e) => setAddFooter(e.target.checked)} /> Add to footer
                </label>
              )}
              <button
                type="button"
                disabled={linkBusy || (!addHeader && !addFooter)}
                onClick={() => void addLinks()}
                className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 font-semibold text-primary-foreground disabled:opacity-50"
              >
                {linkBusy && <Loader2 className="h-3 w-3 animate-spin" />} Add links
              </button>
            </div>
          )}
          {linkMessage && <p className="mt-1 text-ink-muted">{linkMessage}</p>}
        </div>
      )}
    </div>
  );
}
