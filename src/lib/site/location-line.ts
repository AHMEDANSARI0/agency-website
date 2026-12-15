import type { SiteSettings } from "@/types/content";

/**
 * Phase 39 — the one settings-driven "location / where we work" line.
 *
 * Montolab serves clients worldwide and shows no location by default, so this
 * is empty unless the owner types one in Admin → Settings (footer "markets"
 * text, or the target-markets list). Every place that shows a location
 * (footer, home contact block, {{location}} token, JSON-LD) hides itself when
 * this returns "".
 */
export function resolveLocationLine(settings: Partial<SiteSettings> | null | undefined): string {
  const custom = settings?.footerConfig?.marketsText?.trim() ?? "";
  if (custom) return custom;
  const markets = (settings?.targetMarkets ?? []).map((m) => (typeof m === "string" ? m.trim() : "")).filter(Boolean);
  return markets.join(" · ");
}
