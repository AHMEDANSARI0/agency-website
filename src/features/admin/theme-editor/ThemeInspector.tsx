"use client";

import React from "react";
import { ArrowUpRight, Eye, EyeOff, LayoutTemplate, MousePointerClick, Trash2 } from "lucide-react";
import type { PageSectionBlock, SiteSettings } from "@/types/content";
import type { HeroCanvasConfig } from "@/types/hero-canvas";
import { FooterStyleEditor } from "@/features/admin/FooterStyleEditor";
import { NavbarStyleEditor } from "@/features/admin/NavbarStyleEditor";
import { resolveNavbarStyleSettings } from "@/features/admin/navbar-style-defaults";
import { HeroGlobeStudioPanel } from "@/features/admin/page-builder/HeroGlobeStudioPanel";
import { SearchResultPreview } from "@/features/admin/pages/SearchResultPreview";
import { SectionInlineEditor } from "@/features/admin/page-builder/SectionInlineEditor";
import { NeuralBlockInspector } from "@/features/admin/theme-editor/NeuralBlockInspector";
import { NavigationMenuEditor } from "@/features/admin/site-settings/NavigationMenuEditor";
import {
  CONTENT_TABS,
  adminHrefForContentTab,
  adminHrefForPageTarget,
  contentTabForSection,
  pageContentTarget,
} from "@/features/admin/theme-editor/editor-targets";
import {
  canRemoveSection,
  sectionLayerLabel,
  type EditorSelection,
} from "@/features/admin/theme-editor/layer-tree";

export interface PageMetaState {
  pageTitle: string;
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
  ogTitle: string;
  ogDescription: string;
  ogImageUrl: string;
  noIndex: boolean;
  scheduledFor: string;
}

interface ThemeInspectorProps {
  selection: EditorSelection;
  slug: string;
  routePath: string;
  sections: PageSectionBlock[];
  settings: SiteSettings | null;
  meta: PageMetaState;
  heroCanvasConfig: HeroCanvasConfig;
  canvasPositionDragMode: boolean;
  onToggleDragMode: () => void;
  onSwitchToHome: () => void;
  onUpdateHeroCanvas: (patch: Partial<HeroCanvasConfig>) => void;
  onUpdateSection: (index: number, patch: Partial<PageSectionBlock>) => void;
  onToggleVisibility: (index: number) => void;
  onRemoveSection: (index: number) => void;
  onChangeSettings: (next: SiteSettings) => void;
  /** Company name for the Google preview. */
  brand?: string;
  /** Phase 37: this page's sections are edited in the page builder. */
  builderHref?: string;
}

const SETTINGS_PANEL_LABELS: Record<string, string> = {
  business: "Business & contact details",
  pricing: "Pricing",
  notfound: "404 page",
};

function PanelHeading({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="border-b border-[#E3E3E3] px-4 py-3">
      <h2 className="text-[13px] font-semibold text-[#303030]">{title}</h2>
      {hint && <p className="mt-0.5 text-[12px] text-[#616161]">{hint}</p>}
    </div>
  );
}

/**
 * Right panel of the theme editor: every setting for whatever is selected in
 * the layer tree or clicked on the canvas.
 */
