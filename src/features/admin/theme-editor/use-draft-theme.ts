"use client";

import { useCallback, useMemo, useState } from "react";
import type { ThemeConfiguration } from "@/types/theme";

export interface DraftThemePreview {
  themePreview: {
    activePresetId: string;
    draft: ThemeConfiguration["draft"];
    designSystem?: ThemeConfiguration["designSystem"];
  };
  themeMode?: "light" | "dark";
}

/**
 * Payload for the canvas bridge's MONTOLAB_THEME_PREVIEW message. The
 * storefront renders the frozen *published* theme, so without it the editor
 * canvas showed the live colors while the theme panel showed (and saved)
 * different draft colors.
 */
export function buildDraftThemePreview(config: ThemeConfiguration): DraftThemePreview {
  const mode = config.draft?.defaultMode ?? config.defaultMode;
  return {
    themePreview: {
      activePresetId: config.activePresetId,
      draft: config.draft,
      designSystem: config.draft?.designSystem ?? config.designSystem,
    },
    themeMode: mode === "light" || mode === "dark" ? mode : undefined,
  };
}

/** Draft theme for the canvas + a refresh after the theme panel saved. */
export function useDraftTheme(initial: ThemeConfiguration | null) {
  const [config, setConfig] = useState<ThemeConfiguration | null>(initial);

  const refresh = useCallback(async () => {
    if (!initial) return;
    try {
      const res = await fetch("/api/admin/theme", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { themeConfig?: ThemeConfiguration };
      if (json.themeConfig) setConfig(json.themeConfig);
    } catch {
      // Keep the last known draft; the canvas still renders.
    }
  }, [initial]);

  const preview = useMemo(() => (config ? buildDraftThemePreview(config) : null), [config]);
  return { preview, refresh };
}
