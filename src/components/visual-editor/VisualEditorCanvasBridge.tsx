"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import type { PageSectionBlock, SiteSettings } from "@/types/content";
import type { ThemeDesignTokens, ThemeBundleState } from "@/types/theme";
import { syncEditedText } from "@/components/visual-editor/sync-edited-text";

/** Theme-editor-only toolbar: never downloaded by normal visitors. */
const VisualEditorSectionToolbar = dynamic(
  () => import("@/components/visual-editor/VisualEditorSectionToolbar"),
  { ssr: false }
);

interface VeToolbarState {
  enabled: boolean;
  basic: boolean;
  labels: Record<string, string>;
  order: string[];
}

const VE_PLACEHOLDER_ATTR = "data-ve-placeholder";

/** Shows newly added (not yet published) sections as placeholders in the canvas. */
function syncPlaceholder(root: HTMLElement, sec: PageSectionBlock, idx: number) {
  let node = root.querySelector<HTMLElement>(
    `[data-ve-section-id="${CSS.escape(sec.id)}"]`
  );
  if (!node) {
    node = document.createElement("div");
    node.setAttribute("data-ve-section-id", sec.id);
    node.setAttribute(VE_PLACEHOLDER_ATTR, "true");
    root.appendChild(node);
  }
  if (node.getAttribute(VE_PLACEHOLDER_ATTR) !== "true") return node;
  node.textContent = `${sec.title || "New section"} — new section: content appears here after you publish.`;
  node.style.order = String(idx + 1);
  return node;
}

interface VeSyncPayload {
  type:
    | "MONTOLAB_VE_SYNC"
    | "MONTOLAB_NAVBAR_PREVIEW"
    | "MONTOLAB_THEME_PREVIEW";
  sections?: PageSectionBlock[];
  selectedSectionId?: string | null;
  scrollToSectionId?: string | null;
  canvasPositionDragMode?: boolean;
  themeMode?: "dark" | "light";
  selectedGlobal?: "header" | "footer" | null;
  showSectionToolbar?: boolean;
  /** Phase 37: false = sections are edited in the page builder (no select/toolbar here). */
  sectionEditing?: boolean;
  /** "basic" hides move/duplicate on pages with a fixed layout. */
  sectionToolbarMode?: "full" | "basic";
  sectionLabels?: Record<string, string>;
  navbarSettings?: Partial<SiteSettings>;
  footerSettings?: SiteSettings;
  themePreview?: {
    activePresetId: string;
    draft: ThemeBundleState;
    designSystem?: ThemeDesignTokens;
  };
}

function syncInnerPageSectionDom(node: HTMLElement, sec: PageSectionBlock) {
  syncEditedText(node.querySelector<HTMLElement>("[data-ve-title]"), sec.title, "Title");
  syncEditedText(node.querySelector<HTMLElement>("[data-ve-subtitle]"), sec.subtitle, "Subtitle");

  if (sec.type === "hero") {
    const headerEl = node.querySelector<HTMLElement>(".mt-inner-header");
    if (headerEl) {
      const cfgVariant = sec.config?.bannerVariant;
      const defaultVariant =
        headerEl.dataset.defaultBannerVariant === "editorial"
          ? "editorial"
          : "image";
      const targetVariant =
        cfgVariant === "editorial" || cfgVariant === "image"
          ? cfgVariant
          : defaultVariant;
      headerEl.classList.toggle(
        "mt-inner-header-image",
        targetVariant === "image"
      );
      headerEl.classList.toggle(
        "mt-inner-header-editorial",
        targetVariant === "editorial"
      );
      headerEl.classList.toggle("mt-dark-surface", targetVariant === "image");
      headerEl.classList.toggle(
        "mt-light-surface",
        targetVariant === "editorial"
      );
    }

    const badgeEl = node.querySelector<HTMLElement>("[data-ve-badge]");
    if (badgeEl) {
      const nextBadge =
        typeof sec.config?.badgeLabel === "string" &&
        sec.config.badgeLabel.trim()
          ? sec.config.badgeLabel.trim()
          : badgeEl.dataset.defaultBadge || "";
      if (nextBadge) badgeEl.textContent = nextBadge;
    }

    const watermarkEl = node.querySelector<HTMLElement>("[data-ve-watermark]");
    if (watermarkEl) {
      const nextWatermark =
        typeof sec.config?.watermarkLabel === "string" &&
        sec.config.watermarkLabel.trim()
          ? sec.config.watermarkLabel.trim().slice(0, 26)
          : watermarkEl.dataset.defaultWatermark || "";
      watermarkEl.textContent = nextWatermark;
    }
  }

  const ctaSlot = node.querySelector<HTMLElement>("[data-ve-cta-slot]");
  if (ctaSlot) {
    const primaryLink = ctaSlot.querySelector<HTMLAnchorElement>(
      "a.mt-arrow-btn"
    );
    const labelSpan = primaryLink?.querySelector<HTMLElement>(
      ".mt-arrow-label"
    );
    if (
      labelSpan &&
      typeof sec.config?.ctaLabel === "string" &&
      sec.config.ctaLabel.trim()
    ) {
      labelSpan.textContent = sec.config.ctaLabel.trim();
    }
    if (
      primaryLink &&
      typeof sec.config?.ctaHref === "string" &&
      sec.config.ctaHref.trim()
    ) {
      primaryLink.setAttribute("href", sec.config.ctaHref.trim());
    }
  }
}

