export interface BrandAssetConfig {
  brandName: string;
  tagline: string;
  altText: string;
  lightLogoUrl: string | null;
  darkLogoUrl: string | null;
  symbolUrl: string | null;
  faviconUrl: string | null;
  ogImageUrl: string | null;
  showTextFallback: boolean;
  /** Phase 32: link-preview (Open Graph / X / WhatsApp / LinkedIn) card settings. */
  shareCard?: ShareCardSettings;
  updatedAt: string;
  updatedBy?: string;
}

/**
 * Phase 32 — Admin → Storefront → Brand → "Social sharing".
 * Empty text fields fall back to the live site text (Site settings / page SEO),
 * so the card never goes stale when the copy changes.
 */
export interface ShareCardSettings {
  /** "auto" = branded card drawn per page at deploy; "custom" = ogImageUrl for every page. */
  mode: "auto" | "custom";
  style: "light" | "dark";
  /** null = the Primary button colour from Admin → Theme → Buttons. */
  accentColor: string | null;
  /** Home card small line above the headline (default: Site settings → positioning). */
  eyebrow: string;
  /** Home card headline (default: Site settings → tagline). */
  headline: string;
  /** Home card supporting line (default: Home page SEO description). */
  subline: string;
  /** Top-right pill (default: target markets). Empty + showBadge false hides it. */
  badge: string;
  showBadge: boolean;
  /** Bottom-right button text (default: Site settings → primary CTA label). */
  ctaLabel: string;
  showCta: boolean;
  /** true = every page/post gets its own card with its own title. */
  perPageCards: boolean;
}
