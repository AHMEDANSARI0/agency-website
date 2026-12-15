import type { PricingConfig, SiteSettings } from "@/types/content";
import { hasConfiguredContactEmail } from "@/lib/placeholders";

/**
 * Phase 40 (A7) — the public site never ships unfilled owner tokens such as
 * `{{CONTACT_EMAIL}}` / `{{PRICE_FROM}}`, not even inside the page data
 * (RSC payload). Admin keeps reading the stored values, so owners still see
 * what is missing there (Owner values / Live site report).
 *
 * - contact email: an unset / placeholder / example address becomes "" and
 *   every email row, mailto link and JSON-LD email hides;
 * - pricing: a "from" price shows ONLY when PRICE_FROM is set. Without it,
 *   sentences that mention the price are dropped and a price label that is
 *   only the token becomes "" (cards then show their own quote note);
 * - support hours with a token become "".
 */
const TOKEN_RE = /\{\{[A-Z0-9_]+\}\}/;
const PRICE_TOKEN = "{{PRICE_FROM}}";

/** Drop the sentences that still contain an unfilled token; "" when nothing is left. */
export function dropTokenSentences(text: string): string {
  if (!TOKEN_RE.test(text)) return text;
  const kept = text
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => !TOKEN_RE.test(sentence))
    .join(" ")
    .trim();
  return kept;
}

function cleanValue(value: unknown, price: string): unknown {
  if (typeof value === "string") {
    const filled = price ? value.replaceAll(PRICE_TOKEN, () => price) : value;
    return dropTokenSentences(filled);
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => cleanValue(item, price))
      .filter((item) => !(typeof item === "string" && item === ""));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, inner]) => [key, cleanValue(inner, price)])
    );
  }
  return value;
}

/** Pricing with the owner's starting price filled in, or every unfilled price mention removed. */
export function publicPricingConfig(pricing: PricingConfig, priceFrom: string | undefined): PricingConfig {
  const price = priceFrom && !TOKEN_RE.test(priceFrom) ? priceFrom.trim() : "";
  return cleanValue(pricing, price) as PricingConfig;
}

/** The site settings as the public website may render and serialise them. */
export function toPublicSiteSettings(settings: SiteSettings, pricing: PricingConfig): SiteSettings {
  const price = settings.ownerValues?.priceFrom?.trim() || process.env.OWNER_PRICE_FROM?.trim() || "";
  return {
    ...settings,
    contactEmail: hasConfiguredContactEmail(settings.contactEmail) ? settings.contactEmail.trim() : "",
    supportHours: TOKEN_RE.test(settings.supportHours ?? "") ? "" : settings.supportHours ?? "",
    pricingConfig: publicPricingConfig(pricing, price),
  };
}
