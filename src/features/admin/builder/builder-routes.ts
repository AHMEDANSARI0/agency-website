import { isCustomPageSlug } from "@/features/pages/custom-pages";
import { isInnerBuilderSlug } from "@/features/inner-pages/inner-page-slugs";

/** Phase 36: pages edited in the drag-and-drop page builder (Puck). */
export const PAGE_BUILDER_PATH = "/admin/builder";

/**
 * Home (classic design), every built-in inner page (Phase 37) and every
 * owner-created page use the page builder. The new home design (blocks)
 * stays in the theme editor.
 */
export function usesPageBuilder(slug: string): boolean {
  return slug === "home" || isInnerBuilderSlug(slug) || isCustomPageSlug(slug);
}

/** Where "Edit design" opens a page. */
export function pageDesignHref(slug: string): string {
  const q = `?page=${encodeURIComponent(slug)}`;
  return usesPageBuilder(slug) ? `${PAGE_BUILDER_PATH}${q}` : `/admin/editor${q}`;
}
