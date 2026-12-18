import { z } from "@/lib/validation/zod";
import { sanitizePlainText } from "@/lib/validation/common";
import type { FooterConfig } from "@/types/content";
import { sanitizeSocialLinks, socialLinksSchema, type FooterSocialLink } from "@/features/admin/footer-social";

/**
 * Phase 21 — every remaining footer text, link and on/off switch is editable
 * from Admin → Theme editor → Footer. Blank text keeps the site-wide value
 * (Site settings), so nothing changes until the admin types something.
 */
export const FOOTER_EXTRA_TEXT = {
  marketsText: 160,
  primaryCtaLabel: 60,
  secondaryCtaLabel: 60,
  contactLinkLabel: 80,
  founderNameOverride: 80,
  subscribeIntro: 240,
  subscribeHighlight: 200,
  subscribeSuccessMessage: 160,
  cookieLabel: 60,
  socialHeading: 60,
  resourcesHeading: 60,
} as const;
export const FOOTER_EXTRA_HREF = ["primaryCtaHref", "secondaryCtaHref", "contactLinkHref", "bottomNoteHref"] as const;
export const FOOTER_EXTRA_BOOL = [
  "showMarkets",
  "showTrustBadge",
  "showLogo",
  "showFounder",
  "showBottomBar",
  "showContactLink",
  "showSubscribeIntro",
  "showSubscribeHighlight",
  "showSocialLinks",
  "showResourcesColumn",
] as const;

type TextKey = keyof typeof FOOTER_EXTRA_TEXT;
type HrefKey = (typeof FOOTER_EXTRA_HREF)[number];
type BoolKey = (typeof FOOTER_EXTRA_BOOL)[number];
export type FooterExtras = Partial<Record<TextKey | HrefKey, string> & Record<BoolKey, boolean>> & {
  socialLinks?: FooterSocialLink[];
};

const shape: Record<string, z.ZodTypeAny> = {};
for (const [key, max] of Object.entries(FOOTER_EXTRA_TEXT)) shape[key] = z.string().max(max).optional();
for (const key of FOOTER_EXTRA_HREF) shape[key] = z.string().max(300).optional();
for (const key of FOOTER_EXTRA_BOOL) shape[key] = z.boolean().optional();
shape.socialLinks = socialLinksSchema.optional();
/** Spread into the settings route's footerConfig zod object. */
export const footerExtraSchemaShape = shape;

export function cleanFooterHref(raw: unknown): string {
  const t = typeof raw === "string" ? raw.trim() : "";
  if (!t) return "";
  if (t.startsWith("/") && !t.startsWith("//")) return t.slice(0, 300);
  if (/^https?:\/\/[^\s<>"']+$/i.test(t)) return t.slice(0, 300);
  if (/^(mailto|tel):[^\s<>"']+$/i.test(t)) return t.slice(0, 300);
  if (t.startsWith("#")) return t.slice(0, 300);
  return "";
}

/** Server-side clean-up of the extra footer fields (unknown keys are dropped). */
export function sanitizeFooterExtras(raw: Partial<Record<string, unknown>> | null | undefined): FooterExtras {
  const out: FooterExtras = {};
  if (!raw) return out;
  for (const [key, max] of Object.entries(FOOTER_EXTRA_TEXT) as Array<[TextKey, number]>) {
    const v = raw[key];
    if (typeof v === "string") out[key] = sanitizePlainText(v, max);
  }
  for (const key of FOOTER_EXTRA_HREF) {
    if (typeof raw[key] === "string") out[key] = cleanFooterHref(raw[key]);
  }
  for (const key of FOOTER_EXTRA_BOOL) {
    if (typeof raw[key] === "boolean") out[key] = raw[key] as boolean;
  }
  if (Array.isArray(raw.socialLinks)) out.socialLinks = sanitizeSocialLinks(raw.socialLinks);
  return out;
}

/** Read-side defaults: switches are on unless the admin turned them off. */
export function resolveFooterExtras(raw: Partial<FooterConfig> | null | undefined): Required<Pick<FooterConfig, BoolKey>> &
  Pick<FooterConfig, TextKey | HrefKey> & { socialLinks: FooterSocialLink[] } {
  const r = (raw ?? {}) as Partial<Record<string, unknown>>;
  const text = (k: TextKey) => (typeof r[k] === "string" ? (r[k] as string).trim() : "");
  const href = (k: HrefKey) => cleanFooterHref(r[k]);
  const on = (k: BoolKey) => r[k] !== false;
  return {
    marketsText: text("marketsText"),
    primaryCtaLabel: text("primaryCtaLabel"),
    secondaryCtaLabel: text("secondaryCtaLabel"),
    contactLinkLabel: text("contactLinkLabel"),
    founderNameOverride: text("founderNameOverride"),
    subscribeIntro: text("subscribeIntro"),
    subscribeHighlight: text("subscribeHighlight"),
    subscribeSuccessMessage: text("subscribeSuccessMessage"),
    cookieLabel: text("cookieLabel"),
    socialHeading: text("socialHeading"),
    resourcesHeading: text("resourcesHeading"),
    socialLinks: sanitizeSocialLinks(r.socialLinks),
    primaryCtaHref: href("primaryCtaHref"),
    secondaryCtaHref: href("secondaryCtaHref"),
    contactLinkHref: href("contactLinkHref"),
    bottomNoteHref: href("bottomNoteHref"),
    showMarkets: on("showMarkets"),
    showTrustBadge: on("showTrustBadge"),
    showLogo: on("showLogo"),
    showFounder: on("showFounder"),
    showBottomBar: on("showBottomBar"),
    showContactLink: on("showContactLink"),
    showSubscribeIntro: on("showSubscribeIntro"),
    showSubscribeHighlight: on("showSubscribeHighlight"),
    showSocialLinks: on("showSocialLinks"),
    showResourcesColumn: on("showResourcesColumn"),
  };
}
