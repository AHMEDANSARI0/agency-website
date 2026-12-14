import { after } from "next/server";
import { isNetlifyPurgeAvailable, purgeNetlifyCdnCache } from "@/lib/cache/netlify-purge";

/**
 * Phase 35 — shared by the public cache helpers and the database runtime (no
 * database imports here, so there is no import cycle).
 */

/**
 * The literal path plus its URL-encoded form: Netlify tags cached HTML with the
 * encoded path, so both are revalidated (opennextjs-netlify #3589).
 */
export function pathVariants(p: string): string[] {
  let encoded = p;
  try {
    encoded = encodeURI(decodeURI(p));
  } catch {
    // Malformed escape sequence: keep the literal path only.
  }
  return encoded === p ? [p] : [p, encoded];
}

/** One purge per publish: later revalidations within the window share it (self-healing). */
let cdnPurgeScheduledAt = 0;

/**
 * After the response is sent, purge Netlify's CDN as a safety net so an Admin
 * "Publish" never leaves an old HTML copy at the edge / Durable cache.
 * No-op off Netlify (local, Cloudflare) and outside a request.
 */
export function scheduleCdnPurge(): void {
  if (!isNetlifyPurgeAvailable() || Date.now() - cdnPurgeScheduledAt < 1_000) return;
  try {
    after(async () => {
      // Let Next.js persist the revalidated tags first, then empty the CDN.
      await new Promise((resolve) => setTimeout(resolve, 250));
      await purgeNetlifyCdnCache({ force: true });
    });
    cdnPurgeScheduledAt = Date.now();
  } catch {
    // Outside a request (build, scripts): nothing is cached at the CDN yet.
  }
}

export function resetCdnPurgeScheduleForTests(): void {
  cdnPurgeScheduledAt = 0;
}
