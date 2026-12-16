import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import { resolveNavbarStyleSettings } from "@/features/admin/navbar-style-defaults";
import { ThemeEditorClient } from "@/features/admin/theme-editor/ThemeEditorClient";
import { PREVIEWABLE_SITE_ROUTES } from "@/features/admin/page-builder/studio-routes";
import { NEURAL_HOME_SLUG } from "@/features/home-neural/neural-blocks";
import { resolvePricingConfig } from "@/features/pricing/default-pricing";
import { BUILT_IN_THEME_PRESETS } from "@/features/themes/presets";
import { hasPermission } from "@/lib/auth/rbac";
import { requireAdminPageAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";
import {
  movedEditorAreaHref,
  resolveEditorArea,
} from "@/features/admin/theme-editor/editor-targets";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Theme editor" };

/**
 * Full-screen, standalone Shopify-style theme editor (its own page — no admin
 * sidebar). Phase 35: THEME ONLY — page sections with live preview, colours,
 * fonts, buttons, header, footer and animations. Pages (title/SEO/publish),
 * content, site settings and brand are Admin sidebar pages.
 */
interface ThemeEditorPageProps {
  searchParams?: Promise<{ area?: string; tab?: string; page?: string }>;
}

export default async function ThemeEditorPage({ searchParams }: ThemeEditorPageProps) {
  const params = await searchParams;
  const moved = movedEditorAreaHref(params?.area, params?.tab);
  if (moved) redirect(moved);

  const { user, settings } = await requireAdminPageAuth("dashboard:view");
  const can = (permission: Parameters<typeof hasPermission>[1]) =>
    hasPermission(user.role, permission, settings.rolePolicies);
  const canEditPages = can("content:edit_any");
  const canPublish = can("content:publish");
  const canManageSettings = can("settings:manage");
  const canManageTheme = can("theme:manage");

  if (!canEditPages) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <AccessDeniedCard role={user.role} moduleName="Theme editor" />
      </div>
    );
  }

  const [pages, settingsDraft, liveSettings, theme, cardMotion] = await Promise.all([
    db.listPages(),
    canManageSettings ? db.getSiteSettingsDraft() : Promise.resolve(null),
    canManageSettings ? db.getSiteSettings() : Promise.resolve(null),
    canManageTheme ? db.getThemeConfig() : Promise.resolve(null),
    canManageTheme ? db.getCardMotionDraft() : Promise.resolve(null),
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

  const initialArea = resolveEditorArea(params?.area, params?.tab, {
    theme: canManageTheme,
  });
  // `?page=about` (from Admin → Pages → "Edit design") opens that page.
  // Phase 45: "home" (the old Classic home) opens the home design.
  const rawPage = typeof params?.page === "string" ? params.page : "";
  const requestedPage = rawPage === "home" ? NEURAL_HOME_SLUG : rawPage;
  const initialSlug =
    requestedPage &&
    (pages.some((p) => p.slug === requestedPage) ||
      PREVIEWABLE_SITE_ROUTES.some((r) => r.slug === requestedPage))
      ? requestedPage
      : NEURAL_HOME_SLUG;

  return (
    <ThemeEditorClient
      initialSlug={initialSlug}
      initialArea={initialArea}
      initialPages={pages}
      initialSettings={editorSettings}
      settingsDraftPending={settingsDraftPending}
      canPublish={canPublish}
      globalData={{
        theme,
        presets: BUILT_IN_THEME_PRESETS,
        cardMotion,
      }}
    />
  );
}
