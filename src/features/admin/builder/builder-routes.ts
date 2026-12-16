import { isCustomPageSlug } from "@/features/pages/custom-pages";
import { isInnerBuilderSlug } from "@/features/inner-pages/inner-page-slugs";
import { NEURAL_HOME_SLUG } from "@/features/home-neural/neural-blocks";

/** Phase 36: pages edited in the drag-and-drop page builder (Puck). */
export const PAGE_BUILDER_PATH = "/admin/builder";

/**
 * Every built-in inner page (Phase 37) and every owner-created page use the
 * page builder. The home page design (blocks) is edited in the theme editor
 * (Phase 45: the old Classic home was removed).
 */
export function usesPageBuilder(slug: string): boolean {
  return isInnerBuilderSlug(slug) || isCustomPageSlug(slug);
}

/** Where "Edit design" opens a page ("home" = the home design). */
export function pageDesignHref(slug: string): string {
  if (slug === "home" || slug === NEURAL_HOME_SLUG) return `/admin/editor?page=${NEURAL_HOME_SLUG}`;
  const q = `?page=${encodeURIComponent(slug)}`;
  return usesPageBuilder(slug) ? `${PAGE_BUILDER_PATH}${q}` : `/admin/editor${q}`;
}
