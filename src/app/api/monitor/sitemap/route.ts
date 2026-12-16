import { NextResponse } from "next/server";
import { getCanonicalSiteUrl } from "@/features/seo/json-ld";
import { isMonitorResult, monitorSecretMatches as secretMatches, runAndStoreSitemapMonitor, saveSitemapMonitorRun, type SitemapMonitorRun } from "@/lib/seo/sitemap-monitor";

/**
 * Phase 44 (C8) — weekly sitemap monitor endpoint (no Admin session).
 * Protected by SITEMAP_MONITOR_SECRET (Authorization: Bearer <secret>).
 *  - POST with { result } : stores the result computed by the Netlify scheduled function;
 *  - POST without a body  : runs a short check here and stores it.
 * Without the env var the endpoint does not exist (404).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 26;

const MAX_BODY_BYTES = 512 * 1024;

function sameSite(origin: string): boolean {
  try {
    return new URL(origin).host.replace(/^www\./, "") === new URL(getCanonicalSiteUrl()).host.replace(/^www\./, "");
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const secret = process.env.SITEMAP_MONITOR_SECRET?.trim() || "";
  if (secret.length < 16) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!secretMatches(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return NextResponse.json({ error: "Payload too large." }, { status: 413 });
  let body: { result?: unknown } = {};
  if (raw.trim()) {
    try {
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }
  }
  if (body.result !== undefined) {
    if (!isMonitorResult(body.result) || !sameSite((body.result as SitemapMonitorRun).siteOrigin)) {
      return NextResponse.json({ error: "Invalid monitor result." }, { status: 400 });
    }
    const record = await saveSitemapMonitorRun(body.result as SitemapMonitorRun, "scheduled");
    return NextResponse.json({ ok: true, stored: record.latest.ranAt, errors: record.latest.errorCount });
  }
  const record = await runAndStoreSitemapMonitor("scheduled", 20000);
  return NextResponse.json({ ok: true, stored: record.latest.ranAt, checked: record.latest.checked, total: record.latest.total, errors: record.latest.errorCount });
}
