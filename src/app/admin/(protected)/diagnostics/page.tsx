import React from "react";
import type { Metadata } from "next";
import { LiveSiteReportClient } from "@/features/admin/LiveSiteReportClient";
import { getLiveSiteDiagnosticsReport } from "@/features/system/live-site-report";
import { requireAdminPageAuth } from "@/lib/auth/server";
import { hasPermission } from "@/lib/auth/rbac";
import { SelfTestPanel } from "@/features/admin/SelfTestPanel";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Live Site Report & Diagnostics | Montolab Admin",
};

export default async function AdminLiveSiteDiagnosticsPage() {
  const { user } = await requireAdminPageAuth("dashboard:view");
  const initialReport = await getLiveSiteDiagnosticsReport();

  return (
    <>
      <LiveSiteReportClient initialReport={initialReport} />
      {/* Phase 47: one-click check of saving, uploads and publishing. */}
      <div className="mt-6">
        <SelfTestPanel canRun={hasPermission(user.role, "settings:manage")} />
      </div>
    </>
  );
}
