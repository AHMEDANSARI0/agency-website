import React from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { hasPermission } from "@/lib/auth/rbac";
import { requireAdminPageAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";

export const dynamic = "force-dynamic";

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, settings } = await requireAdminPageAuth("dashboard:view");
  const canViewLeads = hasPermission(
    user.role,
    "leads:view",
    settings.rolePolicies
  );

  // Phase 34: this layout runs on every Admin page. It used to build the full live-site
  // diagnostics report (~15 queries, ~8 sequential round trips) and load every lead just
  // for the sidebar badges. With a remote database (~150 ms per round trip) that alone
  // cost ~1.5 s per click. Now: one count query; the alert badge is
  // fetched by the browser after the page is shown (cached on the server, see
  // getLiveSiteAlertSummary).
  const [brand, newLeadCount] = await Promise.all([
    db.getBrandAssets(),
    canViewLeads ? db.countNewLeads() : Promise.resolve(0),
  ]);

  return (
    <AdminShell
      user={user}
      companyName={settings.companyName}
      brand={brand}
      rolePolicies={settings.rolePolicies}
      persistenceDriver={db.getMode()}
      newLeadCount={newLeadCount}
    >
      {children}
    </AdminShell>
  );
}
