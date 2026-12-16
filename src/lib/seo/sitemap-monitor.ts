import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/database";
import { getCanonicalSiteUrl } from "@/features/seo/json-ld";
import {
  MONITOR_STALE_DAYS,
  isMonitorResult,
  isMonitorStale,
  mergeMonitorRecord,
  monitorAgeDays,
  nextStartOffset,
  runSitemapMonitor,
} from "../../../scripts/quality/sitemap-monitor-core.mjs";

/**
 * Phase 44 (C8) — server side of the sitemap monitor: runs the shared core
 * (scripts/quality/sitemap-monitor-core.mjs) against the live site and stores
 * the result in the admin key/value store (`sitemap_monitor`).
 */

export interface MonitorFinding {
  level: "error" | "warn";
  rule: string;
  message: string;
}

export interface SitemapMonitorRun {
  version: number;
  ranAt: string;
  siteOrigin: string;
  durationMs: number;
  sitemap: { status: number; urlCount: number; findings: MonitorFinding[] };
  robots: { status: number; findings: MonitorFinding[] };
  total: number;
  checked: number;
  startOffset: number;
  nextOffset: number;
  complete: boolean;
  problems: { url: string; status: number; findings: MonitorFinding[] }[];
  errorCount: number;
  warningCount: number;
  ok: boolean;
}

export type MonitorTrigger = "manual" | "scheduled";

export interface SitemapMonitorRecord {
  latest: SitemapMonitorRun & { trigger: MonitorTrigger };
  history: { ranAt: string; trigger: MonitorTrigger; total: number; checked: number; errorCount: number; warningCount: number; ok: boolean }[];
}

export interface SitemapMonitorStatus {
  record: SitemapMonitorRecord | null;
  stale: boolean;
  ageDays: number | null;
  staleAfterDays: number;
  siteOrigin: string;
}

export const SITEMAP_MONITOR_KEY = "sitemap_monitor" as const;

export async function readSitemapMonitor(): Promise<SitemapMonitorRecord | null> {
  const record = await db.getAdminKvRecord<SitemapMonitorRecord>(SITEMAP_MONITOR_KEY).catch(() => null);
  return record && record.latest && isMonitorResult(record.latest) ? record : null;
}

export function sitemapMonitorStatus(record: SitemapMonitorRecord | null, nowMs = Date.now()): SitemapMonitorStatus {
  const ranAt = record?.latest.ranAt;
  return {
    record,
    stale: isMonitorStale(ranAt, nowMs),
    ageDays: monitorAgeDays(ranAt, nowMs),
    staleAfterDays: MONITOR_STALE_DAYS,
    siteOrigin: getCanonicalSiteUrl(),
  };
}

export async function saveSitemapMonitorRun(run: SitemapMonitorRun, trigger: MonitorTrigger): Promise<SitemapMonitorRecord> {
  const previous = await readSitemapMonitor();
  const record = mergeMonitorRecord(previous, run, trigger) as SitemapMonitorRecord;
  await db.saveAdminKvRecord(SITEMAP_MONITOR_KEY, record);
  return record;
}

/** Runs now (inside a request: short budget, continues an unfinished run). */
export async function runAndStoreSitemapMonitor(trigger: MonitorTrigger, budgetMs = 8000): Promise<SitemapMonitorRecord> {
  const previous = await readSitemapMonitor();
  const run = (await runSitemapMonitor({
    siteOrigin: process.env.SITEMAP_MONITOR_ORIGIN || getCanonicalSiteUrl(),
    budgetMs,
    startOffset: nextStartOffset(previous),
  })) as SitemapMonitorRun;
  return saveSitemapMonitorRun(run, trigger);
}

export { isMonitorResult };

/** Constant-time check of "Authorization: Bearer <secret>". */
export function monitorSecretMatches(header: string | null, secret: string): boolean {
  const given = (header || "").replace(/^Bearer\s+/i, "").trim();
  if (!given || !secret) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}
