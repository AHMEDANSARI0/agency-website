"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Layers,
  Plus,
  RotateCcw,
  Save,
  Send,
} from "lucide-react";
import type {
  PageDocument,
  PageSectionBlock,
  PageSectionType,
} from "@/types/content";
import {
  normalizeHeroCanvasConfig,
  type HeroCanvasConfig,
} from "@/types/hero-canvas";
import { AddSectionDrawer } from "@/features/admin/page-builder/AddSectionDrawer";
import { HeroGlobeStudioPanel } from "@/features/admin/page-builder/HeroGlobeStudioPanel";
import { PageSeoPanel } from "@/features/admin/page-builder/PageSeoPanel";
import { SECTION_CATALOG } from "@/features/admin/page-builder/section-catalog";
import { createSectionOperations } from "@/features/admin/page-builder/section-operations";
import { SectionInlineEditor } from "@/features/admin/page-builder/SectionInlineEditor";
import { SectionRowHeader } from "@/features/admin/page-builder/SectionRowHeader";
import { StudioCanvasPanel } from "@/features/admin/page-builder/StudioCanvasPanel";
import { StudioFeedbackBanner } from "@/features/admin/page-builder/StudioFeedbackBanner";
import { StudioSidebarTabs } from "@/features/admin/page-builder/StudioSidebarTabs";
import { StudioViewControls } from "@/features/admin/page-builder/StudioViewControls";
import {
  PREVIEWABLE_SITE_ROUTES,
  buildDefaultInnerPageSections,
  type SidebarTab,
  type StudioFeedback,
  type StudioLayoutMode,
  type StudioViewport,
} from "@/features/admin/page-builder/studio-routes";

export {
  CLEAN_HOME_9_SECTIONS,
  SECTION_CATALOG,
} from "@/features/admin/page-builder/section-catalog";

const INNER_PAGE_SUPPORTED_TYPES: PageSectionType[] = [
  "hero",
  "rich_text",
  "cta_banner",
];

interface PageBuilderClientProps {
  initialPages: PageDocument[];
  canPublish: boolean;
  onEditGlobalElement?: (element: "header" | "footer") => void;
}