export function ThemeInspector({
  selection,
  slug,
  routePath,
  sections,
  settings,
  meta,
  heroCanvasConfig,
  canvasPositionDragMode,
  onToggleDragMode,
  onSwitchToHome,
  onUpdateHeroCanvas,
  onUpdateSection,
  onToggleVisibility,
  onRemoveSection,
  onChangeSettings,
  brand,
  builderHref,
}: ThemeInspectorProps) {
  const adminLinkClass =
    "flex w-full items-center justify-between gap-2 rounded-lg border border-[#E3E3E3] px-3 py-2 text-left text-[13px] font-medium text-[#303030] hover:bg-[#F7F7F7]";
  if (selection.kind === "settings") {
    const label = SETTINGS_PANEL_LABELS[selection.panel] ?? "Site settings";
    return (
      <div>
        <PanelHeading title={label} hint="Managed in Admin → Site settings." />
        <div className="space-y-3 p-4 text-[13px] text-[#616161]">
          <p>Business details, pricing and the 404 page moved out of the theme editor.</p>
          <a
            href={`/admin/settings?section=${selection.panel}`}
            target="_blank"
            rel="noreferrer"
            className={adminLinkClass}
          >
            Open {label.toLowerCase()} in Admin
            <ArrowUpRight className="h-4 w-4 shrink-0 text-[#616161]" aria-hidden="true" />
          </a>
        </div>
      </div>
    );
  }

  if (selection.kind === "header" || selection.kind === "footer") {
    if (!settings) {
      return (
        <div className="p-4 text-[13px] text-[#616161]">
          Your role can’t edit the global header and footer.
        </div>
      );
    }
    return selection.kind === "header" ? (
      <div>
        <PanelHeading
          title="Header & menu"
          hint="Logo position, menu links, dropdowns and the header button. Shared by every page."
        />
        <div className="space-y-6 p-4">
          <NavbarStyleEditor
            value={resolveNavbarStyleSettings(settings.navbarStyle)}
            onChange={(navbarStyle) => onChangeSettings({ ...settings, navbarStyle })}
          />
          <NavigationMenuEditor settings={settings} setSettings={onChangeSettings} />
        </div>
      </div>
    ) : (
      <div>
        <PanelHeading
          title="Footer"
          hint="Every footer text, link and switch. Changes show on the canvas instantly; Publish makes them live."
        />
        <div className="bg-[#F7F7F7] p-3">
          <FooterStyleEditor settings={settings} onChange={onChangeSettings} />
        </div>
      </div>
    );
  }

  if (selection.kind === "page") {
    return (
      <div>
        <PanelHeading title="Page title & SEO" hint={routePath} />
        <div className="space-y-4 p-4" data-testid="theme-inspector-page-seo">
          <SearchResultPreview
            path={routePath}
            title={meta.seoTitle || meta.pageTitle}
            description={meta.seoDescription}
            brand={brand}
          />
          <p className="text-[12px] text-[#616161]">
            The page title, SEO / meta tags, schedule and publishing are managed in
            Admin → Pages. The theme editor only changes how the page looks.
          </p>
          <a
            href={`/admin/pages?edit=${encodeURIComponent(slug)}`}
            target="_blank"
            rel="noreferrer"
            className={adminLinkClass}
          >
            Edit title &amp; SEO in Admin → Pages
            <ArrowUpRight className="h-4 w-4 shrink-0 text-[#616161]" aria-hidden="true" />
          </a>
        </div>
      </div>
    );
  }

  const index =
    selection.kind === "section"
      ? sections.findIndex((s) => s.id === selection.id)
      : -1;
  const section = index >= 0 ? sections[index] : null;

  if (!section && builderHref) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center" data-testid="theme-inspector-builder-hint">
        <LayoutTemplate className="h-6 w-6 text-[#8A8A8A]" aria-hidden="true" />
        <p className="text-[13px] font-medium text-[#303030]">Page sections live in the page builder</p>
        <p className="text-[12px] text-[#616161]">
          Here you change colours, fonts, buttons, the header and the footer. Texts, blocks and their order are edited in the page builder.
        </p>
        <a href={builderHref} className="mt-1 rounded-lg bg-[#303030] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1A1A1A]">
          Open page builder
        </a>
      </div>
    );
  }
  if (!section) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
        <MousePointerClick className="h-6 w-6 text-[#8A8A8A]" aria-hidden="true" />
        <p className="text-[13px] font-medium text-[#303030]">Select a section</p>
        <p className="text-[12px] text-[#616161]">
          Click a section in the list or directly on the preview to customize it.
        </p>
      </div>
    );
  }

  const label = sectionLayerLabel(section, slug);
  const contentTab = contentTabForSection(section.type);
  const pageTarget = section.type === "hero" ? pageContentTarget(slug) : null;
  const linkClass =
    "flex w-full items-center justify-between gap-2 rounded-lg border border-[#E3E3E3] px-3 py-2 text-left text-[13px] font-medium text-[#303030] hover:bg-[#F7F7F7]";

  return (
    <div className="flex min-h-full flex-col" data-testid="theme-inspector-section">
      <div className="flex items-start justify-between gap-2 border-b border-[#E3E3E3] px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate text-[13px] font-semibold text-[#303030]">{label}</h2>
          <p className="mt-0.5 text-[12px] text-[#616161]">
            {section.isVisible ? "Visible on the page" : "Hidden from visitors"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onToggleVisibility(index)}
          aria-label={section.isVisible ? "Hide section" : "Show section"}
          title={section.isVisible ? "Hide section" : "Show section"}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#616161] hover:bg-[#F1F1F1]"
        >
          {section.isVisible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
        </button>
      </div>

      {(contentTab || pageTarget) && (
        <div className="space-y-2 border-b border-[#E3E3E3] px-4 py-3" data-testid="section-content-links">
          {contentTab && (
            <a
              href={adminHrefForContentTab(contentTab)}
              target="_blank"
              rel="noreferrer"
              className={linkClass}
            >
              Edit {CONTENT_TABS.find((t) => t.tab === contentTab)?.label.toLowerCase()} shown here
              <ArrowUpRight className="h-4 w-4 shrink-0 text-[#616161]" aria-hidden="true" />
            </a>
          )}
          {pageTarget && (
            <a
              href={adminHrefForPageTarget(pageTarget)}
              target="_blank"
              rel="noreferrer"
              className={linkClass}
            >
              {pageTarget.kind === "settings"
                ? "Edit pricing tiers"
                : `Edit this page’s ${pageTarget.label.toLowerCase()}`}
              <ArrowUpRight className="h-4 w-4 shrink-0 text-[#616161]" aria-hidden="true" />
            </a>
          )}
        </div>
      )}

      <div className="flex-1">
        {section.type === "neural_block" ? (
          <NeuralBlockInspector section={section} index={index} onUpdateSection={onUpdateSection} />
        ) : (
          <SectionInlineEditor
            section={section}
            idx={index}
            selectedSlug={slug}
            updateSectionField={onUpdateSection}
          />
        )}
        {section.type === "hero" && slug === "home" && (
          <details className="border-t border-[#E3E3E3] px-4 py-3">
            <summary className="cursor-pointer text-[13px] font-semibold text-[#303030]">
              Hero media, video pill &amp; globe
            </summary>
            <div className="mt-3">
              <HeroGlobeStudioPanel
                selectedSlug={slug}
                heroCanvasConfig={heroCanvasConfig}
                canvasPositionDragMode={canvasPositionDragMode}
                onToggleDragMode={onToggleDragMode}
                onSwitchToHome={onSwitchToHome}
                onUpdateHeroCanvas={onUpdateHeroCanvas}
              />
            </div>
          </details>
        )}
      </div>

      <div className="border-t border-[#E3E3E3] p-3">
        <button
          type="button"
          disabled={!canRemoveSection(sections, index, slug)}
          onClick={() => onRemoveSection(index)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium text-[#8E1F0B] hover:bg-[#FEE9E8] disabled:opacity-40"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Remove section
        </button>
      </div>
    </div>
  );
}
