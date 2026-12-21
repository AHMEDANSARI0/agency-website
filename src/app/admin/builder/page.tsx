import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import { hasPermission } from "@/lib/auth/rbac";
import { requireAdminPageAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";
import { loadHomeCollections } from "@/features/home/home-content";
import { NEURAL_HOME_SLUG } from "@/features/home-neural/neural-blocks";
import { PREVIEWABLE_SITE_ROUTES } from "@/features/admin/page-builder/studio-routes";
import {
  customPagePath,
  customPagePreviewPath,
  isBuiltInPageSlug,
  isCustomPageSlug,
  listCustomPages,
} from "@/features/pages/custom-pages";
import { isPageDocumentLive } from "@/lib/pages/page-publication";
import { getCachedSiteSettings } from "@/lib/cache/public-cache";
import {
  BANNER_OFF_BY_DEFAULT,
  INNER_BUILDER_SLUGS,
  isInnerBuilderSlug,
  type InnerBuilderSlug,
} from "@/features/inner-pages/inner-page-slugs";
import { INNER_PAGE_RENDERERS } from "@/features/inner-pages/registry";
import { loadInnerPageData } from "@/features/inner-pages/load-inner-page-data";
import { innerContentDefaults } from "@/features/inner-pages/inner-page-fields";
import type { InnerBuilderDefaults } from "@/features/admin/builder/inner-puck-data";
import type { InnerPageData } from "@/features/inner-pages/inner-page-types";
import type { PageDocument, SiteSettings } from "@/types/content";
import { PageBuilderShell } from "@/features/admin/builder/PageBuilderShell";
import { STATIC_ROUTE_SEO_DEFAULTS } from "@/lib/seo/static-route-metadata";
import {
  initialBuilderSections,
  sectionsFingerprint,
  type BuilderPageKind,
} from "@/features/admin/builder/puck-data";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Page builder" };

interface PageBuilderPageProps {
  searchParams?: Promise<{ page?: string }>;
}

/**
 * Phase 36 — full-screen Puck page builder (no admin sidebar), for the
 * built-in inner pages (Phase 37) and every page created in Admin → Pages.
 * Phase 45: the home page is edited in Theme editor → Home (block design);
 * the old Classic home sections were removed from the builder.
 */
export default async function PageBuilderPage({ searchParams }: PageBuilderPageProps) {
  const params = await searchParams;
  const { user, settings } = await requireAdminPageAuth("dashboard:view");
  const can = (permission: Parameters<typeof hasPermission>[1]) =>
    hasPermission(user.role, permission, settings.rolePolicies);

  if (!can("content:edit_any")) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <AccessDeniedCard role={user.role} moduleName="Page builder" />
      </div>
    );
  }

  const requested = typeof params?.page === "string" && params.page ? params.page : "";
  // Phase 45: no page chosen → the Pages list (pick a page to design there).
  if (!requested) redirect("/admin/pages");
  // The home design (blocks) is edited in the theme editor.
  if (requested === "home" || requested === NEURAL_HOME_SLUG) {
    redirect(`/admin/editor?page=${NEURAL_HOME_SLUG}`);
  }
  if (isBuiltInPageSlug(requested) && !isInnerBuilderSlug(requested)) {
    redirect(`/admin/editor?page=${encodeURIComponent(requested)}`);
  }

  const pages = await db.listPages();
  const doc = pages.find((p) => p.slug === requested) ?? null;
  const kind: BuilderPageKind | null = isInnerBuilderSlug(requested)
    ? "inner"
    : isCustomPageSlug(requested) && doc
      ? "custom"
      : null;
  if (!kind) redirect("/admin/pages");

  const stored = doc?.draftSections?.length ? doc.draftSections : doc?.sections ?? [];
  const initialSections = initialBuilderSections(stored);
  const hasUnpublishedDraft = Boolean(
    doc &&
      (!isPageDocumentLive(doc) ||
        sectionsFingerprint(doc.draftSections ?? []) !== sectionsFingerprint(doc.sections ?? []))
  );

  // Created pages render the shared section views; inner pages bring their own data.
  const collections =
    kind === "inner"
      ? { pillars: [], services: [], caseStudies: [], blogPosts: [], faqs: [], testimonials: [], team: [] }
      : await loadHomeCollections({
          caseStudies: true,
          blogPosts: true,
          faqs: true,
          testimonials: true,
          team: true,
        });
  // The canvas only needs card data — never ship article bodies or revisions to the browser.
  const lightCollections = {
    ...collections,
    blogPosts: collections.blogPosts.slice(0, 12).map((post) => ({
      ...post,
      contentMarkdown: "",
      revisions: [],
    })),
  };


  const customPages = listCustomPages(pages);
  const routeLabel = (slug: string) => PREVIEWABLE_SITE_ROUTES.find((r) => r.slug === slug)?.label ?? `/${slug}`;
  const pageOptions = [
    ...INNER_BUILDER_SLUGS.map((s) => ({ slug: s, title: routeLabel(s) })),
    ...customPages.map((p) => ({ slug: p.slug, title: `${p.title} (/${p.slug})` })),
  ];

  // Phase 37: built-in inner pages — the template's own defaults + listed collections.
  let inner: { defaults: InnerBuilderDefaults; data: InnerPageData } | undefined;
  let canvasSettings: SiteSettings = settings;
  if (kind === "inner") {
    const slug = requested as InnerBuilderSlug;
    const [publicSettings, data] = await Promise.all([getCachedSiteSettings(), loadInnerPageData(slug)]);
    canvasSettings = publicSettings;
    // The template with no saved edits = the built-in texts.
    const parts = INNER_PAGE_RENDERERS[slug]({ settings: publicSettings, pageDoc: null, data });
    const storedHero = stored.find((s) => s.type === "hero");
    const storedConfigDoc = storedHero
      ? INNER_PAGE_RENDERERS[slug]({
          settings: publicSettings,
          pageDoc: {
            ...(doc ?? { slug, title: slug }),
            status: "published",
            sections: [{ ...storedHero, title: "", subtitle: "" }],
          } as PageDocument,
          data,
        })
      : parts;
    inner = {
      data,
      defaults: {
        slug,
        headerTitle: String(parts.header.title),
        headerDescription: String(storedConfigDoc.header.description ?? ""),
        headerVariant: parts.header.variant === "editorial" ? "editorial" : "image",
        bannerTitle: String(parts.banner.title),
        bannerDescription: String(parts.banner.description),
        bannerVisible: !BANNER_OFF_BY_DEFAULT.includes(slug),
        content: innerContentDefaults(slug, publicSettings),
        // Phase 48: the builder opens with exactly what the page shows.
        header: {
          badge: String(parts.header.badge ?? ""),
          watermark: String(parts.header.breadcrumbs[parts.header.breadcrumbs.length - 1]?.label || slug),
          buttons: (parts.header.buttons ?? []).map((b) => ({ label: b.label, href: b.href })),
        },
        banner: {
          eyebrow: parts.banner.eyebrow ?? "/ free 25-minute workflow review /",
          primaryLabel: parts.banner.primaryLabel,
          primaryHref: parts.banner.primaryHref,
          secondaryLabel: parts.banner.secondaryLabel ?? "See live demo",
          secondaryHref: parts.banner.secondaryHref ?? "/demos",
        },
      },
    };
  }
  const siteLinks = [
    ...PREVIEWABLE_SITE_ROUTES.filter((r) => !r.path.startsWith("/page-preview/")).map((r) => ({
      href: r.path,
      label: r.label,
    })),
    ...customPages.map((p) => ({ href: customPagePath(p.slug), label: p.title })),
  ];

  const pagePath = kind === "inner" ? `/${requested}` : customPagePath(requested);
  // Built-in pages are always on the site (their saved edits show once published).
  const isLive = kind !== "custom" || isPageDocumentLive(doc);

  return (
    <PageBuilderShell
      kind={kind}
      slug={requested}
      pageId={doc?.id}
      pageTitle={doc?.title || (kind === "inner" ? routeLabel(requested).replace(/ \(.*\)$/, "") : requested)}
      pagePath={pagePath}
      viewPath={isLive ? pagePath : customPagePreviewPath(requested)}
      initialSections={initialSections}
      settings={canvasSettings}
      collections={lightCollections}
      canPublish={can("content:publish")}
      hasUnpublishedDraft={hasUnpublishedDraft}
      pages={pageOptions}
      siteLinks={siteLinks}
      inner={inner}
      seo={{
        title: ((doc?.draftSeo ? doc.draftSeo.seoTitle : doc?.seo?.seoTitle) ?? "").trim(),
        defaultTitle:
          kind === "inner"
            ? STATIC_ROUTE_SEO_DEFAULTS[requested]?.defaultTitle ?? routeLabel(requested)
            : doc?.title || requested,
      }}
    />
  );
}
