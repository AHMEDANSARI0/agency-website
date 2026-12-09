import { notFound } from "next/navigation";

/**
 * Unknown multi-segment public URLs (Phase 24.1).
 *
 * Single-segment URLs already reach `[pageSlug]`, which calls notFound().
 * Deeper unknown URLs land here, so every public 404 renders inside the
 * website layout with the shared navbar and footer. The root `not-found.tsx`
 * can then stay tiny, which keeps the 404 tree out of every page's RSC payload.
 * Rendered per request so random URLs never fill the ISR cache.
 */
export const dynamic = "force-dynamic";

export default function WebsiteMissingRoute(): never {
  notFound();
}
