import { isSafeRedirectRule, safeRedirectDestination } from "@/lib/security/redirect-safety";

/**
 * Admin redirect rules for the middleware (Phase 31).
 *
 * Before Phase 31 the middleware fetched /api/redirects (a second Worker invocation
 * plus a PostgreSQL query) every 15 s per isolate and waited up to 600 ms for it on
 * the request path. Lookups are now answered from memory without blocking:
 *
 *   1. per-isolate memory      (fresh for MEMORY_TTL_MS)
 *   2. build snapshot          (rules baked in at build time via next.config `env`)
 *   3. Cloudflare Cache API    (shared per data centre, SHARED_TTL_SECONDS)
 *   4. /api/redirects          (PostgreSQL) — only when 1–3 have nothing fresh
 *
 * Stale data is served while a refresh runs in the background (ctx.waitUntil), so
 * the database is touched at most about once per SHARED_TTL_SECONDS per data centre.
 * Only a runtime with no build snapshot and no cached copy (Node.js / `next dev`,
 * a build without database access) still waits for the first fetch, like before.
 * Admin redirect saves clear the memory and this data centre's Cache API entry.
 */
interface EdgeRedirect {
  destinationPath: string;
  permanent: boolean;
}
interface CacheEntry {
  origin: string;
  /** Time until which the map is considered fresh; afterwards it is refreshed in the background. */
  freshUntil: number;
  map: Map<string, EdgeRedirect>;
}

export const MEMORY_TTL_MS = 60_000;
/** Node.js / no snapshot and no Cache API: unchanged pre-Phase-31 timing. */
const LEGACY_TTL_MS = 15_000;
export const SHARED_TTL_SECONDS = 300;
const FAILURE_RETRY_MS = 30_000;
const BLOCKING_FAILURE_RETRY_MS = 2_000;
const BLOCKING_TIMEOUT_MS = 600;
const BACKGROUND_TIMEOUT_MS = 5_000;
const CACHE_READ_TIMEOUT_MS = 150;
const SHARED_CACHE_PATH = "/__montolab/edge-redirects-v1";

let cached: CacheEntry | null = null;
let pending: { origin: string; promise: Promise<CacheEntry> } | null = null;
let backgroundSince = 0;

/** Cloudflare Workers request context set by the OpenNext adapter (absent on Vercel/Node). */
const CLOUDFLARE_CONTEXT = Symbol.for("__cloudflare-context__");

interface ServiceBinding {
  fetch(input: string, init?: RequestInit): Promise<Response>;
}
interface CloudflareStore {
  env?: { WORKER_SELF_REFERENCE?: ServiceBinding };
  ctx?: { waitUntil?: (promise: Promise<unknown>) => void };
}
interface SharedCache {
  match(key: string): Promise<Response | undefined>;
  put(key: string, response: Response): Promise<void>;
  delete(key: string): Promise<boolean>;
}

function cloudflareStore(): CloudflareStore | undefined {
  return (globalThis as Record<symbol, unknown>)[CLOUDFLARE_CONTEXT] as CloudflareStore | undefined;
}

function workerSelfReference(): ServiceBinding | null {
  const binding = cloudflareStore()?.env?.WORKER_SELF_REFERENCE;
  return binding && typeof binding.fetch === "function" ? binding : null;
}

/** caches.default exists on Cloudflare Workers only (no-op on *.workers.dev hosts). */
function sharedCache(): SharedCache | null {
  if (!cloudflareStore()) return null;
  try {
    const store = (globalThis as { caches?: { default?: SharedCache } }).caches?.default;
    return store && typeof store.match === "function" ? store : null;
  } catch {
    return null;
  }
}

function sharedCacheKey(origin: string): string {
  return `${origin.replace(/\/+$/, "")}${SHARED_CACHE_PATH}`;
}

function runInBackground(promise: Promise<unknown>): void {
  const guarded = promise.catch(() => undefined);
  try {
    cloudflareStore()?.ctx?.waitUntil?.(guarded);
  } catch {
    /* Node.js keeps the promise alive on its own */
  }
}

