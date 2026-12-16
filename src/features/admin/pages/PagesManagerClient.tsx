"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Brush,
  ExternalLink,
  FilePlus2,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { pageDesignHref, usesPageBuilder } from "@/features/admin/builder/builder-routes";
import type { PageDocument, SiteSettings } from "@/types/content";
import { NewPageDialog, type NewPageInput } from "@/features/admin/pages/NewPageDialog";
import { SearchResultPreview } from "@/features/admin/pages/SearchResultPreview";
import { PageIndexQuality } from "@/features/admin/pages/PageIndexQuality";
import {
  buildPageList,
  pageDetailsForm,
  pageDetailsPayload,
  type PageDetailsForm,
  type PageListRow,
} from "@/features/admin/pages/page-list";
import { buildCustomPageSections, buildPageNavItem } from "@/features/pages/custom-pages";
import { fetchLatestSettingsDraft } from "@/features/admin/site-settings/merge-settings";
import { useLivePublishCheck } from "@/features/admin/live-publish/use-live-publish-check";
import { LivePublishStatus } from "@/features/admin/live-publish/LivePublishStatus";
import { PublishedIndexingNotice } from "@/features/admin/seo/PublishedIndexingNotice";

interface PagesManagerClientProps {
  initialPages: PageDocument[];
  canPublish: boolean;
  canManageSettings: boolean;
  brand?: string;
}

type Banner = { type: "success" | "error"; text: string; editorSlug?: string } | null;

async function sendJson(url: string, method: string, body?: unknown) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: res.ok, json };
  } catch {
    return { ok: false, json: { error: "Network error — nothing was changed." } as Record<string, unknown> };
  } finally {
    clearTimeout(timer);
  }
}

const STATE_STYLES: Record<PageListRow["state"], string> = {
  default: "bg-surface-muted text-ink-muted",
  live: "bg-[color-mix(in_srgb,var(--mt-color-success)_15%,transparent)] text-status-success",
  "live-changes": "bg-[color-mix(in_srgb,var(--mt-color-warning)_15%,transparent)] text-status-warning",
  scheduled: "bg-[color-mix(in_srgb,var(--mt-color-primary)_10%,transparent)] text-primary",
  draft: "bg-surface-muted text-ink-body",
};

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink-heading focus:border-primary focus:outline-none";

function Counter({ value, max }: { value: string; max: number }) {
  const over = value.length > max;
  return (
    <span className={`text-[11px] ${over ? "text-status-warning" : "text-ink-muted"}`}>
      {value.length}/{max}
    </span>
  );
}

/**
 * Phase 35 — Admin → Pages: every page in one list. Create pages, edit the
 * title and SEO / meta tags, schedule, publish or unpublish — without opening
 * the theme editor ("Edit design" opens it for the page's sections).
 */
