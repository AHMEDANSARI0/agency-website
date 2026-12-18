import { db } from "@/lib/database";

/**
 * Phase 47 — a small rolling log of Admin API requests that ended in a 4xx/5xx
 * (pages, media, settings, sign-in). The "Builder & publishing self-test" shows
 * how many happened in the last 24 hours, so a broken save or upload is visible
 * without opening the hosting logs.
 *
 * Only the route, method, status and time are kept — never a body, a header,
 * an IP address or any other personal data. 401 (not signed in) is skipped: it
 * is the normal answer before sign-in, not a fault.
 */
export const ADMIN_API_FAILURE_KEY = "admin_api_failures" as const;
export const MAX_ADMIN_API_FAILURES = 200;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface AdminApiFailure {
  route: string;
  method: string;
  status: number;
  at: string;
}

export function shouldRecordAdminApiStatus(status: number): boolean {
  return Number.isInteger(status) && status >= 400 && status <= 599 && status !== 401;
}

/** Keeps the newest entries, drops anything older than 7 days. */
export function appendAdminApiFailure(
  list: AdminApiFailure[] | null | undefined,
  entry: AdminApiFailure,
  nowMs: number = Date.now()
): AdminApiFailure[] {
  const keep = (Array.isArray(list) ? list : []).filter((f) => {
    const t = Date.parse(f?.at ?? "");
    return Number.isFinite(t) && nowMs - t < 7 * DAY_MS;
  });
  return [entry, ...keep].slice(0, MAX_ADMIN_API_FAILURES);
}

/** Failures in the last 24 hours, grouped by "METHOD route status". */
export function summarizeAdminApiFailures(
  list: AdminApiFailure[] | null | undefined,
  nowMs: number = Date.now()
): { total: number; server: number; groups: Array<{ key: string; count: number }> } {
  const recent = (Array.isArray(list) ? list : []).filter((f) => {
    const t = Date.parse(f?.at ?? "");
    return Number.isFinite(t) && nowMs - t < DAY_MS;
  });
  const counts = new Map<string, number>();
  for (const f of recent) {
    const key = `${f.method} ${f.route} → ${f.status}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return {
    total: recent.length,
    server: recent.filter((f) => f.status >= 500).length,
    groups: [...counts.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count),
  };
}

function cleanRoute(raw: string): string {
  return raw
    .split("?")[0]
    .replace(/[^\w/.\-[\]]/g, "")
    .slice(0, 120);
}

/** At most this many records per minute per server instance (a flood of bad requests is not a DB write each). */
export const ADMIN_API_FAILURE_WRITES_PER_MINUTE = 20;
let writeTimes: number[] = [];

export function takeAdminApiFailureBudget(nowMs: number = Date.now()): boolean {
  writeTimes = writeTimes.filter((t) => nowMs - t < 60_000);
  if (writeTimes.length >= ADMIN_API_FAILURE_WRITES_PER_MINUTE) return false;
  writeTimes.push(nowMs);
  return true;
}

export function resetAdminApiFailureBudgetForTests(): void {
  writeTimes = [];
}

/** Records one failed Admin API response. Never throws, never blocks the response for long. */
export async function recordAdminApiFailure(route: string, method: string, status: number): Promise<void> {
  if (!shouldRecordAdminApiStatus(status)) return;
  if (!takeAdminApiFailureBudget()) return;
  try {
    const entry: AdminApiFailure = {
      route: cleanRoute(route) || "/api/admin",
      method: method.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 8) || "GET",
      status,
      at: new Date().toISOString(),
    };
    const list = await db.getAdminKvRecord<AdminApiFailure[]>(ADMIN_API_FAILURE_KEY);
    await db.saveAdminKvRecord(ADMIN_API_FAILURE_KEY, appendAdminApiFailure(list, entry));
  } catch {
    // Telemetry must never break an Admin request.
  }
}

/**
 * Wraps an Admin API route handler: 4xx/5xx responses (and thrown errors, as
 * 500) are recorded. The response itself is returned unchanged.
 */
export function withAdminApiFailureLog<R extends Response, A extends unknown[]>(
  route: string,
  handler: (request: Request, ...rest: A) => Promise<R> | R
): (request: Request, ...rest: A) => Promise<R> {
  return async (request: Request, ...rest: A) => {
    try {
      const response = await handler(request, ...rest);
      if (shouldRecordAdminApiStatus(response.status)) await recordAdminApiFailure(route, request.method, response.status);
      return response;
    } catch (error) {
      await recordAdminApiFailure(route, request.method, 500);
      throw error;
    }
  };
}
