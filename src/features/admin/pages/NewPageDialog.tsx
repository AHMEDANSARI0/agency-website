"use client";

import React, { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import {
  CUSTOM_PAGE_TEMPLATES,
  slugifyPageName,
  validateNewPageSlug,
  type CustomPageTemplate,
} from "@/features/pages/custom-pages";
import { SearchResultPreview } from "@/features/admin/pages/SearchResultPreview";

export interface NewPageInput {
  title: string;
  slug: string;
  template: CustomPageTemplate;
  seoTitle: string;
  seoDescription: string;
  addToHeader: boolean;
  addToFooter: boolean;
}

interface NewPageDialogProps {
  existingSlugs: string[];
  brand?: string;
  onCancel: () => void;
  /** Resolves to an error message, or null when the page was created. */
  onCreate: (input: NewPageInput) => Promise<string | null>;
}

const label = "block text-[12px] font-semibold text-[#303030]";
const field =
  "mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-2 text-[13px] text-[#303030] focus:border-[#005BD3] focus:outline-none";

/** "Add page" in the theme editor: name, URL, starting layout, Google title/description, menus. */
export function NewPageDialog({ existingSlugs, brand = "Montolab", onCancel, onCreate }: NewPageDialogProps) {
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [template, setTemplate] = useState<CustomPageTemplate>("projects");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [addToHeader, setAddToHeader] = useState(true);
  const [addToFooter, setAddToFooter] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  const effectiveSlug = slugEdited ? slug : slugifyPageName(title);
  const slugError = effectiveSlug ? validateNewPageSlug(effectiveSlug, existingSlugs) : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = !title.trim() ? "Enter a page name." : validateNewPageSlug(effectiveSlug, existingSlugs);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    const result = await onCreate({
      title: title.trim(),
      slug: effectiveSlug,
      template,
      seoTitle: seoTitle.trim(),
      seoDescription: seoDescription.trim(),
      addToHeader,
      addToFooter,
    });
    setBusy(false);
    if (result) setError(result);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add a new page"
      data-testid="new-page-dialog"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-3 sm:p-6"
    >
      <form
        onSubmit={submit}
        className="flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex items-center border-b border-[#E3E3E3] px-5 py-3.5">
          <h2 className="text-[15px] font-semibold text-[#303030]">Add a new page</h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="ml-auto rounded-lg p-1.5 text-[#616161] hover:bg-[#F1F1F1]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto p-5 md:grid-cols-2" data-lenis-prevent="">
          <div className="space-y-4">
            <label className="block">
              <span className={label}>Page name</span>
              <input
                autoFocus
                value={title}
                maxLength={80}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Projects"
                className={field}
              />
            </label>
            <label className="block">
              <span className={label}>Page URL</span>
              <span className="mt-1 flex items-center rounded-lg border border-[#D4D4D4] bg-white focus-within:border-[#005BD3]">
                <span className="pl-3 text-[13px] text-[#8A8A8A]">/</span>
                <input
                  value={effectiveSlug}
                  onChange={(e) => {
                    setSlugEdited(true);
                    setSlug(slugifyPageName(e.target.value));
                  }}
                  placeholder="projects"
                  aria-invalid={Boolean(slugError)}
                  className="w-full rounded-lg bg-transparent px-1 py-2 text-[13px] text-[#303030] focus:outline-none"
                />
              </span>
              {slugError && <span className="mt-1 block text-[12px] text-[#B42318]">{slugError}</span>}
            </label>
            <label className="block">
              <span className={label}>Start with</span>
              <select value={template} onChange={(e) => setTemplate(e.target.value as CustomPageTemplate)} className={field}>
                {CUSTOM_PAGE_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label} — {t.hint}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="space-y-2">
              <legend className={label}>Show a link to this page in</legend>
              <label className="flex items-center gap-2 text-[13px] text-[#303030]">
                <input type="checkbox" checked={addToHeader} onChange={(e) => setAddToHeader(e.target.checked)} />
                Header menu
              </label>
              <label className="flex items-center gap-2 text-[13px] text-[#303030]">
                <input type="checkbox" checked={addToFooter} onChange={(e) => setAddToFooter(e.target.checked)} />
                Footer (Company column)
              </label>
            </fieldset>
          </div>

          <div className="space-y-4">
            <label className="block">
              <span className={label}>Search engine title</span>
              <input
                value={seoTitle}
                maxLength={120}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder={title || "Projects"}
                className={field}
              />
            </label>
            <label className="block">
              <span className={label}>Meta description</span>
              <textarea
                rows={3}
                value={seoDescription}
                maxLength={240}
                onChange={(e) => setSeoDescription(e.target.value)}
                placeholder="AI automation projects Montolab built for service teams: lead routing, support agents and CRM workflows."
                className={field}
              />
            </label>
            <SearchResultPreview
              path={`/${effectiveSlug}`}
              title={seoTitle || title}
              description={seoDescription}
              brand={brand}
            />
          </div>
        </div>

        <footer className="flex items-center gap-2 border-t border-[#E3E3E3] px-5 py-3">
          {error && (
            <p role="alert" className="text-[12px] text-[#B42318]">
              {error}
            </p>
          )}
          <p className="hidden text-[12px] text-[#616161] sm:block">{!error && "Saved as a draft — Publish to make it live."}</p>
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-[#D4D4D4] px-3.5 py-1.5 text-[13px] font-medium text-[#303030] hover:bg-[#F7F7F7]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#303030] px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-[#1A1A1A] disabled:opacity-50"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Create page
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
}