export function normalizeRedirectPath(pathname: string): string {
  const trimmed = pathname.trim().replace(/\/+$/, "");
  return (trimmed || "/").toLowerCase();
}

/**
 * Same filtering as /api/redirects: active, safe rules only. Throws on a malformed payload.
 * Accepts both the /api/redirects shape and raw snapshot rows (with isActive).
 */
export function buildRedirectMap(rules: unknown): Map<string, EdgeRedirect> {
  if (!Array.isArray(rules)) throw new Error("Invalid redirect rules");
  const map = new Map<string, EdgeRedirect>();
  for (const rule of rules) {
    if (!rule || typeof rule !== "object" || typeof rule.sourcePath !== "string" ||
        typeof rule.destinationPath !== "string" || typeof rule.permanent !== "boolean") {
      throw new Error("Invalid redirect rule");
    }
    if ("isActive" in rule && rule.isActive === false) continue;
    const destinationPath = safeRedirectDestination(rule.destinationPath);
    if (!isSafeRedirectRule(rule.sourcePath, rule.destinationPath) || !destinationPath) continue;
    map.set(normalizeRedirectPath(rule.sourcePath), {
      destinationPath,
      permanent: rule.permanent,
    });
  }
  return map;
}

/**
 * Rules baked in by next.config.ts from the build snapshot (null when the build had no
 * database snapshot). Read lazily so tests can set the variable.
 */
export function buildSnapshotRedirects(raw = process.env.MONTOLAB_EDGE_REDIRECTS): Map<string, EdgeRedirect> | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    return buildRedirectMap(JSON.parse(raw));
  } catch {
    return null;
  }
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), ms); }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function readSharedCache(origin: string): Promise<Map<string, EdgeRedirect> | null> {
  const store = sharedCache();
  if (!store) return null;
  try {
    const hit = await withTimeout(store.match(sharedCacheKey(origin)), CACHE_READ_TIMEOUT_MS);
    if (!hit || !hit.ok) return null;
    const data: unknown = await hit.json();
    return data && typeof data === "object" && "rules" in data ? buildRedirectMap(data.rules) : null;
  } catch {
    return null;
  }
}

async function writeSharedCache(origin: string, rules: unknown[]): Promise<void> {
  const store = sharedCache();
  if (!store) return;
  try {
    await store.put(
      sharedCacheKey(origin),
      new Response(JSON.stringify({ rules }), {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": `public, max-age=${SHARED_TTL_SECONDS}`,
        },
      })
    );
  } catch {
    /* cache is an optimisation only */
  }
}

/** Fetches /api/redirects (PostgreSQL). Returns the raw rules and the map, or throws. */
async function fetchRules(origin: string, timeoutMs: number): Promise<{ rules: unknown[]; map: Map<string, EdgeRedirect> }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const init: RequestInit = {
      signal: controller.signal,
      cache: "no-store",
      headers: { "x-montolab-edge-internal": "1" },
    };
    // On Cloudflare a Worker cannot fetch its own public hostname; use the self service binding.
    const self = workerSelfReference();
    const response = self
      ? await self.fetch(`${origin}/api/redirects`, { ...init, cache: undefined })
      : await fetch(`${origin}/api/redirects`, init);
    if (!response.ok) throw new Error("Redirect rules unavailable");
    const data: unknown = await response.json();
    if (!data || typeof data !== "object" || !("rules" in data) || !Array.isArray(data.rules)) {
      throw new Error("Invalid redirect rules");
    }
    return { rules: data.rules, map: buildRedirectMap(data.rules) };
  } finally {
    clearTimeout(timer);
  }
}

/** Blocking first load (no snapshot, no cached copy): the pre-Phase-31 behaviour. */
async function blockingRefresh(origin: string): Promise<CacheEntry> {
  try {
    const { rules, map } = await fetchRules(origin, BLOCKING_TIMEOUT_MS);
    const store = sharedCache();
    if (store) runInBackground(writeSharedCache(origin, rules));
    return { origin, freshUntil: Date.now() + (store ? MEMORY_TTL_MS : LEGACY_TTL_MS), map };
  } catch {
    return { origin, freshUntil: Date.now() + BLOCKING_FAILURE_RETRY_MS, map: new Map() };
  }
}

