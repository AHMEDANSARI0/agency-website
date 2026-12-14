import type { PageDocument } from "@/types/content";
import { PREVIEWABLE_SITE_ROUTES } from "@/features/admin/page-builder/studio-routes";
import { NEURAL_HOME_SLUG } from "@/features/home-neural/neural-blocks";
import { customPagePath, isCustomPageSlug, listCustomPages } from "@/features/pages/custom-pages";

/** Phase 35 — one row of Admin → Pages. */
export interface PageListRow {
  slug: string;
  title: string;
  path: string;
  kind: "built-in" | "custom";
  doc: PageDocument | null;
  state: "default" | "live" | "live-changes" | "scheduled" | "draft";
  stateLabel: string;
}

function hasUnpublishedChanges(doc: PageDocument): boolean {
  const draftSections = doc.draftSections ?? doc.sections;
  const draftSeo = doc.draftSeo ?? doc.seo;
  return (
    JSON.stringify(draftSections) !== JSON.stringify(doc.sections) ||
    JSON.stringify(draftSeo ?? {}) !== JSON.stringify(doc.seo ?? {})
  );
}

export function pageRowState(
  doc: PageDocument | null,
  kind: PageListRow["kind"]
): Pick<PageListRow, "state" | "stateLabel"> {
  if (!doc) return { state: "default", stateLabel: "Live · default content" };
  if (doc.status === "published" || doc.status === undefined) {
    return hasUnpublishedChanges(doc)
      ? { state: "live-changes", stateLabel: "Live · unpublished changes" }
      : { state: "live", stateLabel: "Live" };
  }
  if (doc.status === "scheduled") {
    const when = doc.scheduledFor ? new Date(doc.scheduledFor) : null;
    return {
      state: "scheduled",
      stateLabel: when && Number.isFinite(when.getTime())
        ? `Scheduled · ${when.toLocaleString()}`
        : "Scheduled",
    };
  }
  return {
    state: "draft",
    stateLabel: kind === "custom" ? "Draft · not online" : "Draft · visitors see the default page",
  };
}

/** Every page the owner can manage: built-in routes first, then created pages. */
export function buildPageList(pages: PageDocument[]): PageListRow[] {
  const builtIn = PREVIEWABLE_SITE_ROUTES.filter((r) => r.slug !== NEURAL_HOME_SLUG).map(
    (route): PageListRow => {
      const doc = pages.find((p) => p.slug === route.slug) ?? null;
      return {
        slug: route.slug,
        title: doc?.title || route.label.split(" (")[0],
        path: route.path,
        kind: "built-in",
        doc,
        ...pageRowState(doc, "built-in"),
      };
    }
  );
  const custom = listCustomPages(pages)
    .filter((p) => isCustomPageSlug(p.slug))
    .map(
      (doc): PageListRow => ({
        slug: doc.slug,
        title: doc.title,
        path: customPagePath(doc.slug),
        kind: "custom",
        doc,
        ...pageRowState(doc, "custom"),
      })
    );
  return [...builtIn, ...custom];
}

export interface PageDetailsForm {
  title: string;
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
  ogTitle: string;
  ogDescription: string;
  ogImageUrl: string;
  noIndex: boolean;
  /** `datetime-local` value ("2026-12-01T09:00") or "". */
  scheduledFor: string;
}

function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function pageDetailsForm(row: PageListRow): PageDetailsForm {
  const seo = row.doc?.draftSeo ?? row.doc?.seo;
  return {
    title: row.title,
    seoTitle: seo?.seoTitle ?? "",
    seoDescription: seo?.seoDescription ?? "",
    canonicalUrl: seo?.canonicalUrl ?? "",
    ogTitle: seo?.ogTitle ?? "",
    ogDescription: seo?.ogDescription ?? "",
    ogImageUrl: seo?.ogImageUrl ?? "",
    noIndex: Boolean(seo?.noIndex),
    scheduledFor: toLocalInput(row.doc?.scheduledFor),
  };
}

/** Body for PATCH /api/admin/pages. */
export function pageDetailsPayload(
  slug: string,
  form: PageDetailsForm,
  action: "save" | "publish" | "unpublish"
) {
  return {
    slug,
    action,
    title: form.title.trim() || undefined,
    scheduledFor: form.scheduledFor ? new Date(form.scheduledFor).toISOString() : null,
    seo: {
      seoTitle: form.seoTitle.trim(),
      seoDescription: form.seoDescription.trim(),
      canonicalUrl: form.canonicalUrl.trim(),
      ogTitle: form.ogTitle.trim(),
      ogDescription: form.ogDescription.trim(),
      ogImageUrl: form.ogImageUrl.trim(),
      noIndex: form.noIndex,
    },
  };
}
