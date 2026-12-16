import type { PageDocument } from "@/types/content";

/**
 * Phase 43 (C2) — the sitemap `lastmod` of a page must change only when what
 * visitors (and Google) see changes: the live title, status, schedule, sections
 * or SEO. Saving a draft, or re-saving the same content, keeps the old date.
 */
export function pageLiveFingerprint(page: Pick<PageDocument, "title" | "status" | "scheduledFor" | "sections" | "seo">): string {
  return stableStringify([page.title ?? "", page.status ?? "", page.scheduledFor ?? null, page.sections ?? [], page.seo ?? {}]);
}

/**
 * JSON with sorted object keys: PostgreSQL jsonb re-orders keys, so the stored
 * copy and a freshly built copy of the same content must still compare equal.
 * `undefined` values are dropped, like JSON.stringify does.
 */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map((v) => (v === undefined ? "null" : stableStringify(v))).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined && typeof v !== "function")
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(",")}}`;
}

/** When the live content last changed (undefined while a new page was never live). */
export function resolveLiveUpdatedAt(
  next: PageDocument,
  previous: PageDocument | null | undefined,
  nowIso: string
): string | undefined {
  const everLive = (p: PageDocument) => p.status === "published" || p.status === "scheduled" || (p.sections?.length ?? 0) > 0;
  if (!previous) return everLive(next) ? nowIso : next.liveUpdatedAt;
  if (pageLiveFingerprint(next) !== pageLiveFingerprint(previous)) return everLive(next) || everLive(previous) ? nowIso : undefined;
  return previous.liveUpdatedAt ?? next.liveUpdatedAt ?? previous.updatedAt;
}

/** The date the sitemap should show for a page. */
export function pageSitemapDate(page: Pick<PageDocument, "liveUpdatedAt" | "updatedAt"> | null | undefined): string | undefined {
  return page ? page.liveUpdatedAt || page.updatedAt || undefined : undefined;
}
