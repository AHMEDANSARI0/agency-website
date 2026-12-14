import { readRenderStamp } from "@/lib/cache/render-stamp";

/**
 * Phase 35 — confirm an Admin publish on the REAL live site.
 *
 * 1. wait until every server instance's short database memo (≤ 4 s) has expired,
 * 2. ask the server to re-revalidate + purge the CDN (returns its clock: T),
 * 3. load the public page like a visitor and read its render stamp (R).
 *    R ≥ T means the HTML was rendered after the publish → the change is live.
 *    The first visit after a purge may still get the old copy while Next.js
 *    regenerates it in the background, so the check retries a few times.
 */
export type LivePublishState = "live" | "pending" | "unknown";

export interface LivePublishResult {
  state: LivePublishState;
  path: string;
  attempts: number;
  serverNow: number | null;
  renderedAt: number | null;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface LivePublishOptions {
  fetcher?: FetchLike;
  sleep?: (ms: number) => Promise<void>;
  settleMs?: number;
  attempts?: number;
  intervalMs?: number;
  onProgress?: (message: string) => void;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function requestLiveRefresh(
  paths: string[],
  fetcher: FetchLike = (url, init) => fetch(url, init)
): Promise<number | null> {
  try {
    const res = await fetcher("/api/admin/cache/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paths }),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json().catch(() => ({}))) as { serverNow?: unknown };
    return typeof json.serverNow === "number" ? json.serverNow : null;
  } catch {
    return null;
  }
}

async function readLiveStamp(path: string, fetcher: FetchLike): Promise<number | null> {
  try {
    const res = await fetcher(path, {
      method: "GET",
      cache: "no-store",
      credentials: "same-origin",
      headers: { Accept: "text/html" },
    });
    if (!res.ok) return null;
    return readRenderStamp(await res.text());
  } catch {
    return null;
  }
}

export async function confirmLivePublish(
  paths: string[],
  options: LivePublishOptions = {}
): Promise<LivePublishResult> {
  const fetcher = options.fetcher ?? ((url, init) => fetch(url, init));
  const sleep = options.sleep ?? defaultSleep;
  const attempts = Math.max(1, options.attempts ?? 7);
  const intervalMs = options.intervalMs ?? 1_500;
  const path = paths.find((p) => p.startsWith("/")) ?? "/";

  options.onProgress?.("Published. Checking the live site…");
  await sleep(options.settleMs ?? 5_000);

  const serverNow = await requestLiveRefresh(paths, fetcher);
  if (serverNow === null) {
    return { state: "unknown", path, attempts: 0, serverNow, renderedAt: null };
  }
  // The CDN purge runs right after the refresh response.
  await sleep(900);

  let renderedAt: number | null = null;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    renderedAt = await readLiveStamp(path, fetcher);
    if (renderedAt !== null && renderedAt >= serverNow) {
      return { state: "live", path, attempts: attempt, serverNow, renderedAt };
    }
    if (attempt < attempts) {
      options.onProgress?.("Published. The live site is refreshing…");
      await sleep(intervalMs);
    }
  }
  return {
    state: renderedAt === null ? "unknown" : "pending",
    path,
    attempts,
    serverNow,
    renderedAt,
  };
}

export function livePublishMessage(result: LivePublishResult): string {
  if (result.state === "live") return `Live ✓ — ${result.path} now shows your changes.`;
  if (result.state === "pending") {
    return `Saved & published, but ${result.path} still shows the old copy. Click “Refresh live site”.`;
  }
  return "Saved & published. Couldn’t verify the live page automatically — open it to check.";
}
