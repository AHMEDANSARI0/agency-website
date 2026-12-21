"use client";

// no-external.css = Puck styles without the cdn.puck.run font import (blocked by our CSP).
import "@puckeditor/core/no-external.css";
// Live-site section styles (the public layout imports these; the builder canvas needs them too).
import "@/styles/mt-inner-pages.css";
import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Puck, createUsePuck, type Data, type Viewports } from "@puckeditor/core";
import { ArrowLeft, ExternalLink, Loader2, Save, Send } from "lucide-react";
import type { PageDocument, PageSectionBlock, SiteSettings } from "@/types/content";
import type { HomeCollections } from "@/features/home/home-content";
import { SiteLinksDatalist } from "@/features/admin/pages/SiteLinksDatalist";
import { PublishedIndexingNotice } from "@/features/admin/seo/PublishedIndexingNotice";
import { LivePublishStatus } from "@/features/admin/live-publish/LivePublishStatus";
import { useLivePublishCheck } from "@/features/admin/live-publish/use-live-publish-check";
import { BuilderContextProvider } from "@/features/admin/builder/builder-context";
import { createBuilderConfig, SEO_TITLE_PROP } from "@/features/admin/builder/builder-config";
import { sectionLabels } from "@/features/admin/builder/builder-sections";
import {
  puckDataToSections,
  sectionsFingerprint,
  sectionsToPuckData,
  validateBuilderSections,
  type BuilderPageKind,
} from "@/features/admin/builder/puck-data";
import {
  builderPageDoc,
  innerPuckDataToSections,
  innerSectionsToPuckData,
  normalizeInnerContent,
  type InnerBuilderDefaults,
} from "@/features/admin/builder/inner-puck-data";
import { INNER_PAGE_RENDERERS } from "@/features/inner-pages/registry";
import { findSampleTextSections, contentBlockLiveGap, type SampleTextFinding } from "@/features/admin/builder/sample-check";
import { SampleTextDialog } from "@/features/admin/builder/SampleTextDialog";
import { OUTLINE_GAP_CSS, useBuilderA11y } from "@/features/admin/builder/builder-a11y";
import { blockContactInfo, isEmptyRichTextSection } from "@/features/content-blocks/content-blocks";
import type { InnerPageData, InnerPageParts } from "@/features/inner-pages/inner-page-types";
import type { InnerBuilderSlug } from "@/features/inner-pages/inner-page-slugs";

export interface BuilderPageOption {
  slug: string;
  title: string;
}

export interface PageBuilderShellProps {
  kind: BuilderPageKind;
  slug: string;
  pageId?: string;
  pageTitle: string;
  pagePath: string;
  /** Where "View page" opens (the preview URL while a custom page is unpublished). */
  viewPath: string;
  initialSections: PageSectionBlock[];
  settings: SiteSettings;
  collections: HomeCollections;
  canPublish: boolean;
  /** The saved draft differs from what is live. */
  hasUnpublishedDraft: boolean;
  pages: BuilderPageOption[];
  siteLinks: { href: string; label: string }[];
  /** Phase 37: built-in inner pages — the template's defaults and listed collections. */
  inner?: { defaults: InnerBuilderDefaults; data: InnerPageData };
  /** Phase 48: the browser-tab title (saved draft title, or "" = standard) and the standard title. */
  seo?: { title: string; defaultTitle: string };
}

/** Phase 48: the tab title to save — "" while it equals the standard title (keeps following it). */
export function seoTitleToSave(value: unknown, defaultTitle: string): string {
  const text = typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, 120) : "";
  return text === defaultTitle.trim() ? "" : text;
}

const usePuckStore = createUsePuck();

/** Phase 37: keeps an inner page's fixed items in place after a drag. */
function InnerOrderGuard() {
  const content = usePuckStore((s) => s.appState.data.content);
  const dispatch = usePuckStore((s) => s.dispatch);
  useEffect(() => {
    const next = normalizeInnerContent(content);
    if (next) dispatch({ type: "setData", data: { content: next }, recordHistory: false });
  }, [content, dispatch]);
  return null;
}

