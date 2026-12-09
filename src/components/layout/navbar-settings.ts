import type { SiteSettings } from "@/types/content";

/** Only the fields the header renders (keeps the whole SiteSettings record out of every page's payload). */
export const NAVBAR_SETTING_FIELDS = [
  "navigation",
  "navbarStyle",
  "footerLinks",
  "contactEmail",
  "supportHours",
  "positioning",
  "primaryCtaLabel",
  "primaryCtaHref",
] as const;
export type NavbarSettings = Pick<SiteSettings, (typeof NAVBAR_SETTING_FIELDS)[number]>;
export function toNavbarSettings(settings: SiteSettings): NavbarSettings {
  const out = {} as NavbarSettings;
  for (const key of NAVBAR_SETTING_FIELDS) (out as Record<string, unknown>)[key] = settings[key];
  return out;
}
