/**
 * Per-request database scope (Cloudflare Workers compatibility).
 *
 * Cloudflare Workers forbids touching I/O objects (sockets, streams, pending
 * promises) that were created while handling a *different* request — reusing a
 * pooled postgres.js connection fails with "Cannot perform I/O on behalf of a
 * different request". On Workers every request therefore gets its own Postgres
 * client, concurrency slots and in-flight read map. On Node.js (Vercel,
 * `next start`) a single shared scope keeps the existing pooled behaviour.
 */
import type postgres from "postgres";

export interface PgScope {
  client: ReturnType<typeof postgres> | null;
  url: string;
  activeOps: number;
  waiters: Array<() => void>;
  inFlight: Map<string, Promise<unknown>>;
}

interface CloudflareRequestContext {
  env?: Record<string, unknown>;
  ctx?: unknown;
}

/** Set per request by the OpenNext Cloudflare adapter (an AsyncLocalStorage-backed getter). */
const CLOUDFLARE_CONTEXT = Symbol.for("__cloudflare-context__");

const createScope = (): PgScope => ({
  client: null,
  url: "",
  activeOps: 0,
  waiters: [],
  inFlight: new Map(),
});

const sharedScope = createScope();
const requestScopes = new WeakMap<object, PgScope>();

export function isCloudflareWorkersRuntime(): boolean {
  return typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
}

function cloudflareRequestContext(): CloudflareRequestContext | undefined {
  const store = (globalThis as Record<symbol, unknown>)[CLOUDFLARE_CONTEXT];
  return store && typeof store === "object" ? (store as CloudflareRequestContext) : undefined;
}

export function currentPgScope(): PgScope {
  if (!isCloudflareWorkersRuntime()) return sharedScope;
  const requestContext = cloudflareRequestContext();
  // Outside a request (should not happen on OpenNext) fall back to a throwaway scope.
  if (!requestContext) return createScope();
  let scope = requestScopes.get(requestContext);
  if (!scope) {
    scope = createScope();
    requestScopes.set(requestContext, scope);
  }
  return scope;
}

/**
 * Connection string of an optional Cloudflare Hyperdrive binding named `HYPERDRIVE`
 * (pooled, region-local connections to Supabase). Null on Node.js or without the binding.
 */
export function hyperdriveConnectionString(): string | null {
  if (!isCloudflareWorkersRuntime()) return null;
  const binding = cloudflareRequestContext()?.env?.HYPERDRIVE as
    | { connectionString?: unknown }
    | undefined;
  const value = binding?.connectionString;
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