/**
 * Sections to save + the inner page rendered from the current edits. The
 * header text under the title may follow the content (legal pages), so the
 * template is rendered once to know its current default.
 */
function innerState(
  data: Data,
  previous: PageSectionBlock[],
  inner: NonNullable<PageBuilderShellProps["inner"]>,
  settings: SiteSettings,
  pageTitle: string
): { sections: PageSectionBlock[]; parts: InnerPageParts } {
  const { defaults } = inner;
  const render = INNER_PAGE_RENDERERS[defaults.slug as InnerBuilderSlug];
  const draft = innerPuckDataToSections(data, previous, defaults, defaults.headerDescription);
  const parts = render({ settings, pageDoc: builderPageDoc(defaults.slug, pageTitle, draft), data: inner.data });
  const current = String(parts.header.description ?? "");
  const sections =
    current === defaults.headerDescription ? draft : innerPuckDataToSections(data, previous, defaults, current);
  return { sections, parts };
}

const VIEWPORTS: Viewports = [
  { width: 390, height: "auto", icon: "Smartphone", label: "Mobile" },
  { width: 820, height: "auto", icon: "Tablet", label: "Tablet" },
  { width: 1280, height: "auto", icon: "Monitor", label: "Desktop" },
];

const IFRAME = { enabled: true, waitForStyles: true, syncHostStyles: true };

type Banner = { tone: "success" | "error"; text: string } | null;

interface ActionState {
  dirty: boolean;
  busy: null | "draft" | "publish";
  draftAhead: boolean;
}

