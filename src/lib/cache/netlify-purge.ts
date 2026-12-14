/**
 * Phase 35 — purge Netlify's CDN (edge + Durable cache) after an Admin publish.
 *
 * The Next.js adapter already purges the cache tags of every revalidated path,
 * but a whole-site purge is a cheap safety net: it removes any HTML copy whose
 * tags did not match (e.g. encoded paths, opennextjs-netlify #3589) so the next
 * visitor always reaches the freshly revalidated page.
 *
 * Netlify injects NETLIFY_PURGE_API_TOKEN and SITE_ID into every function at
 * runtime (nothing to configure). Outside Netlify — Cloudflare, `next start`,
 * tests — this is a no-op. The token is only ever sent to api.netlify.com.
 */

export type NetlifyPurgeResult = "purged" | "skipped" | "failed";

const PURGE_ENDPOINT = "https://api.netlify.com/api/v1/purge";
const PURGE_TIMEOUT_MS = 3_000;
/** Several revalidations in one publish → one purge per instance per window. */
const PURGE_DEBOUNCE_MS = 1_500;

let lastPurgeAt = 0;
let inFlight: Promise<NetlifyPurgeResult> | null = null;

type PurgeEnv = Record<string, string | undefined>;

/** `env` is only passed by tests; real calls read the function's environment. */
function purgeCredentials(env?: PurgeEnv): { token: string; siteId: string } | null {
  if (!env && (Boolean(process.env.VITEST) || process.env.NODE_ENV === "test")) return null;
  const source = env ?? process.env;
  const token = source.NETLIFY_PURGE_API_TOKEN?.trim();
  const siteId = source.SITE_ID?.trim();
  if (!token || !siteId) return null;
  return { token, siteId };
}

export function isNetlifyPurgeAvailable(env?: PurgeEnv): boolean {
  return purgeCredentials(env) !== null;
}

/** Purges every cached response of this Netlify site. Never throws. */
export async function purgeNetlifyCdnCache(
  options: { force?: boolean; fetcher?: typeof fetch; env?: PurgeEnv } = {}
): Promise<NetlifyPurgeResult> {
  const credentials = purgeCredentials(options.env);
  if (!credentials) return "skipped";

  const now = Date.now();
  if (inFlight) return inFlight;
  if (!options.force && now - lastPurgeAt < PURGE_DEBOUNCE_MS) return "purged";

  const fetcher = options.fetcher ?? fetch;
  inFlight = (async (): Promise<NetlifyPurgeResult> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PURGE_TIMEOUT_MS);
    try {
      const res = await fetcher(PURGE_ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${credentials.token}`,
          "Content-Type": "application/json; charset=utf8",
          "User-Agent": "montolab-admin-publish",
        },
        body: JSON.stringify({ site_id: credentials.siteId }),
        signal: controller.signal,
        cache: "no-store",
      });
      if (res.ok) {
        lastPurgeAt = Date.now();
        return "purged";
      }
      console.warn(`[montolab:cache] Netlify purge returned HTTP ${res.status}`);
      return "failed";
    } catch (err) {
      console.warn(
        `[montolab:cache] Netlify purge failed: ${err instanceof Error ? err.name : "error"}`
      );
      return "failed";
    } finally {
      clearTimeout(timer);
      inFlight = null;
    }
  })();
  return inFlight;
}

/** Test hook. */
export function resetNetlifyPurgeStateForTests(): void {
  lastPurgeAt = 0;
  inFlight = null;
}
