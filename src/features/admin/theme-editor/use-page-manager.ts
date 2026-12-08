"use client";

import { useCallback, useMemo } from "react";
import type { PageDocument, SiteSettings } from "@/types/content";
import { PREVIEWABLE_SITE_ROUTES } from "@/features/admin/page-builder/studio-routes";
import { NEURAL_HOME_SLUG } from "@/features/home-neural/neural-blocks";
import {
  buildCustomPageSections,
  buildPageNavItem,
  customPagePath,
  listCustomPages,
  stripLinksFromSettings,
} from "@/features/pages/custom-pages";
import type { NewPageInput } from "@/features/admin/pages/NewPageDialog";

export interface EditorRoute {
  slug: string;
  label: string;
  path: string;
}

interface PageManagerOptions {
  pages: PageDocument[];
  setPages: React.Dispatch<React.SetStateAction<PageDocument[]>>;
  /** Applies a change to the editor's (undoable) site settings. */
  updateSettings: (fn: (prev: SiteSettings) => SiteSettings) => void;
  /** Switches the editor to a page, using `pages` that already contain it. */
  openPage: (slug: string, pages: PageDocument[]) => void;
}

async function requestJson(url: string, init: RequestInit) {
  const res = await fetch(url, init);
  const json = (await res.json().catch(() => ({}))) as { error?: string; page?: PageDocument };
  return { ok: res.ok, json };
}

/** Create / delete owner pages (e.g. /projects) and list every editable route. */
export function usePageManager({ pages, setPages, updateSettings, openPage }: PageManagerOptions) {
  const customPages = useMemo(() => listCustomPages(pages), [pages]);

  const routes: EditorRoute[] = useMemo(
    () => [
      ...PREVIEWABLE_SITE_ROUTES.map(({ slug, label, path }) => ({ slug, label, path })),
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
      ...routes.filter((r) => r.slug !== NEURAL_HOME_SLUG).map((r) => ({ href: r.path, label: r.label })),
      { href: "/contact?intent=call", label: "Contact — book a call" },
    ],
    [routes]
  );

  const createPage = useCallback(
    async (input: NewPageInput): Promise<string | null> => {
      const sections = buildCustomPageSections(input.slug, input.title, input.template, input.seoDescription);
      try {
        const { ok, json } = await requestJson("/api/admin/pages", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slug: input.slug,
            title: input.title,
            sections,
            publish: false,
            seo: { seoTitle: input.seoTitle, seoDescription: input.seoDescription, noIndex: false },
          }),
        });
        if (!ok || !json.page) return json.error || "Could not create the page.";
        const created = json.page;
        const nextPages = [...pages.filter((p) => p.slug !== created.slug), created];
        setPages(nextPages);
        openPage(created.slug, nextPages);
        if (input.addToHeader || input.addToFooter) {
          updateSettings((prev) => ({
            ...prev,
            navigation: input.addToHeader
              ? [...prev.navigation, buildPageNavItem(created.slug, input.title, prev.navigation)]
              : prev.navigation,
            footerLinks: input.addToFooter
              ? {
                  ...prev.footerLinks,
                  company: [
                    ...prev.footerLinks.company,
                    buildPageNavItem(created.slug, input.title, prev.footerLinks.company),
                  ],
                }
              : prev.footerLinks,
          }));
        }
        return null;
      } catch {
        return "Network error — the page was not created.";
      }
    },
    [pages, setPages, openPage, updateSettings]
  );

  const deletePage = useCallback(
    async (slug: string): Promise<string | null> => {
      try {
        const { ok, json } = await requestJson(`/api/admin/pages?slug=${encodeURIComponent(slug)}`, {
          method: "DELETE",
        });
        if (!ok) return json.error || "Could not delete the page.";
        const nextPages = pages.filter((p) => p.slug !== slug);
        setPages(nextPages);
        openPage("home", nextPages);
        const href = customPagePath(slug);
        // The server already removed these links from the saved menus; mirror it locally.
        updateSettings((prev) => stripLinksFromSettings(prev, href));
        return null;
      } catch {
        return "Network error — the page was not deleted.";
      }
    },
    [pages, setPages, openPage, updateSettings]
  );

  return { routes, siteLinks, customPages, createPage, deletePage };
}
