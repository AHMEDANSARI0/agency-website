import React from "react";
import type { PageSectionBlock, SiteSettings } from "@/types/content";
import { loadHomeCollections } from "@/features/home/home-content";
import {
  CustomPageSectionsView,
  visibleCustomPageSections,
} from "@/features/page-sections/custom-page-sections-view";

interface CustomPageSectionsProps {
  sections: PageSectionBlock[];
  settings: SiteSettings;
  pageTitle: string;
}

/**
 * Renders an owner-created page (live or draft preview) from its sections.
 * Phase 36: loads only the collections its visible sections need, then renders
 * the shared CustomPageSectionsView (also used by the page builder canvas).
 */
export async function CustomPageSections({ sections, settings, pageTitle }: CustomPageSectionsProps) {
  const types = new Set(visibleCustomPageSections(sections).map((s) => s.type));
  const collections = await loadHomeCollections({
    caseStudies: types.has("case_studies_highlight"),
    blogPosts: types.has("insights_preview"),
    faqs: types.has("faq_section"),
    testimonials: types.has("testimonials"),
    team: types.has("team_preview") || types.has("testimonials"),
  });
  return (
    <CustomPageSectionsView
      sections={sections}
      settings={settings}
      pageTitle={pageTitle}
      collections={collections}
    />
  );
}
