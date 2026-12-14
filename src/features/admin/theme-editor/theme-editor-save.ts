import type { PageDocument, PageSectionBlock, SiteSettings } from "@/types/content";
import {
  fetchLatestSettingsDraft,
  mergeChangedSettings,
} from "@/features/admin/site-settings/merge-settings";

export interface ThemeEditorSaveInput {
  publish: boolean;
  page: {
    id?: string;
    slug: string;
    sections: PageSectionBlock[];
    include: boolean;
  };
  /** Site settings to save alongside the page, or null when unchanged. */
  settings: SiteSettings | null;
  /** Settings as loaded/last saved: only fields changed since then are written. */
  settingsBaseline?: SiteSettings | null;
}

export interface ThemeEditorSaveResult {
  ok: boolean;
  message: string;
  page: PageDocument | null;
  settingsSaved: boolean;
  /** Settings as stored by the server (includes the other screen's edits). */
  savedSettings?: SiteSettings | null;
}

/**
 * Phase 35: the editor sends the page LAYOUT only. Title, SEO/meta and the
 * schedule are edited in Admin → Pages; leaving them out means the server keeps
 * the saved values, so an editor save can never overwrite newer SEO edits.
 */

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
  let savedSettings: SiteSettings | null = null;
  try {
    if (page.include) {
      const res = await putJson(fetcher, "/api/admin/pages", {
        id: page.id,
        slug: page.slug,
        sections: page.sections,
        publish,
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
      let toSave = settings;
      if (input.settingsBaseline) {
        const latest = await fetchLatestSettingsDraft(fetcher);
        if (latest) toSave = mergeChangedSettings(latest, input.settingsBaseline, settings);
      }
      const res = await putJson(fetcher, "/api/admin/settings", {
        ...toSave,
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
      savedSettings = (res.json.settings as SiteSettings | undefined) ?? null;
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
    message: publish ? "Published." : "Saved as draft.",
    page: savedPage,
    settingsSaved,
    savedSettings,
  };
}
