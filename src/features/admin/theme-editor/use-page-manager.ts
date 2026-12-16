"use client";

import { useMemo } from "react";
import type { PageDocument } from "@/types/content";
import { PREVIEWABLE_SITE_ROUTES } from "@/features/admin/page-builder/studio-routes";
import { NEURAL_HOME_SLUG } from "@/features/home-neural/neural-blocks";
import { customPagePath, listCustomPages } from "@/features/pages/custom-pages";

export interface EditorRoute {
  slug: string;
  label: string;
  path: string;
}

/**
 * Every page the theme editor can open, plus link suggestions for menu and
 * button fields. Phase 35: creating / deleting pages moved to Admin → Pages.
 */
export function useEditorRoutes(pages: PageDocument[]) {
  const customPages = useMemo(() => listCustomPages(pages), [pages]);

  const routes: EditorRoute[] = useMemo(
    () => [
      // Phase 45: "home" is only the SEO record of "/" — the home page is designed as NEURAL_HOME_SLUG.
      ...PREVIEWABLE_SITE_ROUTES.filter((r) => r.slug !== "home").map(({ slug, label, path }) => ({ slug, label, path })),
      ...customPages.map((p) => ({
        slug: p.slug,
        label: `${p.title} (/${p.slug})${p.status === "published" ? "" : " · draft"}`,
        path: customPagePath(p.slug),
      })),
    ],
    [customPages]
  );

  /** Every page as a link suggestion for menu/button link fields. */
  const siteLinks = useMemo(
    () => [
      ...PREVIEWABLE_SITE_ROUTES.filter((r) => r.slug !== NEURAL_HOME_SLUG).map((r) => ({ href: r.path, label: r.label })),
      ...customPages.map((p) => ({ href: customPagePath(p.slug), label: `${p.title} (/${p.slug})${p.status === "published" ? "" : " · draft"}` })),
      { href: "/contact?intent=call", label: "Contact — book a call" },
    ],
    [customPages]
  );

  return { routes, siteLinks, customPages };
}