/**
 * Zero-overhead Visual Customizer Bridge for the Right-Side Live Canvas.
 * Inactive on normal visitor traffic; activates strictly when `?ve=1` is present in the URL.
 */
export function VisualEditorCanvasBridge() {
  const pathname = usePathname();
  const [isVeActive, setIsVeActive] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedGlobal, setSelectedGlobal] = useState<string | null>(null);
  /** True inside the full theme editor: clicks select, links don't navigate. */
  const editorModeRef = useRef(false);
  const sectionEditingRef = useRef(true);
  const [sectionEditing, setSectionEditing] = useState(true);
  /** Section ids the editor has sent before — removed ones get hidden. */
  const knownIdsRef = useRef<Set<string>>(new Set());
  const [toolbar, setToolbar] = useState<VeToolbarState>({
    enabled: false,
    basic: false,
    labels: {},
    order: [],
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const active = new URLSearchParams(window.location.search).get("ve") === "1";
    setIsVeActive(active);
    if (!active) return;

    if (window.parent !== window) {
      window.parent.postMessage(
        { type: "MONTOLAB_VE_READY", pathname },
        window.location.origin
      );
    }

    const onMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as VeSyncPayload | undefined;
      if (!data) return;

      if (data.type === "MONTOLAB_NAVBAR_PREVIEW" && data.navbarSettings) {
        if (data.footerSettings) {
          window.dispatchEvent(new CustomEvent("montolab:ve-footer-update", { detail: data.footerSettings }));
        }
        window.dispatchEvent(
          new CustomEvent("montolab:ve-navbar-update", {
            detail: data.navbarSettings,
          })
        );
        return;
      }

      if (data.type === "MONTOLAB_THEME_PREVIEW" && data.themePreview) {
        const { buildThemeCssVariables } = await import(
          "@/features/themes/color-utils"
        );
        const previewStyleId = "montolab-theme-live-preview";
        let previewStyle = document.getElementById(previewStyleId);
        if (!previewStyle) {
          previewStyle = document.createElement("style");
          previewStyle.id = previewStyleId;
          document.head.appendChild(previewStyle);
        }
        previewStyle.textContent = buildThemeCssVariables({
          activePresetId: data.themePreview.activePresetId,
          published: data.themePreview.draft,
          designSystem: data.themePreview.designSystem,
        });
        document
          .querySelector<HTMLElement>(".mt-site-shell")
          ?.setAttribute("data-mt-palette", "custom");
        if (data.themeMode === "dark" || data.themeMode === "light") {
          const root = document.documentElement;
          root.setAttribute("data-theme", data.themeMode);
          root.classList.toggle("dark", data.themeMode === "dark");
        }
        return;
      }

      if (data.type !== "MONTOLAB_VE_SYNC") return;

      if (data.themeMode === "dark" || data.themeMode === "light") {
        const root = document.documentElement;
        root.setAttribute("data-theme", data.themeMode);
        root.classList.toggle("dark", data.themeMode === "dark");
      }

      if (typeof data.selectedSectionId !== "undefined") {
        setSelectedId(data.selectedSectionId);
      }
      if (typeof data.selectedGlobal !== "undefined") {
        setSelectedGlobal(data.selectedGlobal);
      }
      if (data.showSectionToolbar) editorModeRef.current = true;
      if (typeof data.sectionEditing === "boolean") setSectionEditing((sectionEditingRef.current = data.sectionEditing));
      if (data.showSectionToolbar && Array.isArray(data.sections)) {
        setToolbar({
          enabled: data.sectionEditing !== false,
          basic: data.sectionToolbarMode === "basic",
          labels: Object.fromEntries(
            data.sections.map((s) => [
              s.id,
              data.sectionLabels?.[s.id] || s.title || s.type,
            ])
          ),
          order: data.sections.map((s) => s.id),
        });
      }

      if (Array.isArray(data.sections)) {
        const rootContainer = document.getElementById("of-home-sections-root");
        const heroSec = data.sections.find((s) => s.type === "hero");
        if (heroSec && rootContainer) {
          window.dispatchEvent(
            new CustomEvent("montolab:ve-hero-update", {
              detail: {
                section: heroSec,
                canvasPositionDragMode: Boolean(data.canvasPositionDragMode),
              },
            })
          );
        }

        if (rootContainer) {
          rootContainer.style.display = "flex";
          rootContainer.style.flexDirection = "column";
        }

        if (rootContainer) {
          const liveIds = new Set(data.sections.map((s) => s.id));
          rootContainer
            .querySelectorAll<HTMLElement>(":scope > [data-ve-section-id]")
            .forEach((child) => {
              const id = child.getAttribute("data-ve-section-id") ?? "";
              if (liveIds.has(id)) return;
              if (child.getAttribute(VE_PLACEHOLDER_ATTR) === "true") {
                child.remove();
              } else {
                child.style.display = "none";
              }
            });
          if (data.showSectionToolbar) {
            data.sections.forEach((sec, idx) =>
              syncPlaceholder(rootContainer, sec, idx)
            );
          }
        }

        // Sections removed in the editor (no longer in the list) disappear
        // from the preview on inner pages too, not only on the home page.
        const liveSectionIds = new Set(data.sections.map((s) => s.id));
        knownIdsRef.current.forEach((id) => {
          if (liveSectionIds.has(id)) return;
          document
            .querySelectorAll<HTMLElement>(`[data-ve-section-id="${CSS.escape(id)}"]`)
            .forEach((node) => {
              node.style.display = "none";
            });
        });
        liveSectionIds.forEach((id) => knownIdsRef.current.add(id));

        data.sections.forEach((sec, idx) => {
          const scope: ParentNode = rootContainer ?? document;
          const node =
            scope.querySelector<HTMLElement>(
              `[data-ve-section-id="${CSS.escape(sec.id)}"]`
            ) ??
            (!rootContainer
              ? document.querySelector<HTMLElement>(
                  `[data-ve-section-type="${CSS.escape(sec.type)}"]`
                )
              : null);
          if (!node) return;
          // Align inner-page nodes with the editor's ids so clicks, the
          // outline and the floating toolbar all target the same section.
          if (node.getAttribute("data-ve-section-id") !== sec.id) {
            node.setAttribute("data-ve-section-id", sec.id);
          }
          if (rootContainer) {
            node.style.order = String(idx + 1);
          }
          node.style.display = sec.isVisible ? "" : "none";

          if (!rootContainer || sec.type !== "hero") {
            syncInnerPageSectionDom(node, sec);
          }
        });
      }

      if (data.scrollToSectionId) {
        const target = document.querySelector<HTMLElement>(
          `[data-ve-section-id="${CSS.escape(data.scrollToSectionId)}"]`
        );
        target?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };

    const onSectionClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const globalElement = target
        .closest<HTMLElement>("[data-ve-global-element]")
        ?.getAttribute("data-ve-global-element");
      if (globalElement === "header" || globalElement === "footer") {
        e.preventDefault();
        e.stopPropagation();
        if (window.parent !== window) {
          window.parent.postMessage(
            { type: "MONTOLAB_VE_GLOBAL_CLICKED", element: globalElement },
            window.location.origin
          );
        }
        return;
      }
      if (target.closest("[data-ve-toolbar]")) return;
      const editorMode = editorModeRef.current;
      // One click = customize (Shopify-style): links/buttons in the preview
      // don't navigate away while the theme editor is open.
      if (editorMode && target.closest("a[href], button[type='submit']")) {
        e.preventDefault();
      }
      const wrapper = target.closest<HTMLElement>("[data-ve-section-id]");
      if (!wrapper) {
        if (editorMode && window.parent !== window && target.closest("main, #main-content")) {
          window.parent.postMessage(
            { type: "MONTOLAB_VE_CONTENT_CLICKED", pathname: window.location.pathname },
            window.location.origin
          );
        }
        return;
      }
      const sectionId = wrapper.getAttribute("data-ve-section-id");
      // Phase 37: sections of this page are edited in the page builder.
      if (!sectionEditingRef.current) return void (editorMode && e.preventDefault());
      if (sectionId && window.parent !== window) {
        if (editorMode) e.preventDefault();
        setSelectedId(sectionId);
        window.parent.postMessage(
          {
            type: "MONTOLAB_VE_SECTION_CLICKED",
            sectionId,
            sectionType: wrapper.getAttribute("data-ve-section-type"),
          },
          window.location.origin
        );
      }
    };

    window.addEventListener("message", onMessage);
    document.addEventListener("click", onSectionClick, true);
    return () => {
      window.removeEventListener("message", onMessage);
      document.removeEventListener("click", onSectionClick, true);
    };
  }, [pathname]);

  useEffect(() => {
    if (!isVeActive) return;
    const allNodes = document.querySelectorAll<HTMLElement>(
      "[data-ve-section-id]"
    );
    allNodes.forEach((node) => {
      const id = node.getAttribute("data-ve-section-id");
      if (selectedId && id === selectedId) {
        node.setAttribute("data-ve-selected", "true");
      } else {
        node.removeAttribute("data-ve-selected");
      }
    });
    document
      .querySelectorAll<HTMLElement>("[data-ve-global-element]")
      .forEach((node) => {
        if (node.getAttribute("data-ve-global-element") === selectedGlobal) {
          node.setAttribute("data-ve-selected", "true");
        } else {
          node.removeAttribute("data-ve-selected");
        }
      });
  }, [isVeActive, selectedId, selectedGlobal]);

  if (!isVeActive) return null;

  const toolbarIndex = selectedId ? toolbar.order.indexOf(selectedId) : -1;

  return (
    <>
    {toolbar.enabled && selectedId && toolbarIndex >= 0 && (
      <VisualEditorSectionToolbar
        sectionId={selectedId}
        label={toolbar.labels[selectedId] ?? "Section"}
        isFirst={toolbarIndex === 0}
        isLast={toolbarIndex === toolbar.order.length - 1}
        basic={toolbar.basic}
      />
    )}
    <style>{`
      [data-ve-section-id] {
        position: relative;
        transition: outline-color 180ms ease;
      }
      ${sectionEditing ? `[data-ve-section-id]:hover {
        outline: 2px dashed rgba(56, 107, 183, 0.65);
        outline-offset: -2px;
      }` : ""}
      [data-ve-section-id][data-ve-selected="true"] {
        outline: 2px solid #E24C4A !important;
        outline-offset: -2px;
      }
      [data-ve-section-id][data-ve-selected="true"]::after {
        content: "Selected in Studio";
        position: absolute;
        top: 10px;
        left: 12px;
        z-index: 45;
        pointer-events: none;
        padding: 3px 10px;
        border-radius: 9999px;
        font-family: var(--font-mono, monospace);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        background: linear-gradient(262deg, #E24C4A 0%, #386BB7 100%);
        color: #FFFFFF;
        box-shadow: 0 4px 14px rgba(15, 23, 42, 0.28);
      }
      ${toolbar.enabled ? `
      [data-ve-section-id] { scroll-margin-top: 120px; }
      [data-ve-section-id][data-ve-selected="true"] {
        outline-color: #005BD3 !important;
      }
      [data-ve-section-id][data-ve-selected="true"]::after { display: none; }
      [data-ve-global-element][data-ve-selected="true"] {
        outline: 2px solid #005BD3;
        outline-offset: -2px;
      }
      [data-ve-global-element]:hover { outline: 2px dashed rgba(0, 91, 211, 0.55); outline-offset: -2px; cursor: pointer; }
      [${VE_PLACEHOLDER_ATTR}="true"] {
        margin: 16px;
        padding: 40px 24px;
        border: 2px dashed #B5B5B5;
        border-radius: 12px;
        background: #F7F7F7;
        color: #616161;
        font: 500 14px/1.5 system-ui, -apple-system, sans-serif;
        text-align: center;
      }` : ""}
    `}</style>
    </>
  );
}
