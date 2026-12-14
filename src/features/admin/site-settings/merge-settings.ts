import type { SiteSettings } from "@/types/content";

/**
 * Phase 35 — site settings are edited in two places now (theme editor: header
 * & footer; Admin → Site settings: business details, pricing, 404). Both save
 * the whole settings object, so before saving each one re-reads the latest
 * draft and only overwrites the top-level fields it actually changed. A stale
 * tab can no longer undo the other screen's edits.
 */
export function mergeChangedSettings(
  latest: SiteSettings,
  baseline: SiteSettings,
  current: SiteSettings
): SiteSettings {
  const merged: Record<string, unknown> = { ...(latest as unknown as Record<string, unknown>) };
  const base = baseline as unknown as Record<string, unknown>;
  const next = current as unknown as Record<string, unknown>;
  for (const key of Object.keys(next)) {
    if (JSON.stringify(next[key]) !== JSON.stringify(base[key])) {
      merged[key] = next[key];
    } else if (!(key in merged)) {
      merged[key] = next[key];
    }
  }
  return merged as unknown as SiteSettings;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Latest saved settings draft, or null when it cannot be read. */
export async function fetchLatestSettingsDraft(
  fetcher: FetchLike = (url, init) => fetch(url, init)
): Promise<SiteSettings | null> {
  try {
    const res = await fetcher("/api/admin/settings?draft=1", {
      method: "GET",
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json().catch(() => ({}))) as { settings?: SiteSettings };
    return json.settings && typeof json.settings === "object" ? json.settings : null;
  } catch {
    return null;
  }
}
