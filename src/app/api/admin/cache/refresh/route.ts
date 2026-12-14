import { NextResponse } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth/server";
import { revalidateAllPublicContent, revalidatePublicContent } from "@/lib/cache/public-cache";
import { isNetlifyPurgeAvailable } from "@/lib/cache/netlify-purge";
import { invalidatePgKvBundle, invalidatePgPublicCatalog } from "@/lib/database/runtime";

export const dynamic = "force-dynamic";

/** Public paths only: "/", "/about", "/my-page" — no admin/api, no query strings. */
const SAFE_PUBLIC_PATH = /^\/(?!admin(?:\/|$)|api(?:\/|$)|_next(?:\/|$))[a-z0-9\-/]{0,120}$/;

/**
 * Phase 35 — "Refresh live site". Called by the Admin a few seconds after a
 * publish (and by the manual button): drops this instance's short database
 * memos, re-revalidates every public page and purges Netlify's CDN (after the
 * response), then
 * returns the server time. Any page rendered after `serverNow` is guaranteed
 * to show the published content.
 */
export async function POST(request: Request) {
  const auth = await requireAdminApiAuth(request, "dashboard:view");
  if (!auth.ok) return auth.response;

  let paths: string[] = [];
  try {
    const body = (await request.json().catch(() => ({}))) as { paths?: unknown };
    if (Array.isArray(body.paths)) {
      paths = body.paths
        .filter((p): p is string => typeof p === "string" && SAFE_PUBLIC_PATH.test(p))
        .slice(0, 20);
    }
  } catch {
    paths = [];
  }

  invalidatePgKvBundle();
  invalidatePgPublicCatalog();
  revalidateAllPublicContent();
  if (paths.length > 0) revalidatePublicContent([], paths);
  // revalidate*() above schedules the Netlify CDN purge right after this response.
  const cdn = isNetlifyPurgeAvailable() ? "purge_scheduled" : "not_netlify";

  return NextResponse.json(
    { ok: true, serverNow: Date.now(), cdn, paths },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
