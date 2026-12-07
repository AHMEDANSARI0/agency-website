/**
 * Home "/ projects /" cards edited in Admin → Pages → Home → Projects section.
 * When at least one visible card exists the section shows these cards;
 * otherwise it falls back to the published case studies.
 */
export interface HomeProjectCard {
  id: string;
  title: string;
  summary: string;
  imageUrl: string;
  imageAlt: string;
  href: string;
  linkLabel: string;
  isVisible: boolean;
}

export const MAX_PROJECT_CARDS = 12;

const str = (value: unknown, max: number): string =>
  typeof value === "string"
    ? value.replace(/<[^>]*>/g, "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max)
    : "";

/** Same-site path or http(s) URL; anything else becomes "". */
export function safeCardUrl(value: unknown, max = 300): string {
  const t = str(value, max);
  if (!t || /[\\\s]/.test(t)) return "";
  if (t.startsWith("/") && !t.startsWith("//")) return t;
  if (/^https?:\/\//i.test(t)) return t;
  return "";
}

export function normalizeProjectCards(value: unknown): HomeProjectCard[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, MAX_PROJECT_CARDS)
    .map((raw, idx) => {
      const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
      return {
        id: str(obj.id, 48) || `pc_${idx + 1}`,
        title: str(obj.title, 120),
        summary: str(obj.summary, 320),
        imageUrl: safeCardUrl(obj.imageUrl),
        imageAlt: str(obj.imageAlt, 140),
        href: safeCardUrl(obj.href, 240),
        linkLabel: str(obj.linkLabel, 40),
        isVisible: obj.isVisible !== false,
      };
    })
    .filter((card) => card.title.length > 0);
}

export function visibleProjectCards(value: unknown): HomeProjectCard[] {
  return normalizeProjectCards(value).filter((card) => card.isVisible);
}
