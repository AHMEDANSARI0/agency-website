import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/database";
import { getCurrentAdminUser } from "@/lib/auth/server";
import { hasPermission } from "@/lib/auth/rbac";
import { getCachedSiteSettings } from "@/lib/cache/public-cache";
import { CustomPageSections } from "@/features/pages/CustomPageSections";
import { isCustomPageSlug } from "@/features/pages/custom-pages";
import ClassicHomePage from "@/app/(website)/page";
import { NeuralLivePreview } from "@/components/sections/neural/NeuralLivePreview";
import { NEURAL_HOME_SLUG } from "@/features/home-neural/neural-blocks";
import { buildNeuralHomeSections } from "@/features/home-neural/neural-defaults";
import { loadNeuralHomeData } from "@/features/home-neural/NeuralHomePage";
import { forceClassicHomeForThisRequest } from "@/features/home-neural/home-variant-request";

/**
 * Admin-only draft preview used by the Theme editor canvas: owner-created
 * pages, the new home design (draft) and the classic home (even while the
 * new design is live). Visitors get a 404.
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
  const isHomeDesign = slug === "home" || slug === NEURAL_HOME_SLUG;
  const [user, settings] = await Promise.all([getCurrentAdminUser(), getCachedSiteSettings()]);
  if (!user || (!isCustomPageSlug(slug) && !isHomeDesign)) notFound();
  if (!hasPermission(user.role, "content:edit_any", settings.rolePolicies)) notFound();

  if (slug === "home") {
    forceClassicHomeForThisRequest();
    return <ClassicHomePage />;
  }
  const page = await db.getPageBySlug(slug);
  if (slug === NEURAL_HOME_SLUG) {
    const sections = page?.draftSections?.length
      ? page.draftSections
      : page?.sections?.length
        ? page.sections
        : buildNeuralHomeSections();
    const data = await loadNeuralHomeData(settings, [...sections, ...buildNeuralHomeSections()]);
    return <NeuralLivePreview initialSections={sections} data={data} />;
  }
  if (!page) notFound();
  const sections = page.draftSections?.length ? page.draftSections : page.sections;
  return <CustomPageSections sections={sections} settings={settings} pageTitle={page.title} />;
}
