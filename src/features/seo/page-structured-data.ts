import type { FaqItem } from "@/types/content";
import { buildBreadcrumbJsonLd, buildFaqPageJsonLd, getCanonicalSiteUrl } from "@/features/seo/json-ld";

/**
 * Phase 44 (C7) — structured data must describe what the page SHOWS:
 * - BreadcrumbList on every page except home (same labels as the visible breadcrumb);
 * - FAQPage only from FAQs that are visible on that page;
 * - Organization + WebSite only on the home page (see app/(website)/page.tsx);
 * - never aggregateRating / Review (no real, verifiable reviews on the site).
 */

export interface VisibleCrumb {
  label: string;
  href?: string;
}

/** Home → visible crumbs (with their links) → this page. */
export function breadcrumbTrail(path: string, crumbs: readonly VisibleCrumb[] | undefined): { name: string; path: string }[] {
  const list = (crumbs ?? []).filter((c) => c && c.label?.trim());
  const trail: { name: string; path: string }[] = [{ name: "Home", path: "/" }];
  list.forEach((c, i) => {
    const last = i === list.length - 1;
    const href = last ? path : c.href;
    if (href && href.startsWith("/") && href !== "/") trail.push({ name: c.label.trim(), path: href.split(/[?#]/)[0] });
  });
  if (trail.length === 1 && path !== "/") trail.push({ name: path.replace(/^\//, ""), path });
  return trail;
}

/** FAQs with a real question and answer (FAQPage needs both). */
export function faqsForSchema<T extends Pick<FaqItem, "question" | "answer">>(faqs: readonly T[] | undefined): T[] {
  return (faqs ?? []).filter((f) => f && f.question?.trim() && f.answer?.trim());
}

export function innerPageStructuredData(input: {
  path: string;
  breadcrumbs?: readonly VisibleCrumb[];
  faqsShown?: readonly FaqItem[];
  baseUrl?: string;
}): Record<string, unknown>[] {
  const baseUrl = input.baseUrl ?? getCanonicalSiteUrl();
  const out: Record<string, unknown>[] = [buildBreadcrumbJsonLd(breadcrumbTrail(input.path, input.breadcrumbs), baseUrl)];
  const faqs = faqsForSchema(input.faqsShown);
  if (faqs.length > 0) out.push(buildFaqPageJsonLd(faqs));
  return out;
}

/** True when some structured data claims ratings / reviews (never allowed). */
export function containsRatingClaims(data: unknown): boolean {
  return /"(aggregateRating|reviewRating|review)"\s*:/i.test(JSON.stringify(data ?? null));
}
