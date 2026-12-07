import type { PageDocument, PageSectionBlock, SiteSettings } from "@/types/content";
import type { PageMetaState } from "@/features/admin/theme-editor/ThemeInspector";

export interface ThemeEditorSaveInput {
  publish: boolean;
  page: {
    id?: string;
    slug: string;
    sections: PageSectionBlock[];
    meta: PageMetaState;
    include: boolean;
  };
  /** Site settings to save alongside the page, or null when unchanged. */
  settings: SiteSettings | null;
}

export interface ThemeEditorSaveResult {
  ok: boolean;
  message: string;
  page: PageDocument | null;
  settingsSaved: boolean;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

async function putJson(
  fetcher: FetchLike,
  url: string,
  body: unknown
): Promise<{ ok: boolean; json: Record<string, unknown> }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetcher(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: res.ok, json };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Saves the theme editor document: the page layout (draft or publish) and,
 * when edited, the global header/footer settings — reusing the same admin
 * APIs (and server-side validation) as the classic studio.
 */
export async function saveThemeEditorChanges(
  input: ThemeEditorSaveInput,
  fetcher: FetchLike = (url, init) => fetch(url, init)
): Promise<ThemeEditorSaveResult> {
  const { publish, page, settings } = input;
  let savedPage: PageDocument | null = null;
  let settingsSaved = false;
  try {
    if (page.include) {
      const { meta } = page;
      const res = await putJson(fetcher, "/api/admin/pages", {
        id: page.id,
        slug: page.slug,
        title: meta.pageTitle,
        sections: page.sections,
        publish,
        scheduledFor: meta.scheduledFor
          ? new Date(meta.scheduledFor).toISOString()
          : null,
        seo: {
          seoTitle: meta.seoTitle,
          seoDescription: meta.seoDescription,
          canonicalUrl: meta.canonicalUrl,
          ogTitle: meta.ogTitle,
          ogDescription: meta.ogDescription,
          ogImageUrl: meta.ogImageUrl,
          noIndex: meta.noIndex,
        },
      });
      if (!res.ok) {
        return {
          ok: false,
          message: String(res.json.error || "Couldn’t save this page. Your edits are still here."),
          page: null,
          settingsSaved,
        };
      }
      savedPage = (res.json.page as PageDocument) ?? null;
    }

    if (settings) {
      const res = await putJson(fetcher, "/api/admin/settings", {
        ...settings,
        publish,
      });
      if (!res.ok) {
        return {
          ok: false,
          message: String(
            res.json.error ||
              "Page saved, but the header/footer settings couldn’t be saved."
          ),
          page: savedPage,
          settingsSaved,
        };
      }
      settingsSaved = true;
    }
  } catch (err) {
    const timedOut = err instanceof DOMException && err.name === "AbortError";
    return {
      ok: false,
      message: timedOut
        ? "Saving timed out. Your edits are still here — please try again."
        : "Network error while saving. Your edits are still here.",
      page: savedPage,
      settingsSaved,
    };
  }

  return {
    ok: true,
    message: publish ? "Published — your changes are live." : "Saved as draft.",
    page: savedPage,
    settingsSaved,
  };
}