export function PageBuilderClient({
  initialPages,
  canPublish,
  onEditGlobalElement,
}: PageBuilderClientProps) {
  const [pages, setPages] = useState<PageDocument[]>(initialPages);
  const [selectedSlug, setSelectedSlug] = useState<string>(
    initialPages[0]?.slug ?? "home"
  );

  const activePage = useMemo(
    () => pages.find((p) => p.slug === selectedSlug) ?? null,
    [pages, selectedSlug]
  );

  const [sections, setSections] = useState<PageSectionBlock[]>(
    activePage?.draftSections ??
      activePage?.sections ??
      buildDefaultInnerPageSections(selectedSlug)
  );
  const initialSeo = activePage?.draftSeo ?? activePage?.seo;
  const [pageTitle, setPageTitle] = useState(activePage?.title ?? "Home");
  const [seoTitle, setSeoTitle] = useState(initialSeo?.seoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(
    initialSeo?.seoDescription ?? ""
  );
  const [canonicalUrl, setCanonicalUrl] = useState(
    initialSeo?.canonicalUrl ?? ""
  );
  const [ogTitle, setOgTitle] = useState(initialSeo?.ogTitle ?? "");
  const [ogDescription, setOgDescription] = useState(
    initialSeo?.ogDescription ?? ""
  );
  const [ogImageUrl, setOgImageUrl] = useState(
    initialSeo?.ogImageUrl ?? ""
  );
  const [noIndex, setNoIndex] = useState(Boolean(initialSeo?.noIndex));
  const [scheduledFor, setScheduledFor] = useState(
    activePage?.scheduledFor ? activePage.scheduledFor.slice(0, 16) : ""
  );

  const [layoutMode, setLayoutMode] = useState<StudioLayoutMode>("split");
  const [viewport, setViewport] = useState<StudioViewport>("desktop");
  const [canvasTheme, setCanvasTheme] = useState<"dark" | "light">("dark");
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>("sections");
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    sections[0]?.id ?? null
  );
  const [canvasPositionDragMode, setCanvasPositionDragMode] = useState(false);
  const [addSectionType, setAddSectionType] =
    useState<PageSectionType>("rich_text");
  const [showAddDrawer, setShowAddDrawer] = useState(false);

  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [iframeKey, setIframeKey] = useState(0);
  const [canvasReady, setCanvasReady] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<StudioFeedback | null>(null);

  const currentRouteMeta = useMemo(() => {
    return (
      PREVIEWABLE_SITE_ROUTES.find((r) => r.slug === selectedSlug) ?? {
        slug: selectedSlug,
        label: `/${selectedSlug}`,
        path: selectedSlug === "home" ? "/" : `/${selectedSlug}`,
        defaultTitle: activePage?.title ?? selectedSlug,
        defaultSubtitle: "",
      }
    );
  }, [selectedSlug, activePage?.title]);

  const availableCatalogForRoute = useMemo(() => {
    if (selectedSlug === "home") return SECTION_CATALOG;
    return SECTION_CATALOG.filter((c) =>
      INNER_PAGE_SUPPORTED_TYPES.includes(c.type)
    );
  }, [selectedSlug]);

  const selectPageOrRoute = (slug: string) => {
    setSelectedSlug(slug);
    const target = pages.find((p) => p.slug === slug);
    const routeMeta = PREVIEWABLE_SITE_ROUTES.find((r) => r.slug === slug);
    if (target) {
      const nextSecs = target.draftSections ?? target.sections;
      const targetSeo = target.draftSeo ?? target.seo;
      setSections(nextSecs);
      setSelectedSectionId(nextSecs[0]?.id ?? null);
      setPageTitle(target.title);
      setSeoTitle(targetSeo.seoTitle ?? "");
      setSeoDescription(targetSeo.seoDescription ?? "");
      setCanonicalUrl(targetSeo.canonicalUrl ?? "");
      setOgTitle(targetSeo.ogTitle ?? "");
      setOgDescription(targetSeo.ogDescription ?? "");
      setOgImageUrl(targetSeo.ogImageUrl ?? "");
      setNoIndex(Boolean(targetSeo.noIndex));
      setScheduledFor(
        target.scheduledFor ? target.scheduledFor.slice(0, 16) : ""
      );
    } else {
      const realDefaults = buildDefaultInnerPageSections(slug);
      setSections(realDefaults);
      setSelectedSectionId(realDefaults[0]?.id ?? null);
      setPageTitle(routeMeta?.label.split(" (")[0] ?? slug);
      setSeoTitle("");
      setSeoDescription("");
      setCanonicalUrl("");
      setOgTitle("");
      setOgDescription("");
      setOgImageUrl("");
      setNoIndex(false);
      setScheduledFor("");
    }
    if (slug !== "home" && sidebarTab === "globe_studio") {
      setSidebarTab("sections");
    }
    setAddSectionType("rich_text");
    setCanvasReady(false);
    setIsDirty(false);
    setFeedback(null);
  };

  const postSyncToCanvas = useCallback(
    (scrollToSectionId?: string | null) => {
      const win = iframeRef.current?.contentWindow;
      if (!win || typeof window === "undefined") return;
      win.postMessage(
        {
          type: "MONTOLAB_VE_SYNC",
          sections,
          selectedSectionId,
          scrollToSectionId: scrollToSectionId ?? null,
          canvasPositionDragMode,
          themeMode: canvasTheme,
        },
        window.location.origin
      );
    },
    [sections, selectedSectionId, canvasPositionDragMode, canvasTheme]
  );

  useEffect(() => {
    postSyncToCanvas();
  }, [postSyncToCanvas]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const payload = e.data as
        | {
            type?: string;
            sectionId?: string;
            offsetX?: number;
            offsetY?: number;
            element?: "header" | "footer";
          }
        | undefined;
      if (!payload?.type) return;

      if (payload.type === "MONTOLAB_VE_READY") {
        setCanvasReady(true);
        postSyncToCanvas();
      } else if (
        payload.type === "MONTOLAB_VE_SECTION_CLICKED" &&
        payload.sectionId
      ) {
        setSelectedSectionId(payload.sectionId);
        const clicked = sections.find((s) => s.id === payload.sectionId);
        if (clicked?.type === "hero" && selectedSlug === "home") {
          setSidebarTab("globe_studio");
        } else {
          setSidebarTab("sections");
        }
      } else if (
        payload.type === "MONTOLAB_VE_GLOBAL_CLICKED" &&
        (payload.element === "header" || payload.element === "footer")
      ) {
        onEditGlobalElement?.(payload.element);
      } else if (
        payload.type === "MONTOLAB_VE_GLOBE_DRAGGED" &&
        typeof payload.offsetX === "number" &&
        typeof payload.offsetY === "number"
      ) {
        setIsDirty(true);
        setSections((prev) =>
          prev.map((sec) => {
            if (sec.type !== "hero") return sec;
            const prevCanvas = normalizeHeroCanvasConfig(
              sec.config?.heroCanvas
            );
            return {
              ...sec,
              config: {
                ...sec.config,
                heroCanvas: {
                  ...prevCanvas,
                  globeOffsetX: payload.offsetX!,
                  globeOffsetY: payload.offsetY!,
                },
              },
            };
          })
        );
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [postSyncToCanvas, sections, selectedSlug, onEditGlobalElement]);

  const heroSection = useMemo(
    () => sections.find((s) => s.type === "hero") ?? null,
    [sections]
  );

  const heroCanvasConfig: HeroCanvasConfig = useMemo(
    () => normalizeHeroCanvasConfig(heroSection?.config?.heroCanvas),
    [heroSection]
  );

  const {
    updateHeroCanvas,
    reorderSections,
    toggleVisibility,
    updateSectionField,
    removeSection,
    addNewSection,
    resetCleanHomeLayout,
  } = createSectionOperations({
    sections,
    setSections,
    setSelectedSectionId,
    setIsDirty,
    setFeedback,
    setShowAddDrawer,
    addSectionType,
    selectedSlug,
  });

  const handleSave = async (publish: boolean) => {
    if (saving) return;
    setSaving(true);
    setFeedback(null);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch("/api/admin/pages", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          id: activePage?.id,
          slug: selectedSlug,
          title: pageTitle,
          sections,
          publish,
          scheduledFor: scheduledFor
            ? new Date(scheduledFor).toISOString()
            : null,
          seo: {
            seoTitle,
            seoDescription,
            canonicalUrl,
            ogTitle,
            ogDescription,
            ogImageUrl,
            noIndex,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: json.error || "Failed to save page layout.",
        });
      } else {
        setPages((prev) => {
          const exists = prev.some((p) => p.slug === json.page.slug);
          return exists
            ? prev.map((p) => (p.slug === json.page.slug ? json.page : p))
            : [...prev, json.page];
        });
        setIsDirty(false);
        if (publish) {
          setIframeKey((k) => k + 1);
        }
        setFeedback({
          type: "success",
          message: publish
            ? scheduledFor
              ? `Scheduled "${json.page.title}" for publication.`
              : `Published "${json.page.title}" live (${json.page.sections.length} sections).`
            : `Draft saved for "${json.page.title}".`,
        });
      }
    } catch (err) {
      const timedOut =
        err instanceof DOMException && err.name === "AbortError";
      setFeedback({
        type: "error",
        message: timedOut
          ? "Save request timed out. Your unsaved edits remain intact — please retry."
          : "Network error while saving page. Your edits remain intact.",
      });
    } finally {
      clearTimeout(timer);
      setSaving(false);
    }
  };

  /** Wraps a field setter so every edit also flags unsaved changes. */
  const markDirty =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setIsDirty(true);
      setter(value);
    };

  const viewportFrameClass =
    viewport === "mobile"
      ? "mx-auto w-[390px] max-w-full"
      : viewport === "tablet"
        ? "mx-auto w-[820px] max-w-full"
        : "w-full";

  const canvasSrc = `${currentRouteMeta.path}?ve=1`;

  return (
    <div className="space-y-4">
      {/* TOP STUDIO TOOLBAR */}
      <div className="rounded-2xl border border-line-subtle bg-surface-card p-3.5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-xl border border-line-subtle bg-surface-elevated px-3 py-1.5">
              <Layers className="h-4 w-4 text-primary" />
              <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                Page
              </span>
              <select
                aria-label="Select page to customize"
                value={selectedSlug}
                onChange={(e) => selectPageOrRoute(e.target.value)}
                className="bg-transparent text-xs font-semibold text-ink-heading focus:outline-none"
              >
                {PREVIEWABLE_SITE_ROUTES.map((route) => {
                  const hasDbDoc = pages.some((p) => p.slug === route.slug);
                  return (
                    <option key={route.slug} value={route.slug}>
                      {route.label} {hasDbDoc ? "● Customized" : ""}
                    </option>
                  );
                })}
              </select>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider ${
                isDirty
                  ? "border-amber-500/35 bg-amber-500/10 text-amber-400"
                  : "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isDirty ? "animate-pulse bg-amber-400" : "bg-emerald-400"
                }`}
              />
              {isDirty ? "Live Preview Unsaved" : activePage?.status ?? "Live"}
            </span>

            {selectedSlug === "home" && (
              <button
                type="button"
                onClick={resetCleanHomeLayout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary transition hover:bg-primary/15"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restore Default 9-Section Home
              </button>
            )}
          </div>

          <StudioViewControls
            layoutMode={layoutMode}
            setLayoutMode={setLayoutMode}
            viewport={viewport}
            setViewport={setViewport}
            canvasTheme={canvasTheme}
            setCanvasTheme={setCanvasTheme}
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(false)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-surface-elevated px-3.5 py-2 text-xs font-medium text-ink-heading transition hover:border-primary/40 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              Save Draft
            </button>

            {canPublish && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-glow transition hover:bg-primary-hover disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {scheduledFor ? "Schedule" : "Publish Live"}
              </button>
            )}
          </div>
        </div>

        {feedback && (
          <StudioFeedbackBanner
            feedback={feedback}
            onDismiss={() => setFeedback(null)}
          />
        )}
      </div>

      {/* SPLIT STUDIO WORKSPACE */}
      <div
        className={`grid gap-4 ${
          layoutMode === "split" ? "lg:grid-cols-12" : "grid-cols-1"
        }`}
      >
        {layoutMode !== "canvas" && (
          <aside
            className={`flex flex-col rounded-2xl border border-line-subtle bg-surface-card shadow-card ${
              layoutMode === "split"
                ? "lg:col-span-5 lg:max-h-[82vh] xl:col-span-4"
                : ""
            }`}
          >
            <StudioSidebarTabs
              sidebarTab={sidebarTab}
              setSidebarTab={setSidebarTab}
              sectionCount={sections.length}
            />

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {sidebarTab === "sections" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] text-ink-muted">
                      {selectedSlug === "home"
                        ? "Drag rows to reorder live on the right canvas, or click any section to edit."
                        : "Customize this page’s live Header, Conversion Banner, or add Editorial Markdown blocks."}
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowAddDrawer((v) => !v)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-primary/12 px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Block
                    </button>
                  </div>

                  {showAddDrawer && (
                    <AddSectionDrawer
                      addSectionType={addSectionType}
                      setAddSectionType={setAddSectionType}
                      availableCatalog={availableCatalogForRoute}
                      setShowAddDrawer={setShowAddDrawer}
                      addNewSection={addNewSection}
                    />
                  )}

                  <div className="space-y-2">
                    {sections.map((section, idx) => {
                      const catalogMeta = SECTION_CATALOG.find(
                        (c) => c.type === section.type
                      );
                      const isExpanded = selectedSectionId === section.id;
                      const isDragTarget =
                        dragOverIdx === idx && draggedIdx !== idx;

                      const displayLabel =
                        selectedSlug !== "home" && section.type === "hero"
                          ? "Page Header (H1, Lead & CTA)"
                          : catalogMeta?.label ?? section.type;

                      return (
                        <div
                          key={section.id}
                          draggable={selectedSlug === "home"}
                          onDragStart={(e) => {
                            setDraggedIdx(idx);
                            e.dataTransfer.effectAllowed = "move";
                            e.dataTransfer.setData("text/plain", String(idx));
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (dragOverIdx !== idx) setDragOverIdx(idx);
                          }}
                          onDragLeave={() => {
                            if (dragOverIdx === idx) setDragOverIdx(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const from =
                              draggedIdx ??
                              Number.parseInt(
                                e.dataTransfer.getData("text/plain"),
                                10
                              );
                            if (!Number.isNaN(from)) {
                              reorderSections(from, idx);
                            }
                            setDraggedIdx(null);
                            setDragOverIdx(null);
                          }}
                          onDragEnd={() => {
                            setDraggedIdx(null);
                            setDragOverIdx(null);
                          }}
                          className={`rounded-xl border transition-all ${
                            isDragTarget
                              ? "border-primary ring-2 ring-primary/40"
                              : isExpanded
                                ? "border-primary/45 bg-surface-elevated"
                                : section.isVisible
                                  ? "border-line-subtle bg-surface-card hover:border-line-strong"
                                  : "border-line-subtle bg-surface-card/50 opacity-60"
                          }`}
                        >
                          <SectionRowHeader
                            section={section}
                            idx={idx}
                            sectionCount={sections.length}
                            selectedSlug={selectedSlug}
                            isExpanded={isExpanded}
                            displayLabel={displayLabel}
                            setSelectedSectionId={setSelectedSectionId}
                            postSyncToCanvas={postSyncToCanvas}
                            setSidebarTab={setSidebarTab}
                            reorderSections={reorderSections}
                            toggleVisibility={toggleVisibility}
                            removeSection={removeSection}
                          />

                          {isExpanded && (
                            <SectionInlineEditor
                              section={section}
                              idx={idx}
                              selectedSlug={selectedSlug}
                              updateSectionField={updateSectionField}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {sidebarTab === "globe_studio" && (
                <HeroGlobeStudioPanel
                  selectedSlug={selectedSlug}
                  heroCanvasConfig={heroCanvasConfig}
                  canvasPositionDragMode={canvasPositionDragMode}
                  onToggleDragMode={() =>
                    setCanvasPositionDragMode((prev) => !prev)
                  }
                  onSwitchToHome={() => selectPageOrRoute("home")}
                  onUpdateHeroCanvas={updateHeroCanvas}
                />
              )}

              {sidebarTab === "seo" && (
                <PageSeoPanel
                  routePath={currentRouteMeta.path}
                  pageTitle={pageTitle}
                  seoTitle={seoTitle}
                  seoDescription={seoDescription}
                  canonicalUrl={canonicalUrl}
                  ogTitle={ogTitle}
                  ogImageUrl={ogImageUrl}
                  scheduledFor={scheduledFor}
                  noIndex={noIndex}
                  onChangePageTitle={markDirty(setPageTitle)}
                  onChangeSeoTitle={markDirty(setSeoTitle)}
                  onChangeSeoDescription={markDirty(setSeoDescription)}
                  onChangeCanonicalUrl={markDirty(setCanonicalUrl)}
                  onChangeOgTitle={markDirty(setOgTitle)}
                  onChangeOgImageUrl={markDirty(setOgImageUrl)}
                  onChangeScheduledFor={markDirty(setScheduledFor)}
                  onChangeNoIndex={markDirty(setNoIndex)}
                />
              )}
            </div>
          </aside>
        )}

        {/* RIGHT LIVE WEBSITE CANVAS */}
        {layoutMode !== "inspector" && (
          <StudioCanvasPanel
            layoutMode={layoutMode}
            routePath={currentRouteMeta.path}
            canvasReady={canvasReady}
            setCanvasReady={setCanvasReady}
            setIframeKey={setIframeKey}
            viewportFrameClass={viewportFrameClass}
            iframeKey={`${selectedSlug}-${iframeKey}`}
            iframeRef={iframeRef}
            canvasSrc={canvasSrc}
            postSyncToCanvas={postSyncToCanvas}
          />
        )}
      </div>
    </div>
  );
}
