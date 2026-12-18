import { headers } from "next/headers";
import { after } from "next/server";
import { db } from "@/lib/database";
import { getCanonicalSiteUrl } from "@/features/seo/json-ld";
import type { UserRole } from "@/types/auth";

/**
 * Phase 43 (C3) — IndexNow (free; used by Bing, Yandex, Seznam, Naver and others;
 * NOT by Google — Google discovers pages through the sitemap and links).
 *
 * - The key comes from the INDEXNOW_KEY env var (8–128 letters, digits or dashes)
 *   and is served at https://<site>/<INDEXNOW_KEY>.txt (next.config rewrite ->
 *   /api/indexnow-key/<name>).
 * - Publish / update / unpublish / delete of a public item sends its URL(s) AFTER
 *   the Admin response (next/server `after`), so saving is never delayed.
 * - Production host only: the Admin request must come in on the canonical host,
 *   so deploy previews, *.netlify.app and local builds never ping.
 * - URLs are de-duplicated and rate-limited; errors are logged, never thrown.
 * - Every attempt is written to the Admin audit log.
 */
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
const KEY_PATTERN = /^[A-Za-z0-9-]{8,128}$/;
/** The same URL is not sent again within this window (publish + quick re-save). */
export const INDEXNOW_URL_COOLDOWN_MS = 60_000;
/** At most this many pings per minute per server instance. */
export const INDEXNOW_MAX_PINGS_PER_MINUTE = 20;
const MAX_URLS_PER_PING = 100;
/**
 * Phase 47: the host that pings is the host of NEXT_PUBLIC_SITE_URL (the
 * canonical site URL), so another domain works without a code change.
 * INDEXNOW_HOST (optional) pins it explicitly. Platform preview hosts never ping.
 */
const PREVIEW_HOST = /(^|\.)(netlify\.app|vercel\.app|pages\.dev|workers\.dev|onrender\.com|herokuapp\.com|fly\.dev|e2b\.app|ngrok(-free)?\.app|trycloudflare\.com)$/i;

/** The host IndexNow pings for: INDEXNOW_HOST, else the site URL's host ("" when none). */
export function resolveIndexNowHost(siteUrl: string, override?: string | null): string {
  const pinned = String(override ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (pinned) return pinned;
  try {
    return new URL(siteUrl).host.toLowerCase();
  } catch {
    return "";
  }
}

/** The configured key, or null when IndexNow is off / the key is malformed. */
export function readIndexNowKey(env: Record<string, string | undefined> = process.env): string | null {
  const key = (env.INDEXNOW_KEY || "").trim();
  return KEY_PATTERN.test(key) ? key : null;
}

/** True for the `<key>` part of `/<key>.txt` when it is the configured key. */
export function isIndexNowKeyFile(name: string, env: Record<string, string | undefined> = process.env): boolean {
  const key = readIndexNowKey(env);
  return Boolean(key) && name === key;
}

export type IndexNowSkipReason = "no-key" | "not-production" | "non-canonical-host" | "no-urls" | "rate-limited";

/** Only the live site on its canonical host pings. */
export function indexNowEligibility(input: {
  requestHost: string | null | undefined;
  siteUrl: string;
  key: string | null;
  nodeEnv?: string;
  productionHost?: string;
}): { ok: true; origin: string } | { ok: false; reason: IndexNowSkipReason } {
  if (!input.key) return { ok: false, reason: "no-key" };
  if (input.nodeEnv !== "production") return { ok: false, reason: "not-production" };
  let site: URL;
  try {
    site = new URL(input.siteUrl);
  } catch {
    return { ok: false, reason: "not-production" };
  }
  if (site.protocol !== "https:" || /^(localhost|127\.|0\.0\.0\.0|\[::1\])/i.test(site.hostname)) {
    return { ok: false, reason: "not-production" };
  }
  const productionHost = resolveIndexNowHost(input.siteUrl, input.productionHost);
  if (!productionHost || site.host.toLowerCase() !== productionHost) return { ok: false, reason: "non-canonical-host" };
  if (PREVIEW_HOST.test(site.hostname)) return { ok: false, reason: "non-canonical-host" };
  const host = String(input.requestHost || "").trim().toLowerCase().replace(/:443$/, "");
  if (!host || host !== site.host.toLowerCase()) return { ok: false, reason: "non-canonical-host" };
  return { ok: true, origin: site.origin };
}

/** Absolute, de-duplicated public URLs on the site origin (no admin/api, no query). */
export function normalizeIndexNowUrls(paths: Array<string | null | undefined>, origin: string): string[] {
  const out = new Set<string>();
  for (const raw of paths) {
    if (!raw) continue;
    let url: URL;
    try {
      url = new URL(raw, `${origin}/`);
    } catch {
      continue;
    }
    if (url.origin !== origin || /^\/(admin|api)(\/|$)/i.test(url.pathname)) continue;
    const pathname = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : "/";
    out.add(`${origin}${pathname === "/" ? "" : pathname}` || origin);
    if (out.size >= MAX_URLS_PER_PING) break;
  }
  return [...out];
}

const recentUrls = new Map<string, number>();
let pingTimes: number[] = [];

/** Drops URLs sent within the cooldown; null when the per-minute budget is used up. */
export function takeIndexNowBudget(urls: string[], nowMs: number = Date.now()): string[] | null {
  pingTimes = pingTimes.filter((t) => nowMs - t < 60_000);
  if (pingTimes.length >= INDEXNOW_MAX_PINGS_PER_MINUTE) return null;
  for (const [u, t] of recentUrls) if (nowMs - t >= INDEXNOW_URL_COOLDOWN_MS) recentUrls.delete(u);
  const fresh = urls.filter((u) => !recentUrls.has(u));
  if (!fresh.length) return [];
  for (const u of fresh) recentUrls.set(u, nowMs);
  pingTimes.push(nowMs);
  return fresh;
}

export function resetIndexNowStateForTests(): void {
  recentUrls.clear();
  pingTimes = [];
}

export interface IndexNowResult {
  ok: boolean;
  status: number;
  error?: string;
}

/** One POST to the shared IndexNow endpoint. Never throws. */
export async function submitIndexNow(input: {
  urls: string[];
  key: string;
  origin: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): Promise<IndexNowResult> {
  const fetchImpl = input.fetchImpl ?? fetch;
  try {
    const res = await fetchImpl(INDEXNOW_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: new URL(input.origin).host,
        key: input.key,
        keyLocation: `${input.origin}/${input.key}.txt`,
        urlList: input.urls,
      }),
      signal: AbortSignal.timeout(input.timeoutMs ?? 8000),
    });
    // 200 = accepted, 202 = accepted (key check pending). 4xx/429 are reported, not retried.
    return { ok: res.status === 200 || res.status === 202, status: res.status };
  } catch (error) {
    return { ok: false, status: 0, error: error instanceof Error ? error.message.slice(0, 120) : "request failed" };
  }
}

