"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { pageDesignHref, usesPageBuilder } from "@/features/admin/builder/builder-routes";
import { guardBuilderSelection } from "@/features/admin/theme-editor/builder-guard";
import type { PageDocument, PageSectionBlock, PageSectionType, SiteSettings } from "@/types/content";
import { normalizeHeroCanvasConfig } from "@/types/hero-canvas";
import { createSectionOperations } from "@/features/admin/page-builder/section-operations";
import type { StudioFeedback, StudioViewport } from "@/features/admin/page-builder/studio-routes";
import { isTypingTarget, readPageState } from "@/features/admin/theme-editor/editor-page-state";
import { useEditorHistory } from "@/features/admin/theme-editor/editor-history";
import {
  applyToolbarAction,
  buildLayerTree,
  addSection,
  isRemovedSection,
  removeChildBlock,
  moveSection,
  removeSectionAt,
  sectionLayerLabel,
  type EditorSelection,
  type SectionToolbarAction,
} from "@/features/admin/theme-editor/layer-tree";
import { ThemeEditorCanvas } from "@/features/admin/theme-editor/ThemeEditorCanvas";
import { ThemeEditorTopBar } from "@/features/admin/theme-editor/ThemeEditorTopBar";
import { ThemeInspector, type PageMetaState } from "@/features/admin/theme-editor/ThemeInspector";
import { ThemeLayerTree } from "@/features/admin/theme-editor/ThemeLayerTree";
import { saveThemeEditorChanges } from "@/features/admin/theme-editor/theme-editor-save";
import {
  adminHrefForPageTarget,
  pageContentTarget,
  slugFromPathname,
  type EditorArea,
  type EditorRailTab,
  type EditorWorkspace,
} from "@/features/admin/theme-editor/editor-targets";
import { ThemeEditorRail } from "@/features/admin/theme-editor/ThemeEditorRail";
import { useDraftTheme } from "@/features/admin/theme-editor/use-draft-theme";
import { useEditorRoutes } from "@/features/admin/theme-editor/use-page-manager";
import { useLivePublishCheck } from "@/features/admin/live-publish/use-live-publish-check";
import { LivePublishStatus } from "@/features/admin/live-publish/LivePublishStatus";
import { SiteLinksDatalist } from "@/features/admin/pages/SiteLinksDatalist";
import {
  customPagePreviewPath,
  isCustomPageSlug,
} from "@/features/pages/custom-pages";
import { ThemeGlobalNav } from "@/features/admin/theme-editor/ThemeGlobalNav";
import { NEURAL_ADD_OPTIONS, addNeuralBlock, editorAddableTypes, homeFrameOverride, isHomeDesignSlug } from "@/features/admin/theme-editor/editor-page-rules";
import { HomeDesignSwitcher } from "@/features/admin/theme-editor/HomeDesignSwitcher";
import { NEURAL_HOME_SLUG, resolveHomeVariant } from "@/features/home-neural/neural-blocks";
import {
  ThemeEditorWorkspace,
  type ThemeEditorGlobalData,
} from "@/features/admin/theme-editor/ThemeEditorWorkspace";

interface ThemeEditorClientProps {
  /** Page opened first (`/admin/editor?page=about`), default home. */
  initialSlug?: string;
  initialPages: PageDocument[];
  initialSettings: SiteSettings | null;
  settingsDraftPending: boolean;
  canPublish: boolean;
  globalData?: ThemeEditorGlobalData;
  initialArea?: EditorArea | null;
}

const EMPTY_GLOBAL_DATA: ThemeEditorGlobalData = {
  theme: null,
  presets: [],
  cardMotion: null,
};

/** Toast with an optional link (e.g. "Manage services in Admin"). */
type EditorFeedback = StudioFeedback & { href?: string; hrefLabel?: string };

interface EditorDoc {
  sections: PageSectionBlock[];
  settings: SiteSettings | null;
}

type MobilePane = "sections" | "preview" | "settings";

/**
 * Shopify-style theme editor: layer tree (left) → live storefront canvas
 * (center) → full settings for the selection (right), with undo/redo.
 */
