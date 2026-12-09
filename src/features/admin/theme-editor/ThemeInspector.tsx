"use client";

import React from "react";
import { ArrowUpRight, Eye, EyeOff, MousePointerClick, Trash2 } from "lucide-react";
import type { PageSectionBlock, SiteSettings } from "@/types/content";
import type { HeroCanvasConfig } from "@/types/hero-canvas";
import { FooterStyleEditor } from "@/features/admin/FooterStyleEditor";
import { NavbarStyleEditor } from "@/features/admin/NavbarStyleEditor";
import { resolveNavbarStyleSettings } from "@/features/admin/navbar-style-defaults";
import { HeroGlobeStudioPanel } from "@/features/admin/page-builder/HeroGlobeStudioPanel";
import { PageSeoPanel } from "@/features/admin/page-builder/PageSeoPanel";
import { SearchResultPreview } from "@/features/admin/pages/SearchResultPreview";
import { SectionInlineEditor } from "@/features/admin/page-builder/SectionInlineEditor";
import { NeuralBlockInspector } from "@/features/admin/theme-editor/NeuralBlockInspector";
import { NavigationMenuEditor } from "@/features/admin/site-settings/NavigationMenuEditor";
import { BusinessSettingsPanel } from "@/features/admin/site-settings/BusinessSettingsPanel";
import { NotFoundPageEditor } from "@/features/admin/site-settings/NotFoundPageEditor";
import { PricingSettingsEditor } from "@/features/admin/PricingSettingsEditor";
import { resolvePricingConfig } from "@/features/pricing/default-pricing";
import type { OwnerValues } from "@/lib/owner-config";
import {
  CONTENT_TABS,
  SETTINGS_PANELS,
  contentTabForSection,
  pageContentTarget,
  type EditorWorkspace,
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
  onChangeMeta: (patch: Partial<PageMetaState>) => void;
  ownerValues?: OwnerValues | null;
  onSaveAll?: (publish: boolean) => Promise<void>;
  onOpenWorkspace?: (workspace: EditorWorkspace) => void;
  onSelectSettings?: (panel: "pricing") => void;
  /** Company name for the Google preview. */
  brand?: string;
  /** Set for pages the owner created (they can be deleted). */
  onDeletePage?: () => void;
}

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
  onChangeMeta,
  ownerValues = null,
  onSaveAll,
  onOpenWorkspace,
  onSelectSettings,
  brand,
  onDeletePage,
}: ThemeInspectorProps) {
  if (selection.kind === "settings") {
    const meta = SETTINGS_PANELS.find((p) => p.id === selection.panel);
    if (!settings) {
      return (
        <div className="p-4 text-[13px] text-[#616161]">
          Your role can’t change global site settings.
        </div>
      );
    }
    return (
      <div>
        <PanelHeading title={meta?.label ?? "Site settings"} hint={meta?.hint} />
        <div className="space-y-4 p-4">
          {selection.panel === "business" &&
            (ownerValues && onSaveAll ? (
              <BusinessSettingsPanel
                initialOwnerValues={ownerValues}
                settings={settings}
                setSettings={onChangeSettings}
                saveAll={onSaveAll}
              />
            ) : (
              <p className="text-[13px] text-[#616161]">Business details are unavailable.</p>
            ))}
          {selection.panel === "pricing" && (
            <PricingSettingsEditor
              pricing={resolvePricingConfig(settings)}
              onChange={(pricingConfig) => onChangeSettings({ ...settings, pricingConfig })}
            />
          )}
          {selection.panel === "notfound" && (
            <NotFoundPageEditor settings={settings} setSettings={onChangeSettings} />
          )}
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
        <PanelHeading title="Page settings & SEO" hint={routePath} />
        <div className="space-y-4 p-4">
          <SearchResultPreview
            path={routePath}
            title={meta.seoTitle || meta.pageTitle}
            description={meta.seoDescription}
            brand={brand}
          />
          <PageSeoPanel
            routePath={routePath}
            pageTitle={meta.pageTitle}
            seoTitle={meta.seoTitle}
            seoDescription={meta.seoDescription}
            canonicalUrl={meta.canonicalUrl}
            ogTitle={meta.ogTitle}
            ogImageUrl={meta.ogImageUrl}
            scheduledFor={meta.scheduledFor}
            noIndex={meta.noIndex}
            onChangePageTitle={(pageTitle) => onChangeMeta({ pageTitle })}
            onChangeSeoTitle={(seoTitle) => onChangeMeta({ seoTitle })}
            onChangeSeoDescription={(seoDescription) => onChangeMeta({ seoDescription })}
            onChangeCanonicalUrl={(canonicalUrl) => onChangeMeta({ canonicalUrl })}
            onChangeOgTitle={(ogTitle) => onChangeMeta({ ogTitle })}
            onChangeOgImageUrl={(ogImageUrl) => onChangeMeta({ ogImageUrl })}
            onChangeScheduledFor={(scheduledFor) => onChangeMeta({ scheduledFor })}
            onChangeNoIndex={(noIndex) => onChangeMeta({ noIndex })}
          />
          {onDeletePage && (
            <button
              type="button"
              onClick={onDeletePage}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#F4C7C3] px-3 py-2 text-[13px] font-medium text-[#8E1F0B] hover:bg-[#FEE9E8]"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Delete this page
            </button>
          )}
        </div>
      </div>
    );
  }

  const index =
    selection.kind === "section"
      ? sections.findIndex((s) => s.id === selection.id)
      : -1;
  const section = index >= 0 ? sections[index] : null;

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
          {contentTab && onOpenWorkspace && (
            <button
              type="button"
              className={linkClass}
              onClick={() => onOpenWorkspace({ kind: "content", tab: contentTab })}
            >
              Edit {CONTENT_TABS.find((t) => t.tab === contentTab)?.label.toLowerCase()} shown here
              <ArrowUpRight className="h-4 w-4 shrink-0 text-[#616161]" aria-hidden="true" />
            </button>
          )}
          {pageTarget?.kind === "content" && onOpenWorkspace && (
            <button
              type="button"
              className={linkClass}
              onClick={() => onOpenWorkspace({ kind: "content", tab: pageTarget.tab })}
            >
              Edit this page’s {pageTarget.label.toLowerCase()}
              <ArrowUpRight className="h-4 w-4 shrink-0 text-[#616161]" aria-hidden="true" />
            </button>
          )}
          {pageTarget?.kind === "settings" && onSelectSettings && (
            <button type="button" className={linkClass} onClick={() => onSelectSettings("pricing")}>
              Edit pricing tiers
              <ArrowUpRight className="h-4 w-4 shrink-0 text-[#616161]" aria-hidden="true" />
            </button>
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
