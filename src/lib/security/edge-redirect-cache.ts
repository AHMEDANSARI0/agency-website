import { isSafeRedirectRule, safeRedirectDestination } from "@/lib/security/redirect-safety";

/** Small per-isolate cache; it never retains expired rules if refresh fails. */
interface EdgeRedirect {
  destinationPath: string;
  permanent: boolean;
}
interface CacheEntry {
  origin: string;
  expiresAt: number;
  map: Map<string, EdgeRedirect>;
}

const SUCCESS_TTL_MS = 15_000;
const FAILURE_RETRY_MS = 2_000;
let cached: CacheEntry | null = null;
let pending: { origin: string; promise: Promise<CacheEntry> } | null = null;

/** Cloudflare Workers request context set by the OpenNext adapter (absent on Vercel/Node). */
const CLOUDFLARE_CONTEXT = Symbol.for("__cloudflare-context__");

interface ServiceBinding {
  fetch(input: string, init?: RequestInit): Promise<Response>;
}

function workerSelfReference(): ServiceBinding | null {
  const store = (globalThis as Record<symbol, unknown>)[CLOUDFLARE_CONTEXT] as
    | { env?: { WORKER_SELF_REFERENCE?: ServiceBinding } }
    | undefined;
  const binding = store?.env?.WORKER_SELF_REFERENCE;
  return binding && typeof binding.fetch === "function" ? binding : null;
}

export function invalidateEdgeRedirectCache(): void {
  cached = null;
  pending = null;
}

export function normalizeRedirectPath(pathname: string): string {
  const trimmed = pathname.trim().replace(/\/+$/, "");
  return (trimmed || "/").toLowerCase();
}

async function refresh(origin: string): Promise<CacheEntry> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 600);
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
    const map = new Map<string, EdgeRedirect>();
    for (const rule of data.rules) {
      if (!rule || typeof rule !== "object" || typeof rule.sourcePath !== "string" ||
          typeof rule.destinationPath !== "string" || typeof rule.permanent !== "boolean") {
        throw new Error("Invalid redirect rule");
      }
      const destinationPath = safeRedirectDestination(rule.destinationPath);
      if (!isSafeRedirectRule(rule.sourcePath, rule.destinationPath) || !destinationPath) continue;
      map.set(normalizeRedirectPath(rule.sourcePath), {
        destinationPath,
        permanent: rule.permanent,
      });
    }
    return { origin, expiresAt: Date.now() + SUCCESS_TTL_MS, map };
  } catch {
    return { origin, expiresAt: Date.now() + FAILURE_RETRY_MS, map: new Map() };
  } finally {
    clearTimeout(timer);
  }
}

export async function lookupEdgeRedirect(origin: string, pathname: string): Promise<EdgeRedirect | null> {
  let entry = cached;
  if (!entry || entry.origin !== origin || Date.now() >= entry.expiresAt) {
    // Workers forbid sharing in-flight I/O between requests, so only dedupe on Node.js.
    if (!pending || pending.origin !== origin || workerSelfReference()) {
      const promise = refresh(origin);
      pending = { origin, promise };
    }
    const current = pending;
    entry = await current.promise;
    // An overlapping request for another origin must not install its result as ours.
    if (pending === current) {
      cached = entry;
      pending = null;
    }
  }
  return entry.map.get(normalizeRedirectPath(pathname)) ?? null;
}