export function ThemeEditorClient({
  initialSlug = "home",
  initialPages,
  initialSettings,
  settingsDraftPending,
  canPublish,
  globalData = EMPTY_GLOBAL_DATA,
  initialArea = null,
}: ThemeEditorClientProps) {
  const initialState = useMemo(
    () => readPageState(initialPages, initialSlug),
    [initialPages, initialSlug]
  );

  const [pages, setPages] = useState(initialPages);
  const [slug, setSlug] = useState(initialSlug);
  const history = useEditorHistory<EditorDoc>({
    sections: initialState.sections,
    settings: initialSettings,
  });
  const { sections, settings } = history.present;
  const updateDoc = history.update;

  /** Read-only here: title & SEO are edited in Admin → Pages. */
  const [meta, setMeta] = useState<PageMetaState>(initialState.meta);
  const [baseline, setBaseline] = useState(() => ({
    sections: JSON.stringify(initialState.sections),
    settings: JSON.stringify(initialSettings),
  }));
  /** Settings as last loaded/saved — only fields changed since then are saved. */
  const settingsBaselineRef = useRef<SiteSettings | null>(initialSettings);
  const liveCheck = useLivePublishCheck();
  const [settingsPending, setSettingsPending] = useState(settingsDraftPending);

  const [rawSelection, setSelection] = useState<EditorSelection>(() =>
    initialState.sections[0] ? { kind: "section", id: initialState.sections[0].id } : { kind: "none" }
  );
  const sectionsInBuilder = usesPageBuilder(slug); // Phase 37: sections are edited in the page builder
  const selection = guardBuilderSelection(rawSelection, sectionsInBuilder);
  const [viewport, setViewport] = useState<StudioViewport>("desktop");
  const [pane, setPane] = useState<MobilePane>("preview");
  const { preview: draftTheme, refresh: refreshDraftTheme } = useDraftTheme(globalData.theme);
  const [rail, setRail] = useState<EditorRailTab>(initialArea?.rail ?? "sections");
  const [workspace, setWorkspace] = useState<EditorWorkspace | null>(
    initialArea?.workspace ?? null
  );
  const [dragMode, setDragMode] = useState(false);
  const [frameNonce, setFrameNonce] = useState(0);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<EditorFeedback | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  /** Section to scroll the canvas to on the next sync (e.g. one just added). */
  const pendingScrollRef = useRef<string | null>(null);

  const isCustomPage = isCustomPageSlug(slug);
  /** Owner-created pages remove sections for real, like the home page. */
  const layoutSlug = isCustomPage || isHomeDesignSlug(slug) ? "home" : slug;
  const [liveHome, setLiveHome] = useState(() => resolveHomeVariant(initialSettings));
  const pageManager = useEditorRoutes(pages);
  const route = useMemo(
    () =>
      pageManager.routes.find((r) => r.slug === slug) ?? {
        slug,
        label: `/${slug}`,
        path: `/${slug}`,
      },
    [slug, pageManager.routes]
  );
  const activePage = pages.find((p) => p.slug === slug) ?? null;

  const pageDirty = JSON.stringify(sections) !== baseline.sections;
  const settingsDirty = JSON.stringify(settings) !== baseline.settings;
  const isDirty = pageDirty || settingsDirty;

  const setSections = useCallback<React.Dispatch<React.SetStateAction<PageSectionBlock[]>>>(
    (action) =>
      updateDoc((prev) => ({
        ...prev,
        sections: typeof action === "function" ? action(prev.sections) : action,
      })),
    [updateDoc]
  );
  const setSettings = useCallback(
    (next: SiteSettings) => updateDoc((prev) => ({ ...prev, settings: next })),
    [updateDoc]
  );

  const selectSectionId = useCallback<React.Dispatch<React.SetStateAction<string | null>>>(
    (action) =>
      setSelection((prev) => {
        const current = prev.kind === "section" ? prev.id : null;
        const id = typeof action === "function" ? action(current) : action;
        return id ? { kind: "section", id } : { kind: "none" };
      }),
    []
  );

  const noop = () => undefined;
  const { updateHeroCanvas, updateSectionField, toggleVisibility } =
    createSectionOperations({
      sections,
      setSections,
      setSelectedSectionId: selectSectionId,
      setIsDirty: noop,
      setFeedback,
      setShowAddDrawer: noop,
      addSectionType: "rich_text",
      selectedSlug: slug,
    });

  const selectedSectionId = selection.kind === "section" ? selection.id : null;
  const selectedGlobal =
    selection.kind === "header" || selection.kind === "footer" ? selection.kind : null;

  const postSync = useCallback(
    (scrollToSectionId?: string | null) => {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      win.postMessage(
        {
          type: "MONTOLAB_VE_SYNC",
          sections,
          selectedSectionId,
          selectedGlobal,
          scrollToSectionId: scrollToSectionId ?? null,
          canvasPositionDragMode: dragMode,
          showSectionToolbar: true, sectionEditing: !sectionsInBuilder,
          sectionLabels: Object.fromEntries(
            sections.map((s) => [s.id, sectionLayerLabel(s, slug)])
          ),
          sectionToolbarMode: isHomeDesignSlug(slug) ? "full" : "basic",
        },
        window.location.origin
      );
      if (draftTheme) {
        win.postMessage({ type: "MONTOLAB_THEME_PREVIEW", ...draftTheme }, window.location.origin);
      }
      if (settings) {
        win.postMessage(
          {
            type: "MONTOLAB_NAVBAR_PREVIEW",
            navbarSettings: {
              navbarStyle: settings.navbarStyle,
              navigation: settings.navigation,
              primaryCtaHref: settings.primaryCtaHref,
              primaryCtaLabel: settings.primaryCtaLabel,
              footerLinks: settings.footerLinks,
            },
            footerSettings: settings,
          },
          window.location.origin
        );
      }
    },
    [sections, selectedSectionId, selectedGlobal, dragMode, settings, slug, draftTheme, sectionsInBuilder]
  );

  useEffect(() => {
    if (!ready) return;
    postSync(pendingScrollRef.current);
    pendingScrollRef.current = null;
  }, [ready, postSync]);

  const openWorkspace = useCallback((next: EditorWorkspace) => {
    setWorkspace(next);
    setRail("theme");
    setPane("preview");
  }, []);

  const closeWorkspace = useCallback(() => {
    if (workspace?.kind === "theme") void refreshDraftTheme();
    setWorkspace(null);
    setReady(false);
    setFrameNonce((n) => n + 1);
  }, [workspace, refreshDraftTheme]);

  /**
   * One click on an inner page's body: its content (services, blog posts, …)
   * is managed in the Admin sidebar, so point there; the hero stays editable here.
   */
  const openPageContent = useCallback(
    (pageSlug: string) => {
      const target = pageContentTarget(pageSlug);
      const hero = sections.find((s) => s.type === "hero");
      setRail("sections");
      setSelection(hero ? { kind: "section", id: hero.id } : { kind: "page" });
      setPane("settings");
      if (target) {
        setFeedback({
          type: "success",
          message:
            target.kind === "settings"
              ? "Pricing tiers are managed in Admin → Site settings."
              : `This list comes from Admin → ${target.label}.`,
          href: adminHrefForPageTarget(target),
          hrefLabel: "Open in Admin",
        });
      }
    },
    [sections]
  );

  const runToolbarAction = useCallback(
    (sectionId: string, action: SectionToolbarAction) => {
      const result = applyToolbarAction(sections, sectionId, action, layoutSlug);
      if (result.sections !== sections) setSections(result.sections);
      selectSectionId(result.selectedId);
    },
    [sections, setSections, selectSectionId, layoutSlug]
  );

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const data = e.data as {
        type?: string;
        sectionId?: string;
        sectionType?: string;
        pathname?: string;
        element?: string;
        action?: SectionToolbarAction;
        offsetX?: number;
        offsetY?: number;
      } | null;
      if (!data?.type) return;
      if (data.type === "MONTOLAB_VE_READY") {
        setReady(true);
        postSync();
      } else if (data.type === "MONTOLAB_VE_SECTION_CLICKED" && data.sectionId && !sectionsInBuilder) {
        const hit =
          sections.find((s) => s.id === data.sectionId) ??
          sections.find((s) => s.type === data.sectionType);
        if (hit) {
          setRail("sections");
          setSelection({ kind: "section", id: hit.id });
          setPane("settings");
        }
      } else if (
        data.type === "MONTOLAB_VE_GLOBAL_CLICKED" &&
        (data.element === "header" || data.element === "footer") &&
        settings
      ) {
        setSelection({ kind: data.element });
        setPane("settings");
      } else if (data.type === "MONTOLAB_VE_CONTENT_CLICKED") {
        openPageContent(slugFromPathname(data.pathname ?? route.path));
      } else if (data.type === "MONTOLAB_VE_SECTION_ACTION" && data.sectionId && data.action) {
        runToolbarAction(data.sectionId, data.action);
      } else if (
        data.type === "MONTOLAB_VE_GLOBE_DRAGGED" &&
        typeof data.offsetX === "number" &&
        typeof data.offsetY === "number"
      ) {
        updateHeroCanvas({ globeOffsetX: data.offsetX, globeOffsetY: data.offsetY });
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [postSync, runToolbarAction, settings, updateHeroCanvas, sections, openPageContent, route.path, sectionsInBuilder]);

  const handleSave = useCallback(
    async (publish: boolean) => {
      if (saving) return;
      setSaving(true);
      setFeedback(null);
      liveCheck.reset();
      const result = await saveThemeEditorChanges({
        publish,
        page: {
          id: activePage?.id,
          slug,
          sections,
          include: pageDirty || publish,
        },
        settings:
          settings && (settingsDirty || (publish && settingsPending))
            ? settings
            : null,
        settingsBaseline: settingsBaselineRef.current,
      });
      setSaving(false);
      if (result.page) {
        const saved = result.page;
        setPages((prev) =>
          prev.some((p) => p.slug === saved.slug)
            ? prev.map((p) => (p.slug === saved.slug ? saved : p))
            : [...prev, saved]
        );
      }
      if (result.ok) {
        setBaseline({
          sections: JSON.stringify(sections),
          settings: JSON.stringify(settings),
        });
        if (result.settingsSaved) {
          setSettingsPending(!publish);
          settingsBaselineRef.current = settings;
        }
        if (isCustomPage && !publish) {
          setReady(false);
          setFrameNonce((n) => n + 1);
        }
      }
      setFeedback({ type: result.ok ? "success" : "error", message: result.message });
      if (result.ok && publish) {
        // Confirm on the real live site, then reload the canvas (reloading right
        // away could re-render the page before every server sees the new data).
        const livePath = isCustomPage ? `/${slug}` : route.path.startsWith("/page-preview") ? "/" : route.path;
        void liveCheck.run([livePath]).then(() => {
          setFeedback(null);
          setReady(false);
          setFrameNonce((n) => n + 1);
        });
      }
    },
    [saving, activePage?.id, slug, sections, pageDirty, settings, settingsDirty, settingsPending, isCustomPage, liveCheck, route.path]
  );

  useEffect(() => {
    // The editor is a fixed, full-window app: only its panels scroll.
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === "s") {
        e.preventDefault();
        if (isDirty) void handleSave(false);
        return;
      }
      if (isTypingTarget(e.target)) return;
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        history.undo();
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        e.preventDefault();
        history.redo();
      }
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isDirty) return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [handleSave, history, isDirty]);

  const selectPage = (nextSlug: string) => {
    if (nextSlug === slug) return;
    if (pageDirty && !window.confirm("You have unsaved changes on this page. Discard them?")) return;
    const next = readPageState(pages, nextSlug);
    setSlug(nextSlug);
    history.reset({ sections: next.sections, settings });
    setMeta(next.meta);
    setBaseline((prev) => ({ ...prev, sections: JSON.stringify(next.sections) }));
    setSelection(next.sections[0] ? { kind: "section", id: next.sections[0].id } : { kind: "none" });
    setReady(false);
    setFeedback(null);
  };

  const select = (next: EditorSelection) => {
    if (workspace) closeWorkspace();
    setSelection(next);
    if (next.kind === "section") postSync(next.id);
    if (next.kind !== "none") setPane("settings");
  };

  const addableTypes: PageSectionType[] = useMemo(
    () => editorAddableTypes(slug, isCustomPage, sections),
    [slug, sections, isCustomPage]
  );

  const nodes = useMemo(() => buildLayerTree(sections, slug), [sections, slug]);
  const heroCanvasConfig = useMemo(
    () => normalizeHeroCanvasConfig(sections.find((s) => s.type === "hero")?.config?.heroCanvas),
    [sections]
  );

  const removeAt = (index: number) => {
    const next = removeSectionAt(sections, index, layoutSlug);
    if (next === sections) return;
    setSections(next);
    const remaining = next.filter((s) => !isRemovedSection(s));
    selectSectionId(remaining[Math.min(index, remaining.length - 1)]?.id ?? null);
  };

  const availableRails: EditorRailTab[] = [
    "sections",
    ...(globalData.theme || globalData.cardMotion || settings ? (["theme"] as const) : []),
  ];

  const paneClass = (target: MobilePane) =>
    pane === target ? "flex" : "hidden lg:flex";

  return (
    <div
      className="admin-theme-editor fixed inset-0 z-[80] flex h-dvh flex-col overflow-hidden bg-[#F1F1F1] text-[#303030]"
      data-testid="theme-editor"
    >
      <ThemeEditorTopBar
        routes={pageManager.routes}
        selectedSlug={slug}
        routePath={route.path}
        viewport={viewport}
        isDirty={isDirty}
        saving={saving}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        canPublish={canPublish}
        statusLabel={activePage?.status === "published" ? "Live" : activePage ? "Draft" : "Default layout"}
        onSelectPage={selectPage}
        onViewport={setViewport}
        onUndo={history.undo}
        onRedo={history.redo}
        onSave={() => void handleSave(false)}
        onPublish={() => void handleSave(true)}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <ThemeEditorRail
          active={rail}
          available={availableRails}
          onChange={(next) => {
            setRail(next);
            setPane("sections");
            if (next === "sections" && workspace) closeWorkspace();
          }}
        />
        <aside
          data-testid="theme-editor-left-panel"
          className={`${paneClass("sections")} min-h-0 w-full shrink-0 flex-col overflow-hidden border-r border-[#E3E3E3] bg-white lg:w-[280px]`}
        >
          {rail !== "sections" ? (
            <ThemeGlobalNav
              selection={selection}
              workspace={workspace}
              canEditSettings={Boolean(settings)}
              canEditTheme={Boolean(globalData.theme || globalData.cardMotion)}
              onSelect={select}
              onOpenWorkspace={openWorkspace}
            />
          ) : (
          <ThemeLayerTree
            pageLabel={meta.pageTitle || route.label}
            nodes={nodes}
            selection={selection}
            canReorder={isHomeDesignSlug(slug) || isCustomPage}
            headerSlot={isHomeDesignSlug(slug) ? <HomeDesignSwitcher slug={slug} liveHome={liveHome} onLiveHomeChange={setLiveHome} onOpenDesign={selectPage} /> : null}
            builderHref={sectionsInBuilder ? pageDesignHref(slug) : undefined}
            canEditGlobals={Boolean(settings)}
            addableTypes={addableTypes}
            onSelect={select}
            onMove={(from, to) => {
              const next = moveSection(sections, from, to);
              if (next !== sections) setSections(next);
            }}
            onToggleVisibility={toggleVisibility}
            onRemove={removeAt}
            onRemoveChild={(childId) => {
              const next = removeChildBlock(sections, childId);
              if (next !== sections) setSections(next);
            }}
            addOptions={slug === NEURAL_HOME_SLUG ? NEURAL_ADD_OPTIONS : undefined}
            onAddOption={(kind) => {
              const added = addNeuralBlock(kind, sections);
              if (!added) return;
              setSections(added.sections);
              pendingScrollRef.current = added.id;
              setSelection({ kind: "section", id: added.id });
              setPane("settings");
            }}
            onAdd={(type) => {
              const added = addSection(type, slug, sections);
              setSections(added.sections);
              pendingScrollRef.current = added.id;
              setSelection({ kind: "section", id: added.id });
              setPane("settings");
            }}
          />
          )}
        </aside>

        <main className={`${paneClass("preview")} min-h-0 min-w-0 flex-1 flex-col overflow-hidden`}>
          {workspace ? (
            <ThemeEditorWorkspace workspace={workspace} data={globalData} onClose={closeWorkspace} />
          ) : (
          <ThemeEditorCanvas
            src={`${isCustomPage ? customPagePreviewPath(slug) : homeFrameOverride(slug, liveHome) ?? route.path}?ve=1`}
            frameKey={`${slug}-${frameNonce}-${liveHome}`}
            viewport={viewport}
            ready={ready}
            iframeRef={iframeRef}
            onLoad={() => postSync()}
          />
          )}
        </main>

        <aside
          aria-label="Section settings"
          data-testid="theme-editor-right-panel"
          data-lenis-prevent=""
          className={`${workspace ? "hidden" : paneClass("settings")} min-h-0 w-full shrink-0 flex-col overflow-y-auto overscroll-contain border-l border-[#E3E3E3] bg-white lg:w-[340px]`}
        >
          <ThemeInspector
            selection={selection}
            builderHref={sectionsInBuilder ? pageDesignHref(slug) : undefined}
            slug={slug}
            routePath={route.path}
            sections={sections}
            settings={settings}
            meta={meta}
            heroCanvasConfig={heroCanvasConfig}
            canvasPositionDragMode={dragMode}
            onToggleDragMode={() => setDragMode((v) => !v)}
            onSwitchToHome={() => selectPage("home")}
            onUpdateHeroCanvas={updateHeroCanvas}
            onUpdateSection={updateSectionField}
            onToggleVisibility={toggleVisibility}
            onRemoveSection={removeAt}
            onChangeSettings={setSettings}
            brand={settings?.companyName}
          />
        </aside>
      </div>

      <nav
        aria-label="Editor panels"
        className="flex shrink-0 border-t border-[#E3E3E3] bg-white lg:hidden"
      >
        {(["sections", "preview", "settings"] as const).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={pane === id}
            onClick={() => setPane(id)}
            className={`flex-1 py-2.5 text-[13px] font-medium capitalize ${
              pane === id ? "text-[#303030]" : "text-[#8A8A8A]"
            }`}
          >
            {id}
          </button>
        ))}
      </nav>

      <SiteLinksDatalist links={pageManager.siteLinks} />
      {liveCheck.status.phase !== "idle" && (
        <div className="fixed bottom-16 left-1/2 z-[90] w-[min(560px,92vw)] -translate-x-1/2 lg:bottom-6">
          <LivePublishStatus
            status={liveCheck.status}
            className="bg-white shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
            onRetry={() => {
              const livePath = isCustomPage ? `/${slug}` : route.path.startsWith("/page-preview") ? "/" : route.path;
              void liveCheck.run([livePath], 0);
            }}
          />
          {liveCheck.status.phase === "done" && (
            <button
              type="button"
              onClick={liveCheck.reset}
              className="mt-1 w-full text-center text-[12px] text-[#616161] hover:text-[#303030]"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`fixed bottom-16 left-1/2 z-[90] flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-xl px-4 py-2.5 text-[13px] font-medium shadow-[0_8px_24px_rgba(0,0,0,0.18)] lg:bottom-6 ${
            feedback.type === "error" ? "bg-[#8E1F0B] text-white" : "bg-[#303030] text-white"
          }`}
        >
          <span>{feedback.message}</span>
          {feedback.href && (
            <a
              href={feedback.href}
              target="_blank"
              rel="noreferrer"
              className="font-semibold underline underline-offset-2"
            >
              {feedback.hrefLabel ?? "Open"}
            </a>
          )}
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-white/70 hover:text-white"
            aria-label="Dismiss message"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
