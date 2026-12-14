import React from "react";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import { SiteSettingsClient } from "@/features/admin/SiteSettingsClient";
import type { SiteSettingsSection } from "@/features/admin/site-settings/site-settings-config";
import { resolveOwnerValues } from "@/lib/owner-config";
import { requireAdminPageAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";

const ADMIN_SETTINGS_SECTIONS: SiteSettingsSection[] = ["business", "pricing", "notfound"];

interface AdminSettingsPageProps {
  searchParams?: Promise<{ section?: string }>;
}

/**
 * Phase 35 — Admin → Site settings: business & contact details, pricing and
 * the 404 page. (Header & footer design are theme settings → theme editor.)
 */
export default async function AdminSettingsPage({ searchParams }: AdminSettingsPageProps) {
  const { user, allowed } = await requireAdminPageAuth("settings:manage");
  if (!allowed) {
    return <AccessDeniedCard role={user.role} moduleName="Site settings" />;
  }
  const [draft, team] = await Promise.all([db.getSiteSettingsDraft(), db.listTeamMembers(true)]);
  const requested = (await searchParams)?.section;
  const initialSection = ADMIN_SETTINGS_SECTIONS.find((s) => s === requested) ?? "business";

  return (
    <div className="space-y-6">
      <div>
        <p className="t-eyebrow text-primary">Online store</p>
        <h1 className="mt-1 text-2xl font-medium tracking-tight text-ink-heading">Site settings</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Business &amp; contact details, pricing tiers and the 404 page. Header, footer, colours
          and fonts are in the theme editor.
        </p>
      </div>
      <SiteSettingsClient
        initialSettings={draft}
        initialOwnerValues={resolveOwnerValues(draft, team).values}
        sections={ADMIN_SETTINGS_SECTIONS}
        initialSection={initialSection}
      />
    </div>
  );
}
