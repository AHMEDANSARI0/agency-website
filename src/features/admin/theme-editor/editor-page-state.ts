import type { PageDocument } from "@/types/content";
import {
  PREVIEWABLE_SITE_ROUTES,
  buildDefaultInnerPageSections,
} from "@/features/admin/page-builder/studio-routes";
import type { PageMetaState } from "@/features/admin/theme-editor/ThemeInspector";

/** Editor state (draft sections + page/SEO fields) for one page. */
export function readPageState(pages: PageDocument[], slug: string) {
  const page = pages.find((p) => p.slug === slug);
  const route = PREVIEWABLE_SITE_ROUTES.find((r) => r.slug === slug);
  const seo = page?.draftSeo ?? page?.seo;
  const sections =
    page?.draftSections ?? page?.sections ?? buildDefaultInnerPageSections(slug);
  const meta: PageMetaState = {
    pageTitle: page?.title ?? route?.label.split(" (")[0] ?? slug,
    seoTitle: seo?.seoTitle ?? "",
    seoDescription: seo?.seoDescription ?? "",
    canonicalUrl: seo?.canonicalUrl ?? "",
    ogTitle: seo?.ogTitle ?? "",
    ogDescription: seo?.ogDescription ?? "",
    ogImageUrl: seo?.ogImageUrl ?? "",
    noIndex: Boolean(seo?.noIndex),
    scheduledFor: page?.scheduledFor ? page.scheduledFor.slice(0, 16) : "",
  };
  return { page, sections, meta };
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}
