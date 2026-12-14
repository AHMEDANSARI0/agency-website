"use client";

import React, { createContext, useContext } from "react";
import type { PageSectionBlock, PageSectionType, SiteSettings } from "@/types/content";
import type { HomeCollections } from "@/features/page-sections/home-sections-view";
import type { BuilderPageKind } from "@/features/admin/builder/puck-data";
import type { InnerBuilderDefaults } from "@/features/admin/builder/inner-puck-data";
import type { InnerPageParts } from "@/features/inner-pages/inner-page-types";

/** Everything the builder canvas needs to render sections exactly like the live site. */
export interface BuilderPreviewData {
  kind: BuilderPageKind;
  slug: string;
  pageTitle: string;
  settings: SiteSettings;
  collections: HomeCollections;
  /** Phase 37: built-in values of an inner page. */
  innerDefaults?: InnerBuilderDefaults;
}

/** Page-wide facts that change while editing (some home sections depend on their neighbours). */
export interface BuilderLiveState {
  visibleSections: PageSectionBlock[];
  allDefinedTypes: Set<PageSectionType>;
  /** Phase 37: an inner page rendered from the current edits (header, content, banner). */
  innerParts?: InnerPageParts;
}

interface BuilderContextValue {
  preview: BuilderPreviewData;
  live: BuilderLiveState;
}

const BuilderContext = createContext<BuilderContextValue | null>(null);

export function BuilderContextProvider({
  value,
  children,
}: {
  value: BuilderContextValue;
  children: React.ReactNode;
}) {
  return <BuilderContext.Provider value={value}>{children}</BuilderContext.Provider>;
}

export function useBuilderContext(): BuilderContextValue {
  const value = useContext(BuilderContext);
  if (!value) throw new Error("Page builder context missing");
  return value;
}