/** Tiny store so Puck's header buttons follow the shell without re-creating overrides. */
function createActionStore(initial: ActionState) {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(next: ActionState) {
      if (next.dirty === state.dirty && next.busy === state.busy && next.draftAhead === state.draftAhead) return;
      state = next;
      listeners.forEach((l) => l());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
type ActionStore = ReturnType<typeof createActionStore>;

const BTN =
  "inline-flex h-9 shrink-0 items-center whitespace-nowrap gap-1.5 rounded-lg px-3 text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";

/**
 * Phase 36 — the Puck drag-and-drop page builder. Left: add sections (drag
 * in) and the page outline (drag to reorder). Centre: the real page, live.
 * Right: the selected section's settings. Saves through the same pages API as
 * before (draft or publish), then confirms the publish reached the live site.
 */
export function PageBuilderShell(props: PageBuilderShellProps) {
  // Puck copies <html> attributes into its canvas iframe when it mounts. The
  // site's pre-paint motion flags would hide scroll-reveal / wave text there
  // (no motion runtime in the builder), so clear them before Puck mounts.
  useState(() => {
    if (typeof document !== "undefined") {
      delete document.documentElement.dataset.motion;
    }
    return true;
  });
  const { kind, slug, pageTitle, pagePath, viewPath, canPublish } = props;
  const inner = kind === "inner" ? props.inner : undefined;
  const config = useMemo(
    () =>
      createBuilderConfig(
        kind,
        inner ? { slug: inner.defaults.slug, headerVariant: inner.defaults.headerVariant } : undefined
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the config must never be re-created while editing
    [kind]
  );
  const labels = useMemo(() => sectionLabels(kind), [kind]);
  const initialData = useMemo<Data>(
    () => {
      const d = inner
        ? innerSectionsToPuckData(props.initialSections, inner.defaults)
        : sectionsToPuckData(props.initialSections);
      // Phase 48: the Page settings open with the tab title visitors see.
      const seoTitle = props.seo ? props.seo.title || props.seo.defaultTitle : "";
      return { ...d, root: { ...d.root, props: { ...(d.root?.props ?? {}), [SEO_TITLE_PROP]: seoTitle } } };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial data only
    [props.initialSections]
  );

  const storedRef = useRef<PageSectionBlock[]>(props.initialSections);
  const pageIdRef = useRef<string | undefined>(props.pageId);
  const [data, setData] = useState<Data>(initialData);
  const toState = useCallback(
    (d: Data, previous: PageSectionBlock[]) =>
      inner
        ? innerState(d, previous, inner, props.settings, pageTitle)
        : { sections: puckDataToSections(d, previous, labels), parts: undefined },
    [inner, props.settings, pageTitle, labels]
  );
  const { sections, parts: innerParts } = useMemo(() => toState(data, storedRef.current), [data, toState]);
  const [baseline, setBaseline] = useState(() =>
    sectionsFingerprint(toState(initialData, props.initialSections).sections)
  );
  const seoDefault = props.seo?.defaultTitle ?? "";
  const seoTitle = seoTitleToSave((data.root?.props as Record<string, unknown> | undefined)?.[SEO_TITLE_PROP], seoDefault);
  const [seoBaseline, setSeoBaseline] = useState(() => seoTitleToSave(props.seo?.title ?? "", seoDefault));
  const seoRef = useRef(seoTitle);
  seoRef.current = seoTitle;
  const dirty = sectionsFingerprint(sections) !== baseline || seoTitle !== seoBaseline;
  const [draftAhead, setDraftAhead] = useState(props.hasUnpublishedDraft);
  const [busy, setBusy] = useState<null | "draft" | "publish">(null);
  const [banner, setBanner] = useState<Banner>(null);
  // Phase 44 (C4/C5): request-indexing steps + menu/footer link offer after a publish.
  const [showIndexingNotice, setShowIndexingNotice] = useState(false);
  const liveCheck = useLivePublishCheck();

  const live = useMemo(
    () => ({
      innerParts,
    }),
    [innerParts]
  );
  const preview = useMemo(
    () => ({
      kind,
      slug,
      pageTitle,
      settings: props.settings,
      collections: props.collections,
      innerDefaults: inner?.defaults,
    }),
    [kind, slug, pageTitle, props.settings, props.collections, inner]
  );
  const contextValue = useMemo(() => ({ preview, live }), [preview, live]);

  const onChange = useCallback((next: Data) => setData(next), []);

  const sectionsRef = useRef(sections);
  sectionsRef.current = sections;

  // Phase 47: "Hidden on live site: add …" notes in the Outline + accessible names for Puck's icon buttons.
  const outlineGaps = useMemo(() => {
    const contact = blockContactInfo(props.settings);
    const gaps: Record<string, string> = {};
    // Section ids are the Puck item ids (= the Outline rows' data-puck-layer-tree-id).
    for (const s of sections) {
      if (s.type === "content_block") {
        const gap = contentBlockLiveGap(s.config, { title: s.title, subtitle: s.subtitle }, contact);
        if (gap) gaps[s.id] = gap;
      } else if (s.type === "rich_text" && isEmptyRichTextSection(s)) {
        gaps[s.id] = "Hidden on live site: write a heading or some text";
      }
    }
    for (const f of findSampleTextSections(sections, labels)) {
      gaps[f.id] = "Sample text: replace it (hidden on live site until then)";
    }
    return gaps;
  }, [sections, props.settings, labels]);
  useBuilderA11y(outlineGaps);

  // Phase 47: blocking confirm when blocks still contain sample text.
  const [sampleConfirm, setSampleConfirm] = useState<{
    findings: SampleTextFinding[];
    publish: boolean;
    resolve: (ok: boolean) => void;
  } | null>(null);
  const confirmSampleText = useCallback(
    (findings: SampleTextFinding[], publish: boolean) =>
      new Promise<boolean>((resolve) => setSampleConfirm({ findings, publish, resolve })),
    []
  );

  const save = useCallback(
    async (publish: boolean) => {
      const current = sectionsRef.current;
      const problem = validateBuilderSections(current);
      if (problem) {
        setBanner({ tone: "error", text: problem });
        return;
      }
      const samples = findSampleTextSections(current, labels);
      if (samples.length > 0 && !(await confirmSampleText(samples, publish))) {
        setBanner({ tone: "error", text: "Not saved — replace the sample text first (it is listed in the Outline)." });
        return;
      }
      setBusy(publish ? "publish" : "draft");
      setBanner(null);
      setShowIndexingNotice(false);
      liveCheck.reset();
      try {
        const res = await fetch("/api/admin/pages", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: pageIdRef.current,
            slug,
            sections: current,
            publish,
            ...(props.seo ? { seo: { seoTitle: seoRef.current } } : {}),
          }),
        });
        const json = (await res.json().catch(() => ({}))) as { error?: string; page?: PageDocument };
        if (!res.ok || !json.page) {
          setBanner({ tone: "error", text: json.error || "Couldn’t save. Your changes are still here — try again." });
          return;
        }
        storedRef.current = json.page.draftSections;
        pageIdRef.current = json.page.id;
        setBaseline(sectionsFingerprint(current));
        setSeoBaseline(seoRef.current);
        // A saved draft is always ahead of the live page — also for a page that was
        // never published yet (Phase 47: Publish stayed disabled after "Save draft").
        setDraftAhead(!publish);
        if (publish) {
          setBanner({
            tone: "success",
            text: json.page.status === "scheduled" ? "Published — goes live at the scheduled time." : "Published.",
          });
          if (json.page.status !== "scheduled") {
            void liveCheck.run([pagePath]);
            if (!json.page.seo?.noIndex) setShowIndexingNotice(true);
          }
        } else {
          setBanner({ tone: "success", text: "Draft saved. Visitors still see the published version." });
        }
      } catch {
        setBanner({ tone: "error", text: "Network problem — nothing was saved. Your changes are still here." });
      } finally {
        setBusy(null);
      }
    },
    [slug, pagePath, liveCheck, labels, confirmSampleText, props.seo]
  );

  // Ctrl/Cmd+S = save draft.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!busy) void save(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, save]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const [actionStore] = useState(() => createActionStore({ dirty, busy, draftAhead }));
  useEffect(() => {
    actionStore.set({ dirty, busy, draftAhead });
  }, [actionStore, dirty, busy, draftAhead]);

  const saveRef = useRef(save);
  saveRef.current = save;
  const overrides = useMemo(
    () => ({
      headerActions: () => (
        <>
          {kind === "inner" && <InnerOrderGuard />}
          <BuilderHeaderActions
            store={actionStore}
            canPublish={canPublish}
            viewPath={viewPath}
            onSave={(publish) => saveRef.current(publish)}
          />
        </>
      ),
    }),
    [actionStore, canPublish, viewPath, kind]
  );

  const switchPage = (next: string) => {
    if (next === slug) return;
    if (dirty && !window.confirm("You have unsaved changes. Leave without saving?")) return;
    window.location.href = `/admin/builder?page=${encodeURIComponent(next)}`;
  };

  return (
    <div className="flex h-dvh flex-col bg-[#F1F1F1]" data-testid="page-builder" data-builder-kind={kind}>
      <div className="flex min-h-11 flex-wrap items-center gap-2 border-b border-[#E3E3E3] bg-white px-3 py-1.5 text-[13px] text-[#303030]">
        <Link
          href="/admin/pages"
          onClick={(e) => {
            if (dirty && !window.confirm("You have unsaved changes. Leave without saving?")) e.preventDefault();
          }}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-[#303030] hover:bg-[#F1F1F1]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Pages
        </Link>
        <span className="text-[#B5B5B5]">/</span>
        <label className="inline-flex items-center gap-1.5">
          <span className="sr-only">Page</span>
          <select
            value={slug}
            onChange={(e) => switchPage(e.target.value)}
            data-testid="builder-page-switch"
            className="h-8 rounded-md border border-[#DCDEE3] bg-white px-2 text-[13px] font-semibold"
          >
            {props.pages.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.title}
              </option>
            ))}
          </select>
        </label>
        <span className="hidden text-[12px] text-[#6B7280] md:inline">
          {kind === "inner"
            ? "Click a part of the page to edit it · drag text blocks in from the left and move them in the outline"
            : "Drag sections in from the left · drag in the outline to reorder · click a section to edit it"}
        </span>
        <span className="ml-auto" />
        <LivePublishStatus
          status={liveCheck.status}
          onRetry={() => {
            if (liveCheck.status.phase === "done") void liveCheck.run([liveCheck.status.result.path], 0);
          }}
          className="py-1"
        />
        {banner && (
          <span
            role={banner.tone === "error" ? "alert" : "status"}
            data-testid="builder-banner"
            data-tone={banner.tone}
            className={`rounded-md px-2.5 py-1 text-[12px] font-medium ${
              banner.tone === "error" ? "bg-[#FDECEC] text-[#9B1C1C]" : "bg-[#E8F5EE] text-[#1E6B43]"
            }`}
          >
            {banner.text}
          </span>
        )}
      </div>
      {showIndexingNotice && (
        <div className="border-b border-[#E5E7EB] bg-white px-4 py-2">
          <PublishedIndexingNotice
            path={pagePath}
            linkOfferSlug={slug}
            linkLabel={pageTitle}
            onDismiss={() => setShowIndexingNotice(false)}
          />
        </div>
      )}
      <div className="min-h-0 flex-1" data-testid="builder-puck">
        <BuilderContextProvider value={contextValue}>
          <Puck
            config={config}
            data={initialData}
            onChange={onChange}
            overrides={overrides}
            viewports={VIEWPORTS}
            iframe={IFRAME}
            headerTitle={pageTitle}
            headerPath={pagePath}
            height="100%"
          />
        </BuilderContextProvider>
      </div>
      <SiteLinksDatalist links={props.siteLinks} />
      <style dangerouslySetInnerHTML={{ __html: OUTLINE_GAP_CSS }} />
      {sampleConfirm && (
        <SampleTextDialog
          findings={sampleConfirm.findings}
          publish={sampleConfirm.publish}
          onCancel={() => {
            sampleConfirm.resolve(false);
            setSampleConfirm(null);
          }}
          onConfirm={() => {
            sampleConfirm.resolve(true);
            setSampleConfirm(null);
          }}
        />
      )}
    </div>
  );
}