export interface IndexNowActor {
  id: string;
  email: string;
  role: UserRole;
  ip?: string;
}

/** Public URL(s) whose visibility changed. `wasLive`/`isLive` decide if anything changed for search engines. */
export function changedPublicPaths(input: {
  path: string;
  previousPath?: string | null;
  wasLive: boolean;
  isLive: boolean;
  listPath?: string | null;
}): string[] {
  if (!input.wasLive && !input.isLive) return [];
  const paths = [input.path];
  if (input.previousPath && input.previousPath !== input.path && input.wasLive) paths.push(input.previousPath);
  if (input.listPath) paths.push(input.listPath);
  return paths;
}

/** Host of the current Admin request (null outside a request). */
async function currentRequestHost(): Promise<string | null> {
  try {
    const h = await headers();
    return h.get("x-forwarded-host") || h.get("host");
  } catch {
    return null;
  }
}

/** Blog posts are live when published, or scheduled and the time has come. */
export function isPublicItemLive(item: { status?: string | null; scheduledFor?: string | null } | null | undefined, nowMs: number = Date.now()): boolean {
  if (!item) return false;
  if (item.status === "published") return true;
  if (item.status === "scheduled" && item.scheduledFor) {
    const t = Date.parse(item.scheduledFor);
    return Number.isFinite(t) && t <= nowMs;
  }
  return false;
}

/**
 * Sends the URL(s) to IndexNow after the response. Returns what it decided
 * (for tests / logging). Never throws and never delays the Admin save.
 */
export async function queueIndexNow(input: {
  /** Defaults to the current request's Host header. */
  requestHost?: string | null;
  paths: Array<string | null | undefined>;
  actor: IndexNowActor;
  reason: string;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  schedule?: (task: () => Promise<void>) => void;
}): Promise<{ queued: boolean; reason?: IndexNowSkipReason; urls?: string[] }> {
  try {
    const requestHost = input.requestHost !== undefined ? input.requestHost : await currentRequestHost();
    const env = input.env ?? process.env;
    const key = readIndexNowKey(env);
    const gate = indexNowEligibility({ requestHost, siteUrl: getCanonicalSiteUrl(), key, nodeEnv: env.NODE_ENV, productionHost: env.INDEXNOW_HOST });
    if (!gate.ok) return { queued: false, reason: gate.reason };
    const urls = normalizeIndexNowUrls(input.paths, gate.origin);
    if (!urls.length) return { queued: false, reason: "no-urls" };
    const budget = takeIndexNowBudget(urls);
    if (budget === null) return { queued: false, reason: "rate-limited" };
    if (!budget.length) return { queued: false, reason: "no-urls" };
    const task = async () => {
      try {
        const result = await submitIndexNow({ urls: budget, key: key as string, origin: gate.origin, fetchImpl: input.fetchImpl });
        const shown = budget.slice(0, 3).map((u) => u.replace(gate.origin, "") || "/").join(", ");
        await db.recordAuditLog({
          actorId: input.actor.id,
          actorEmail: input.actor.email,
          actorRole: input.actor.role,
          action: result.ok ? "seo.indexnow_sent" : "seo.indexnow_failed",
          entityType: "seo",
          entityId: "indexnow",
          summary: `IndexNow (${input.reason}): ${budget.length} URL(s) ${shown}${budget.length > 3 ? " …" : ""} -> ${result.ok ? `accepted (HTTP ${result.status})` : `not accepted (${result.status ? `HTTP ${result.status}` : result.error || "no response"})`}.`,
          ipAddress: input.actor.ip,
        });
      } catch {
        // Logging must never break anything.
      }
    };
    const schedule = input.schedule ?? ((t: () => Promise<void>) => {
      try {
        after(t);
      } catch {
        void t();
      }
    });
    schedule(task);
    return { queued: true, urls: budget };
  } catch {
    return { queued: false, reason: "no-urls" };
  }
}
