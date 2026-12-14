import { NextResponse } from "next/server";
import { buildActivityReport } from "@/features/system/activity-report";
import { hasPermission } from "@/lib/auth/rbac";
import { requireAdminApiAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";

export const dynamic = "force-dynamic";

/**
 * Phase 35 — live activity for the Admin dashboard (polled every 30 s):
 * unresolved site errors, new leads and form submissions by source.
 * Never cached; lead details are only returned with `leads:view`.
 */
export async function GET(request: Request) {
  const auth = await requireAdminApiAuth(request, "dashboard:view");
  if (!auth.ok) return auth.response;

  const leadsVisible = hasPermission(auth.user.role, "leads:view", auth.settings.rolePolicies);
  const [leads, incidents] = await Promise.all([
    leadsVisible ? db.listLeads() : Promise.resolve([]),
    db.listSiteErrorIncidents().catch(() => []),
  ]);

  const report = buildActivityReport({
    leads,
    leadsVisible,
    incidents,
    databaseErrors: db.getRecentErrors(),
  });

  return NextResponse.json(report, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