export function PagesManagerClient({
  initialPages,
  canPublish,
  canManageSettings,
  brand = "Montolab",
}: PagesManagerClientProps) {
  const [pages, setPages] = useState(initialPages);
  const [query, setQuery] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [editing, setEditing] = useState<{ row: PageListRow; form: PageDetailsForm } | null>(null);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<Banner>(null);
  // Phase 44 (C4/C5): "request indexing" steps + menu/footer link offer after a publish.
  const [publishedNotice, setPublishedNotice] = useState<{ path: string; slug: string; title: string } | null>(null);
  const liveCheck = useLivePublishCheck();

  const rows = useMemo(() => buildPageList(pages), [pages]);
  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.title.toLowerCase().includes(q) || r.path.toLowerCase().includes(q));
  }, [rows, query]);

  const openDetails = useCallback((row: PageListRow) => {
    setEditing({ row, form: pageDetailsForm(row) });
  }, []);

  // Deep links: /admin/pages?new=1 · /admin/pages?edit=about
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1" && canPublish) setNewOpen(true);
    const edit = params.get("edit");
    if (edit) {
      const row = buildPageList(initialPages).find((r) => r.slug === edit);
      if (row) openDetails(row);
    }
  }, [initialPages, canPublish, openDetails]);

  const storePage = (saved: PageDocument) =>
    setPages((prev) =>
      prev.some((p) => p.slug === saved.slug)
        ? prev.map((p) => (p.slug === saved.slug ? saved : p))
        : [...prev, saved]
    );

  async function runAction(row: PageListRow, action: "save" | "publish" | "unpublish", form?: PageDetailsForm) {
    if (busy) return;
    if (action === "unpublish" && !window.confirm(`Take "${row.title}" (${row.path}) offline?`)) return;
    setBusy(true);
    setBanner(null);
    setPublishedNotice(null);
    liveCheck.reset();
    const details = form ?? pageDetailsForm(row);
    const { ok, json } = await sendJson("/api/admin/pages", "PATCH", pageDetailsPayload(row.slug, details, action));
    setBusy(false);
    if (!ok || !json.page) {
      setBanner({ type: "error", text: String(json.error || "Could not update the page.") });
      return;
    }
    const saved = json.page as PageDocument;
    storePage(saved);
    setEditing(null);
    if (action === "save") {
      setBanner({ type: "success", text: `Saved “${saved.title}” as a draft. Publish to make it live.` });
      return;
    }
    if (action === "unpublish") {
      setBanner({ type: "success", text: `“${saved.title}” is offline now.` });
      void liveCheck.run([row.path]);
      return;
    }
    if (saved.status === "scheduled") {
      setBanner({ type: "success", text: `“${saved.title}” is scheduled — it goes live automatically at the chosen time.` });
      return;
    }
    setBanner({ type: "success", text: `Published “${saved.title}”.` });
    if (!saved.seo?.noIndex) setPublishedNotice({ path: row.path, slug: saved.slug, title: saved.title });
    void liveCheck.run([row.path]);
  }

  async function deletePage(row: PageListRow) {
    if (busy || row.kind !== "custom") return;
    if (!window.confirm(`Delete the page “${row.title}” (${row.path})? This cannot be undone.`)) return;
    setBusy(true);
    const { ok, json } = await sendJson(`/api/admin/pages?slug=${encodeURIComponent(row.slug)}`, "DELETE");
    setBusy(false);
    if (!ok) {
      setBanner({ type: "error", text: String(json.error || "Could not delete the page.") });
      return;
    }
    setPages((prev) => prev.filter((p) => p.slug !== row.slug));
    setBanner({ type: "success", text: `Deleted “${row.title}”. Menu links to it were removed.` });
  }

  async function createPage(input: NewPageInput): Promise<string | null> {
    const sections = buildCustomPageSections(input.slug, input.title, input.template, input.seoDescription);
    const { ok, json } = await sendJson("/api/admin/pages", "PUT", {
      slug: input.slug,
      title: input.title,
      sections,
      publish: false,
      seo: { seoTitle: input.seoTitle, seoDescription: input.seoDescription, noIndex: false },
    });
    if (!ok || !json.page) return String(json.error || "Could not create the page.");
    const created = json.page as PageDocument;
    storePage(created);

    let linkNote = "";
    if ((input.addToHeader || input.addToFooter) && canManageSettings) {
      const latest = await fetchLatestSettingsDraft();
      if (latest) {
        const next: SiteSettings = {
          ...latest,
          navigation: input.addToHeader
            ? [...latest.navigation, buildPageNavItem(created.slug, input.title, latest.navigation)]
            : latest.navigation,
          footerLinks: input.addToFooter
            ? {
                ...latest.footerLinks,
                company: [
                  ...latest.footerLinks.company,
                  buildPageNavItem(created.slug, input.title, latest.footerLinks.company),
                ],
              }
            : latest.footerLinks,
        };
        const saved = await sendJson("/api/admin/settings", "PUT", { ...next, publish: false });
        linkNote = saved.ok
          ? " Its menu link goes live when you publish the page."
          : " (The menu link could not be added — add it in the theme editor → Header.)";
      }
    }
    setNewOpen(false);
    setBanner({
      type: "success",
      text: `/${created.slug} created as a draft.${linkNote} Design it in the page builder, then Publish.`,
      editorSlug: created.slug,
    });
    return null;
  }

  const form = editing?.form;
  const setForm = (patch: Partial<PageDetailsForm>) =>
    setEditing((prev) => (prev ? { ...prev, form: { ...prev.form, ...patch } } : prev));

  return (
    <div className="space-y-4" data-testid="pages-manager">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="relative w-full max-w-sm">
          <span className="sr-only">Search pages</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages…"
            className={`${inputClass} pl-9`}
          />
        </label>
        {canPublish && (
          <button
            type="button"
            onClick={() => setNewOpen(true)}
            data-testid="new-page-button"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-button"
          >
            <FilePlus2 className="h-4 w-4" /> New page
          </button>
        )}
      </div>

      <LivePublishStatus
        status={liveCheck.status}
        onRetry={() => {
          if (liveCheck.status.phase === "done") void liveCheck.run([liveCheck.status.result.path], 0);
        }}
      />
      {publishedNotice && (
        <PublishedIndexingNotice
          path={publishedNotice.path}
          linkOfferSlug={publishedNotice.slug === "home" ? undefined : publishedNotice.slug}
          linkLabel={publishedNotice.title}
          onDismiss={() => setPublishedNotice(null)}
        />
      )}
      {banner && (
        <div
          role={banner.type === "error" ? "alert" : "status"}
          className={`flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2.5 text-sm ${
            banner.type === "error"
              ? "border-[color-mix(in_srgb,var(--mt-color-error)_40%,transparent)] bg-[color-mix(in_srgb,var(--mt-color-error)_10%,transparent)] text-ink-heading"
              : "border-line bg-surface-muted text-ink-heading"
          }`}
        >
          <span className="flex-1">{banner.text}</span>
          {banner.editorSlug && (
            <a
              href={pageDesignHref(banner.editorSlug)}
              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
            >
              <Brush className="h-3.5 w-3.5" /> {usesPageBuilder(banner.editorSlug) ? "Open in page builder" : "Open in theme editor"}
            </a>
          )}
          <button type="button" onClick={() => setBanner(null)} aria-label="Dismiss" className="text-ink-muted">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-line bg-surface-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-surface-muted text-xs text-ink-muted">
            <tr>
              <th className="px-4 py-2.5 font-medium">Page</th>
              <th className="hidden px-4 py-2.5 font-medium md:table-cell">Status</th>
              <th className="hidden px-4 py-2.5 font-medium lg:table-cell">SEO title</th>
              <th className="px-4 py-2.5 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => {
              const seo = row.doc?.draftSeo ?? row.doc?.seo;
              const needsPublish = row.state === "live-changes" || row.state === "draft";
              return (
                <tr key={row.slug} className="border-b border-line last:border-0" data-page-slug={row.slug}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink-heading">{row.title}</p>
                    <p className="font-mono text-xs text-ink-muted">
                      {row.path}
                      {row.kind === "custom" && " · created page"}
                    </p>
                    <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium md:hidden ${STATE_STYLES[row.state]}`}>
                      {row.stateLabel}
                    </span>
                  </td>
                  <td className="hidden px-4 py-3 md:table-cell">
                    <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${STATE_STYLES[row.state]}`}>
                      {row.stateLabel}
                    </span>
                    {row.doc?.updatedAt && (
                      <p className="mt-1 text-[11px] text-ink-muted">
                        Edited {new Date(row.doc.updatedAt).toLocaleString()}
                        {row.doc.updatedBy ? ` · ${row.doc.updatedBy}` : ""}
                      </p>
                    )}
                  </td>
                  <td className="hidden max-w-[260px] px-4 py-3 lg:table-cell">
                    <p className="truncate text-xs text-ink-body">
                      {seo?.seoTitle || <span className="text-ink-muted">Default title</span>}
                    </p>
                    {seo?.noIndex && <p className="text-[11px] text-status-warning">Hidden from Google (noindex)</p>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openDetails(row)}
                        className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-ink-heading hover:bg-surface-muted"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" /> Title &amp; SEO
                      </button>
                      <a
                        href={pageDesignHref(row.slug)}
                        data-testid="page-edit-design"
                        className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-ink-heading hover:bg-surface-muted"
                      >
                        <Brush className="h-3.5 w-3.5" /> Edit design
                      </a>
                      {canPublish && needsPublish && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void runAction(row, "publish")}
                          className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" /> Publish
                        </button>
                      )}
                      {canPublish && row.kind === "custom" && (row.state === "live" || row.state === "live-changes") && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void runAction(row, "unpublish")}
                          title="Take offline"
                          aria-label={`Unpublish ${row.title}`}
                          className="inline-flex items-center rounded-lg border border-line px-2 py-1.5 text-ink-muted hover:bg-surface-muted"
                        >
                          <Undo2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <a
                        href={row.path}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`View ${row.title}`}
                        className="inline-flex items-center rounded-lg border border-line px-2 py-1.5 text-ink-muted hover:bg-surface-muted"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      {canPublish && row.kind === "custom" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void deletePage(row)}
                          aria-label={`Delete ${row.title}`}
                          className="inline-flex items-center rounded-lg border border-[color-mix(in_srgb,var(--mt-color-error)_30%,transparent)] px-2 py-1.5 text-status-error hover:bg-[color-mix(in_srgb,var(--mt-color-error)_10%,transparent)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {visibleRows.length === 0 && <p className="p-6 text-center text-sm text-ink-muted">No pages match “{query}”.</p>}
      </div>

      {editing && form && (
        <div
          className="fixed inset-0 z-[70] flex justify-end bg-black/30"
          role="dialog"
          aria-modal="true"
          aria-label={`Title & SEO — ${editing.row.title}`}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) setEditing(null);
          }}
        >
          <form
            className="flex h-full w-full max-w-xl flex-col bg-surface-card shadow-xl"
            data-testid="page-details-panel"
            onSubmit={(e) => {
              e.preventDefault();
              void runAction(editing.row, "save", form);
            }}
          >
            <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <p className="text-xs text-ink-muted">Page title, SEO &amp; meta tags</p>
                <h2 className="text-lg font-semibold text-ink-heading">{editing.row.title}</h2>
                <p className="font-mono text-xs text-ink-muted">{editing.row.path}</p>
              </div>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close" className="text-ink-muted">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4" data-lenis-prevent="">
              <SearchResultPreview
                path={editing.row.path}
                title={form.seoTitle || form.title}
                description={form.seoDescription}
                brand={brand}
              />
              <PageIndexQuality row={editing.row} form={form} />
              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-heading">Page name (Admin &amp; menus)</span>
                <input className={inputClass} value={form.title} maxLength={140} onChange={(e) => setForm({ title: e.target.value })} />
              </label>
              <label className="block space-y-1">
                <span className="flex items-center justify-between text-xs font-medium text-ink-heading">
                  SEO title (browser tab &amp; Google) <Counter value={form.seoTitle} max={60} />
                </span>
                <input className={inputClass} value={form.seoTitle} maxLength={120} placeholder="Leave empty to use the default title" onChange={(e) => setForm({ seoTitle: e.target.value })} />
              </label>
              <label className="block space-y-1">
                <span className="flex items-center justify-between text-xs font-medium text-ink-heading">
                  Meta description <Counter value={form.seoDescription} max={160} />
                </span>
                <textarea className={`${inputClass} min-h-[84px]`} value={form.seoDescription} maxLength={240} onChange={(e) => setForm({ seoDescription: e.target.value })} />
              </label>
              <details className="rounded-lg border border-line px-3 py-2">
                <summary className="cursor-pointer text-xs font-semibold text-ink-heading">Social sharing &amp; advanced</summary>
                <div className="mt-3 space-y-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-ink-heading">Social title (Open Graph)</span>
                    <input className={inputClass} value={form.ogTitle} maxLength={120} onChange={(e) => setForm({ ogTitle: e.target.value })} />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-ink-heading">Social description</span>
                    <textarea className={`${inputClass} min-h-[64px]`} value={form.ogDescription} maxLength={240} onChange={(e) => setForm({ ogDescription: e.target.value })} />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-ink-heading">Social image URL</span>
                    <input className={inputClass} value={form.ogImageUrl} maxLength={300} placeholder="/og/… or https://…" onChange={(e) => setForm({ ogImageUrl: e.target.value })} />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-ink-heading">Canonical URL</span>
                    <input className={inputClass} value={form.canonicalUrl} maxLength={240} placeholder="Leave empty for this page’s own URL" onChange={(e) => setForm({ canonicalUrl: e.target.value })} />
                  </label>
                  <label className="flex items-center gap-2 text-xs text-ink-heading">
                    <input type="checkbox" checked={form.noIndex} onChange={(e) => setForm({ noIndex: e.target.checked })} />
                    Hide this page from Google (noindex)
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-ink-heading">Schedule publish (optional)</span>
                    <input type="datetime-local" className={inputClass} value={form.scheduledFor} onChange={(e) => setForm({ scheduledFor: e.target.value })} />
                  </label>
                </div>
              </details>
              <p className="text-[11px] text-ink-muted">
                “Publish” makes these details and the page’s latest design live. The design itself is edited in the theme editor.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">
              <button type="submit" disabled={busy} className="rounded-lg border border-line-strong px-3 py-2 text-sm font-medium text-ink-heading hover:bg-surface-muted disabled:opacity-50">
                Save draft
              </button>
              {canPublish && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction(editing.row, "publish", form)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                >
                  <Send className="h-4 w-4" /> {busy ? "Publishing…" : "Publish"}
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {newOpen && (
        <NewPageDialog
          existingSlugs={pages.map((p) => p.slug)}
          brand={brand}
          onCancel={() => setNewOpen(false)}
          onCreate={createPage}
        />
      )}
    </div>
  );
}
