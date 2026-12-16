import { NextResponse } from "next/server";
import { requireAdminApiAuth } from "@/lib/auth/server";
import { hasPermission } from "@/lib/auth/rbac";
import { db } from "@/lib/database";
import { extractClientIp } from "@/lib/security/rate-limit";
import { readSitemapMonitor, runAndStoreSitemapMonitor, sitemapMonitorStatus } from "@/lib/seo/sitemap-monitor";

/** Phase 44 (C8) — Live site report: last sitemap-monitor result + "Run now". */
export const dynamic = "force-dynamic";
export const maxDuration = 26;

export async function GET(request: Request) {
  const auth = await requireAdminApiAuth(request, "dashboard:view");
  if (!auth.ok) return auth.response;
  const status = sitemapMonitorStatus(await readSitemapMonitor());
  return NextResponse.json(
    { ...status, canRun: hasPermission(auth.user.role, "seo:manage", auth.settings.rolePolicies) },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}

let running = false;

export async function POST(request: Request) {
  const auth = await requireAdminApiAuth(request, "seo:manage");
  if (!auth.ok) return auth.response;
  if (running) return NextResponse.json({ error: "A check is already running — try again in a few seconds." }, { status: 429 });
  running = true;
  try {
    const record = await runAndStoreSitemapMonitor("manual");
    await db.recordAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "seo.sitemap_monitor_run",
      entityType: "seo",
      entityId: "sitemap_monitor",
      summary: `Sitemap monitor: ${record.latest.checked}/${record.latest.total} URLs checked, ${record.latest.errorCount} error(s).`,
      ipAddress: extractClientIp(request.headers),
    });
    return NextResponse.json({ ...sitemapMonitorStatus(record), canRun: true });
  } finally {
    running = false;
  }
}
