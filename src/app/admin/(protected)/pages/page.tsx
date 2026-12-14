import React from "react";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import { PagesManagerClient } from "@/features/admin/pages/PagesManagerClient";
import { hasPermission } from "@/lib/auth/rbac";
import { requireAdminPageAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";

/**
 * Phase 35 — Admin → Pages (sidebar): new page, page title, SEO / meta tags,
 * schedule, publish / unpublish. The page DESIGN is edited in the theme editor.
 */
export default async function AdminPagesPage() {
  const { user, settings, allowed } = await requireAdminPageAuth("content:edit_any");
  if (!allowed) {
    return <AccessDeniedCard role={user.role} moduleName="Pages" />;
  }
  const pages = await db.listPages();

  return (
    <div className="space-y-6">
      <div>
        <p className="t-eyebrow text-primary">Online store</p>
        <h1 className="mt-1 text-2xl font-medium tracking-tight text-ink-heading">Pages</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Create pages and manage each page’s title, SEO / meta tags and publishing. Use
          “Edit design” to change a page’s sections in the theme editor.
        </p>
      </div>
      <PagesManagerClient
        initialPages={pages}
        canPublish={hasPermission(user.role, "content:publish", settings.rolePolicies)}
        canManageSettings={hasPermission(user.role, "settings:manage", settings.rolePolicies)}
        brand={settings.companyName}
      />
    </div>
  );
}