/** Background refresh: shared cache first, PostgreSQL only on a miss. Keeps the last good map on failure. */
async function backgroundRefresh(origin: string): Promise<void> {
  try {
    const shared = await readSharedCache(origin);
    if (shared) {
      if (!cached || cached.origin === origin) cached = { origin, freshUntil: Date.now() + MEMORY_TTL_MS, map: shared };
      return;
    }
    const { rules, map } = await fetchRules(origin, BACKGROUND_TIMEOUT_MS);
    if (!cached || cached.origin === origin) cached = { origin, freshUntil: Date.now() + MEMORY_TTL_MS, map };
    await writeSharedCache(origin, rules);
  } catch {
    if (cached && cached.origin === origin) cached = { ...cached, freshUntil: Date.now() + FAILURE_RETRY_MS };
  } finally {
    backgroundSince = 0;
  }
}

function scheduleBackgroundRefresh(origin: string): void {
  const now = Date.now();
  // One refresh at a time per isolate; a stuck one is superseded after the timeout.
  if (backgroundSince && now - backgroundSince < BACKGROUND_TIMEOUT_MS + 1_000) return;
  backgroundSince = now;
  runInBackground(backgroundRefresh(origin));
}

async function coldEntry(origin: string): Promise<CacheEntry> {
  // No await before `pending` is set on Node.js, so concurrent lookups share one fetch.
  if (sharedCache()) {
    const shared = await readSharedCache(origin);
    if (shared) return { origin, freshUntil: Date.now() + MEMORY_TTL_MS, map: shared };
  }
  const snapshot = buildSnapshotRedirects();
  // Serve the build snapshot right away and refresh it in the background.
  if (snapshot) return { origin, freshUntil: 0, map: snapshot };
  // Workers forbid sharing in-flight I/O between requests, so only dedupe on Node.js.
  if (!pending || pending.origin !== origin || workerSelfReference()) {
    pending = { origin, promise: blockingRefresh(origin) };
  }
  const current = pending;
  const entry = await current.promise;
  if (pending === current) pending = null;
  return entry;
}

export async function lookupEdgeRedirect(origin: string, pathname: string): Promise<EdgeRedirect | null> {
  let entry = cached;
  if (!entry || entry.origin !== origin) {
    entry = await coldEntry(origin);
    // An overlapping request for another origin must not install its result as ours.
    if (!cached || cached.origin !== origin || cached.freshUntil < entry.freshUntil) cached = entry;
  } else if (Date.now() >= entry.freshUntil && !buildSnapshotRedirects() && !sharedCache()) {
    // Node.js / no snapshot: same blocking refresh as before Phase 31.
    entry = await coldEntry(origin);
    cached = entry;
  }
  if (Date.now() >= entry.freshUntil) scheduleBackgroundRefresh(origin);
  return entry.map.get(normalizeRedirectPath(pathname)) ?? null;
}

/**
 * Called after Admin redirect changes. Clears this isolate's memory and the Cache API
 * entry of this data centre; other data centres pick the change up within
 * SHARED_TTL_SECONDS + MEMORY_TTL_MS.
 */
export function invalidateEdgeRedirectCache(origins: Array<string | undefined> = []): void {
  const known = cached?.origin;
  cached = null;
  pending = null;
  backgroundSince = 0;
  const store = sharedCache();
  if (!store) return;
  const keys = new Set(
    [known, process.env.NEXT_PUBLIC_SITE_URL, ...origins]
      .filter((value): value is string => typeof value === "string" && /^https?:\/\//i.test(value.trim()))
      .map((value) => sharedCacheKey(new URL(value.trim()).origin))
  );
  for (const key of keys) runInBackground(store.delete(key));
}
