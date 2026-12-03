export const MONTOLAB_BRAND_NAME = "Montolab";
export const MONTOLAB_TAGLINE = "Future Tech & Automation";

const PROTECTED_THEME_PRESET_NAMES = new Set([
  "OmniFlow Red Glass",
  "OmniFlow Indigo Signature",
  "OmniFlow Dark Purple AI",
]);

const SKIPPED_OBJECT_KEYS = new Set([
  "passwordHash",
  "sessionSecret",
  "staffUsers",
  "themePresetId",
  "builtInId",
]);

export function normalizeMontolabString(value: string): string {
  if (!value || (!value.includes("OmniFlow") && !value.includes("omniflow.example"))) {
    return value;
  }
  const trimmed = value.trim();
  if (
    PROTECTED_THEME_PRESET_NAMES.has(trimmed) ||
    trimmed.startsWith("/images/omniflow-") ||
    trimmed.startsWith("omniflow-") ||
    trimmed.startsWith("__Host-omniflow") ||
    trimmed === "hello@omniflow.example"
  ) {
    return value;
  }
  return value
    .replace(/\bOmniFlow\s+AI\b/g, MONTOLAB_BRAND_NAME)
    .replace(/\bOmniFlow\b/g, MONTOLAB_BRAND_NAME)
    .replace(/omniflow\.example/g, "montolab.example");
}

export function normalizeMontolabDeep<T>(input: T): T {
  if (typeof input === "string") {
    return normalizeMontolabString(input) as unknown as T;
  }
  if (!input || typeof input !== "object") {
    return input;
  }
  if (input instanceof Date) {
    return input;
  }
  if (Array.isArray(input)) {
    let mutated = false;
    const next = input.map((item) => {
      const normalized = normalizeMontolabDeep(item);
      if (normalized !== item) mutated = true;
      return normalized;
    });
    return (mutated ? next : input) as unknown as T;
  }

  const record = input as Record<string, unknown>;
  let mutated = false;
  const clone: Record<string, unknown> = {};

  const hadLegacyBrandName =
    typeof record.companyName === "string" && /omniflow/i.test(record.companyName);

  for (const [key, val] of Object.entries(record)) {
    if (SKIPPED_OBJECT_KEYS.has(key)) {
      clone[key] = val;
      continue;
    }
    const normalized = normalizeMontolabDeep(val);
    if (normalized !== val) mutated = true;
    clone[key] = normalized;
  }

  // Upgrade legacy default symbol-only navbar mode when upgrading from legacy OmniFlow DB row
  if (
    hadLegacyBrandName &&
    clone.navbarStyle &&
    typeof clone.navbarStyle === "object" &&
    !Array.isArray(clone.navbarStyle)
  ) {
    const nav = clone.navbarStyle as Record<string, unknown>;
    if (nav.logoMode === "symbol") {
      clone.navbarStyle = { ...nav, logoMode: "full" };
      mutated = true;
    }
  }

  // Upgrade legacy BrandAssetConfig default logo/favicon/tagline if migrating from OmniFlow
  if (
    typeof record.brandName === "string" &&
    /omniflow/i.test(record.brandName) &&
    "lightLogoUrl" in record &&
    "faviconUrl" in record
  ) {
    if (!clone.lightLogoUrl) {
      clone.lightLogoUrl = "/logo.svg";
      mutated = true;
    }
    if (!clone.darkLogoUrl && clone.lightLogoUrl === "/logo.svg") {
      clone.darkLogoUrl = "/logo-dark.svg";
      mutated = true;
    }
    if (clone.faviconUrl === "/favicon.ico") {
      clone.faviconUrl = null;
      mutated = true;
    }
    if (!clone.ogImageUrl) {
      clone.ogImageUrl = "/og-image.png";
      mutated = true;
    }
    if (
      typeof clone.tagline === "string" &&
      (clone.tagline === "AI Automation & Business Solutions" ||
        clone.tagline === "Automate the work. Accelerate the business.")
    ) {
      clone.tagline = MONTOLAB_TAGLINE;
      mutated = true;
    }
    if (
      typeof clone.altText === "string" &&
      /omniflow/i.test(record.altText as string)
    ) {
      clone.altText = `${MONTOLAB_BRAND_NAME} — ${MONTOLAB_TAGLINE}`;
      mutated = true;
    }
  }

  return (mutated ? clone : input) as T;
}
