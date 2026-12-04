import type { PageDocument } from "@/types/content";

/**
 * Determines whether a PageDocument should be visible on the live public storefront.
 * - "published" (or legacy partial test stubs omitting status): live
 * - "scheduled": live once scheduledFor timestamp has passed
 * - "draft" | "review" | "archived": never live on public routes
 */
export function isPageDocumentLive(
  doc: PageDocument | null | undefined,
  nowMs: number = Date.now()
): doc is PageDocument {
  if (!doc) return false;
  if (doc.status === undefined || doc.status === "published") return true;
  if (doc.status === "scheduled" && doc.scheduledFor) {
    const scheduledTs = Date.parse(doc.scheduledFor);
    return Number.isFinite(scheduledTs) && scheduledTs <= nowMs;
  }
  return false;
}
