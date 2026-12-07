import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/database";
import { getCurrentAdminUser } from "@/lib/auth/server";
import { hasPermission } from "@/lib/auth/rbac";
import { getCachedSiteSettings } from "@/lib/cache/public-cache";
import { CustomPageSections } from "@/features/pages/CustomPageSections";
import { isCustomPageSlug } from "@/features/pages/custom-pages";

/**
 * Admin-only draft preview of an owner-created page, used by the Theme
 * editor canvas before the page is published. Visitors get a 404.
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Draft preview",
  robots: { index: false, follow: false },
};

interface PreviewProps {
  params: Promise<{ pageSlug: string }>;
}

export default async function CustomPagePreview({ params }: PreviewProps) {
  const { pageSlug } = await params;
  const slug = pageSlug.toLowerCase();
  const [user, settings] = await Promise.all([getCurrentAdminUser(), getCachedSiteSettings()]);
  if (!user || !isCustomPageSlug(slug)) notFound();
  if (!hasPermission(user.role, "content:edit_any", settings.rolePolicies)) notFound();
  const page = await db.getPageBySlug(slug);
  if (!page) notFound();
  const sections = page.draftSections?.length ? page.draftSections : page.sections;
  return <CustomPageSections sections={sections} settings={settings} pageTitle={page.title} />;
}
