import type { ServiceItem } from "@/types/content";

/**
 * Phase 39 — the Services index heading is computed from the PUBLISHED
 * services. No hardcoded numbers: "(01 — 08)", "three flagship … five pillars"
 * etc. are never shown unless the published list really has them.
 *
 * Owner text can use {count} (number of published services). Old built-in
 * defaults that claimed a fixed catalogue size (still stored in some page
 * documents) are recognised and replaced by the computed text.
 */

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

export function numberWord(n: number): string {
  return NUMBER_WORDS[n] ?? String(n);
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

const capitalise = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** A hardcoded "(01 — 08)" style range (any dash, optional spaces / zero padding). */
const RANGE_RE = /\s*\(\s*0?1\s*[—–-]\s*\d{1,2}\s*\)\s*/g;

/** Legacy built-in heading that claimed a fixed catalogue ("three flagship … five … pillars"). */
function isLegacyCountClaim(text: string): boolean {
  const t = text.toLowerCase();
  return (/\bflagship\b/.test(t) && /\bpillars?\b/.test(t)) || /\b(one|two|three|four|five|six|seven|eight|nine|ten)\b[^.]*\bpractice pillars?\b/.test(t);
}

export interface CatalogCopyInput {
  eyebrow: string;
  heading: string;
}

export interface CatalogCopy {
  /** False when there is no published service: the whole catalogue section is hidden. */
  show: boolean;
  eyebrow: string;
  heading: string;
  /** Pillar / flagship badges only make sense with enough items. */
  showPillarBadges: boolean;
}

export function computedCatalogHeading(services: readonly Pick<ServiceItem, "isFlagshipPriority">[]): string {
  const count = services.length;
  if (count <= 0) return "";
  if (count === 1) return "One focused service, delivered end to end.";
  const flagship = services.filter((s) => s.isFlagshipPriority).length;
  const others = count - flagship;
  if (flagship >= 1 && others >= 1) {
    return `${capitalise(numberWord(flagship))} flagship ${flagship === 1 ? "service" : "services"} plus ${numberWord(others)} specialist ${others === 1 ? "service" : "services"}.`;
  }
  return `${capitalise(numberWord(count))} services, each delivered with a written scope.`;
}

export function resolveCatalogCopy(
  input: CatalogCopyInput,
  services: readonly Pick<ServiceItem, "isFlagshipPriority">[]
): CatalogCopy {
  const count = services.length;
  if (count === 0) return { show: false, eyebrow: "", heading: "", showPillarBadges: false };

  const fill = (s: string) => s.replace(/\{count\}/g, String(count));

  const stripped = fill(input.eyebrow || "").replace(RANGE_RE, " ").replace(/\s{2,}/g, " ").trim();
  // The old built-in "Full Practice Catalog" implied a large catalogue.
  const baseEyebrow = !stripped || /^full practice catalog$/i.test(stripped) ? "Service Catalog" : stripped;
  const eyebrow = count >= 2 ? `${baseEyebrow} (01 — ${pad2(count)})` : baseEyebrow;

  const rawHeading = fill(input.heading || "").trim();
  const heading = !rawHeading || isLegacyCountClaim(rawHeading) ? computedCatalogHeading(services) : rawHeading;

  return { show: true, eyebrow, heading, showPillarBadges: count >= 3 };
}
