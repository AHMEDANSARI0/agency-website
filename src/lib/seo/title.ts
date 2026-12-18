/**
 * Page title normalization utilities ensuring brand name ("Montolab")
 * never appears twice when Next.js applies `%s | Montolab`.
 */

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Strips any trailing brand suffix (e.g. ` | Montolab`, ` — Montolab`,
 * ` - Montolab`, ` | Montolab Insights`) from a child page title so the
 * root layout template `%s | ${companyName}` never doubles the brand.
 */
export function stripTrailingBrand(
  rawTitle: string,
  brandName = "Montolab"
): string {
  const safeBrand = escapeRegExp(brandName.trim() || "Montolab");
  let cleaned = rawTitle.trim();

  const trailingPattern = new RegExp(
    `(?:\\s*[|—–\\-:]\\s*${safeBrand}(?:\\s+Insights)?)+$`,
    "i"
  );
  cleaned = cleaned.replace(trailingPattern, "").trim();

  // Also prevent leading "Montolab | ..." on non-home child pages
  const leadingPattern = new RegExp(`^${safeBrand}\\s*[|—–\\-:]\\s*`, "i");
  if (leadingPattern.test(cleaned)) {
    cleaned = cleaned.replace(leadingPattern, "").trim();
  }

  return cleaned || rawTitle.trim();
}

/**
 * Builds the exact home page title (`title: { absolute }`) and guarantees
 * the brand name appears once cleanly.
 */
export function buildHomeAbsoluteTitle(
  rawSeoTitle: string | undefined,
  companyName = "Montolab",
  positioning = "AI Automation & Business Operations Partner"
): string {
  const brand = companyName.trim() || "Montolab";
  const fallback = `${brand} — ${positioning.trim()}`;
  if (!rawSeoTitle || !rawSeoTitle.trim()) {
    return fallback;
  }

  const core = stripTrailingBrand(rawSeoTitle, brand);
  if (!core) {
    return fallback;
  }

  // If the remaining text already mentions the brand name, return as-is
  if (new RegExp(`\\b${escapeRegExp(brand)}\\b`, "i").test(core)) {
    return core;
  }

  return `${brand} — ${core}`;
}

/** Google shows roughly 60–70 characters; the site audit warns above 70. */
export const PAGE_TITLE_MAX = 70;

export interface FittedPageTitle {
  /** Value for Next.js `metadata.title` (a string gets the `%s | Brand` template). */
  title: string | { absolute: string };
  /** The exact text that ends up in the browser tab / search results. */
  display: string;
  /** How the title was shortened, if at all. */
  fit: "full" | "brand-dropped" | "trimmed";
}

/**
 * Phase 28: keeps `<title>` within {@link PAGE_TITLE_MAX} characters without
 * editing what the owner saved in Admin.
 *  1. "Child | Brand" fits → used as-is (normal template).
 *  2. Otherwise the brand suffix is dropped (keywords matter more than the brand on inner pages).
 *  3. Still too long → trailing " | " / " — " segments are removed, then it is cut at a word boundary.
 */
export function fitPageTitle(
  rawChildTitle: string,
  brandName = "Montolab",
  max: number = PAGE_TITLE_MAX
): FittedPageTitle {
  const brand = brandName.trim() || "Montolab";
  const child = stripTrailingBrand(rawChildTitle, brand).replace(/\s+/g, " ").trim();
  // Phase 47: "About Montolab" / "Montolab pricing" already name the brand → no " | Montolab" again.
  if (child.length <= max && new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(brand)}($|[^\\p{L}\\p{N}])`, "iu").test(child)) {
    return { title: { absolute: child }, display: child, fit: "full" };
  }
  const full = `${child} | ${brand}`;
  if (full.length <= max) return { title: child, display: full, fit: "full" };
  if (child.length <= max) return { title: { absolute: child }, display: child, fit: "brand-dropped" };

  const segments = child.split(/\s+[|—–]\s+/);
  while (segments.length > 1 && segments.join(" | ").length > max) segments.pop();
  let trimmed = segments.join(" | ");
  if (trimmed.length > max) {
    const cut = trimmed.slice(0, max + 1);
    const lastSpace = cut.lastIndexOf(" ");
    trimmed = (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : trimmed.slice(0, max)).trim();
    // Never end on a dangling joiner ("… Workflows and", "… Rules &").
    const dangling = /(?:[\s,;:&|—–-]+|\s+(?:and|or|of|the|for|to|with|in|on|a|an|vs\.?|&))+$/i;
    while (dangling.test(trimmed)) trimmed = trimmed.replace(dangling, "").trim();
  }
  if (`${trimmed} | ${brand}`.length <= max) {
    return { title: trimmed, display: `${trimmed} | ${brand}`, fit: "trimmed" };
  }
  return { title: { absolute: trimmed }, display: trimmed, fit: "trimmed" };
}
