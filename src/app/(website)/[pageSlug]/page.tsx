import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getCachedBrandAssets,
  getCachedPageBySlug,
  getCachedPages,
  getCachedSiteSettings,
} from "@/lib/cache/public-cache";
import { isPageDocumentLive } from "@/lib/pages/page-publication";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import { buildBreadcrumbJsonLd } from "@/features/seo/json-ld";
import { CustomPageSections } from "@/features/pages/CustomPageSections";
import { buildCustomPageMetadata } from "@/features/pages/custom-page-metadata";
import { customPagePath, isCustomPageSlug } from "@/features/pages/custom-pages";

/** Owner-created pages (Theme editor → New page), e.g. /projects. */
export const revalidate = 86400;

export async function generateStaticParams() {
  const pages = await getCachedPages();
  return pages
    .filter((p) => isCustomPageSlug(p.slug) && isPageDocumentLive(p))
    .map((p) => ({ pageSlug: p.slug }));
}

interface CustomPageProps {
  params: Promise<{ pageSlug: string }>;
}

async function loadPage(rawSlug: string) {
  const slug = rawSlug.toLowerCase();
  if (!isCustomPageSlug(slug)) return null;
  const page = await getCachedPageBySlug(slug);
  return page && page.sections.length > 0 ? page : null;
}

export async function generateMetadata({ params }: CustomPageProps): Promise<Metadata> {
  const { pageSlug } = await params;
  const [page, settings] = await Promise.all([loadPage(pageSlug), getCachedSiteSettings()]);
  if (!page) return { title: "Page not found", robots: { index: false, follow: false } };
  return buildCustomPageMetadata(page, settings, await getCachedBrandAssets());
}

export default async function CustomPage({ params }: CustomPageProps) {
  const { pageSlug } = await params;
  const [page, settings] = await Promise.all([loadPage(pageSlug), getCachedSiteSettings()]);
  if (!page) notFound();
  return (
    <>
      <JsonLdScript
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: page.title, path: customPagePath(page.slug) },
        ])}
      />
      <CustomPageSections sections={page.sections} settings={settings} pageTitle={page.title} />
    </>
  );
}
