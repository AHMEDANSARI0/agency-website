import { sanitizePlainText } from "@/lib/validation/common";
import { isNeuralBlockKind } from "@/features/home-neural/neural-blocks";
import { sanitizeHeroLayout } from "@/features/home-neural/hero-layout";

type SafeAsset = (val: unknown, maxLen?: number) => string | undefined;

const TEXT_LIMITS: Record<string, number> = {
  eyebrow: 80,
  accent: 160,
  body2: 900,
  watermark: 40,
};

const ITEM_TEXT_LIMITS: Record<string, number> = {
  title: 160,
  text: 600,
  value: 24,
  label: 80,
  tag: 160,
};

function sanitizeItems(raw: unknown, max: number, safeAsset: SafeAsset) {
  if (!Array.isArray(raw)) return undefined;
  return raw.slice(0, max).map((entry, idx) => {
    const obj = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
    const out: Record<string, string> = {
      id: sanitizePlainText(String(obj.id || `nx_${idx + 1}`), 40) || `nx_${idx + 1}`,
    };
    for (const [key, limit] of Object.entries(ITEM_TEXT_LIMITS)) {
      out[key] = typeof obj[key] === "string" ? sanitizePlainText(obj[key] as string, limit) : "";
    }
    out.imageUrl = safeAsset(obj.imageUrl, 300) ?? "";
    out.href = safeAsset(obj.href, 240) ?? "";
    return out;
  });
}

/**
 * Whitelists the config of a `neural_block` section (new home design). Only
 * plain text, same-site/https links and bounded lists are kept.
 */
export function sanitizeNeuralBlockConfig(
  rawCfg: Record<string, unknown>,
  safeAsset: SafeAsset
): Record<string, unknown> {
  const out: Record<string, unknown> = {
    block: isNeuralBlockKind(rawCfg.block) ? rawCfg.block : "statement",
  };
  for (const [key, limit] of Object.entries(TEXT_LIMITS)) {
    if (typeof rawCfg[key] === "string") out[key] = sanitizePlainText(rawCfg[key] as string, limit);
  }
  if (typeof rawCfg.ctaLabel === "string") out.ctaLabel = sanitizePlainText(rawCfg.ctaLabel, 80);
  if (typeof rawCfg.ctaHref === "string") out.ctaHref = safeAsset(rawCfg.ctaHref, 240) ?? "";
  const image = safeAsset(rawCfg.imageUrl, 300);
  if (image !== undefined) out.imageUrl = image;
  const items = sanitizeItems(rawCfg.items, 12, safeAsset);
  if (items) out.items = items;
  const stats = sanitizeItems(rawCfg.stats, 4, safeAsset);
  if (stats) out.stats = stats;
  // Phase 26: hero copy alignment + paddings (desktop / mobile) from the editor.
  if (out.block === "hero") Object.assign(out, sanitizeHeroLayout(rawCfg));
  return out;
}