function BuilderHeaderActions({
  store,
  canPublish,
  viewPath,
  onSave,
}: {
  store: ActionStore;
  canPublish: boolean;
  viewPath: string;
  onSave: (publish: boolean) => Promise<void>;
}) {
  const { dirty, busy, draftAhead } = useSyncExternalStore(store.subscribe, store.get, store.get);
  return (
    <div className="flex items-center gap-2" data-testid="builder-actions">
      <span
        data-testid="builder-save-state"
        data-state={dirty ? "dirty" : draftAhead ? "draft" : "saved"}
        className="hidden whitespace-nowrap text-[12px] text-[#6B7280] xl:inline"
      >
        {dirty ? "Unsaved changes" : draftAhead ? "Draft not published" : "All changes saved"}
      </span>
      <a
        href={viewPath}
        target="_blank"
        rel="noreferrer"
        className={`${BTN} border border-[#DCDEE3] bg-white text-[#303030] hover:bg-[#F6F6F7]`}
      >
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> View page
      </a>
      <button
        type="button"
        data-testid="builder-save-draft"
        disabled={busy !== null || !dirty}
        onClick={() => void onSave(false)}
        className={`${BTN} border border-[#DCDEE3] bg-white text-[#303030] hover:bg-[#F6F6F7]`}
      >
        {busy === "draft" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" aria-hidden="true" />}
        Save draft
      </button>
      {canPublish && (
        <button
          type="button"
          data-testid="builder-publish"
          disabled={busy !== null || (!dirty && !draftAhead)}
          onClick={() => void onSave(true)}
          className={`${BTN} bg-[#303030] text-white hover:bg-[#1A1A1A]`}
        >
          {busy === "publish" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" aria-hidden="true" />}
          Publish
        </button>
      )}
    </div>
  );
}
