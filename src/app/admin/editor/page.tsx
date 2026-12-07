import React from "react";
import type { Metadata } from "next";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import { resolveNavbarStyleSettings } from "@/features/admin/navbar-style-defaults";
import { ThemeEditorClient } from "@/features/admin/theme-editor/ThemeEditorClient";
import { resolvePricingConfig } from "@/features/pricing/default-pricing";
import { BUILT_IN_THEME_PRESETS } from "@/features/themes/presets";
import { resolveOwnerValues } from "@/lib/owner-config";
import { hasPermission } from "@/lib/auth/rbac";
import { requireAdminPageAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";
import { resolveEditorArea } from "@/features/admin/theme-editor/editor-targets";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Theme editor" };

/**
 * Full-screen, standalone Shopify-style theme editor (its own page — no admin
 * sidebar): layer tree · live canvas · settings, plus theme, brand, global
 * site settings and the whole content library.
 */
interface ThemeEditorPageProps {
  searchParams?: Promise<{ area?: string; tab?: string }>;
}

export default async function ThemeEditorPage({ searchParams }: ThemeEditorPageProps) {
  const { user, settings } = await requireAdminPageAuth("dashboard:view");
  const can = (permission: Parameters<typeof hasPermission>[1]) =>
    hasPermission(user.role, permission, settings.rolePolicies);
  const canEditPages = can("content:edit_any");
  const canPublish = can("content:publish");
  const canManageSettings = can("settings:manage");
  const canManageTheme = can("theme:manage");
  const canManageBrand = can("brand:manage");

  if (!canEditPages) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <AccessDeniedCard role={user.role} moduleName="Theme editor" />
      </div>
    );
  }

  const [
    pages,
    settingsDraft,
    liveSettings,
    team,
    theme,
    cardMotion,
    brand,
    blogPosts,
    caseStudies,
    services,
    faqs,
    testimonials,
    teamMembers,
  ] = await Promise.all([
    db.listPages(),
    canManageSettings ? db.getSiteSettingsDraft() : Promise.resolve(null),
    canManageSettings ? db.getSiteSettings() : Promise.resolve(null),
    canManageSettings ? db.listTeamMembers(true) : Promise.resolve([]),
    canManageTheme ? db.getThemeConfig() : Promise.resolve(null),
    canManageTheme ? db.getCardMotionDraft() : Promise.resolve(null),
    canManageBrand ? db.getBrandAssetsDraft() : Promise.resolve(null),
    db.listBlogPosts(false),
    db.listCaseStudies(false),
    db.listServices(false),
    db.listFaqs(false),
    db.listTestimonials(false),
    db.listTeamMembers(false),
  ]);

  const editorSettings = settingsDraft
    ? {
        ...settingsDraft,
        navbarStyle: resolveNavbarStyleSettings(settingsDraft.navbarStyle),
        pricingConfig: resolvePricingConfig(settingsDraft),
      }
    : null;
  const settingsDraftPending =
    settingsDraft && liveSettings
      ? JSON.stringify(settingsDraft) !== JSON.stringify(liveSettings)
      : false;

  const params = await searchParams;
  const initialArea = resolveEditorArea(params?.area, params?.tab, {
    theme: canManageTheme,
    brand: canManageBrand,
    settings: canManageSettings,
  });

  return (
    <ThemeEditorClient
      initialArea={initialArea}
      initialPages={pages}
      initialSettings={editorSettings}
      settingsDraftPending={settingsDraftPending}
      canPublish={canPublish}
      globalData={{
        theme,
        presets: BUILT_IN_THEME_PRESETS,
        cardMotion,
        brand,
        ownerValues: settingsDraft ? resolveOwnerValues(settingsDraft, team).values : null,
        content: {
          blogPosts,
          caseStudies,
          services,
          faqs,
          testimonials,
          teamMembers,
          canEditAny: true,
          canPublish,
        },
      }}
    />
  );
}
