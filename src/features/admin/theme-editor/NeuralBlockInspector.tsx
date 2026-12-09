"use client";

import React from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { PageSectionBlock } from "@/types/content";
import { AdminImageField } from "@/features/admin/page-builder/AdminImageField";
import { SITE_LINKS_LIST_ID } from "@/features/admin/pages/SiteLinksDatalist";
import {
  NEURAL_KIND_SCHEMAS,
  emptyNeuralItem,
  neuralBlockKind,
  nxItems,
  nxText,
  type NeuralItem,
  type NeuralItemField,
  type NeuralListSchema,
} from "@/features/home-neural/neural-blocks";
import {
  HERO_ALIGN_LABELS,
  HERO_ALIGN_OPTIONS,
  HERO_LAYOUT_DEFAULTS,
  HERO_PAD_FIELDS,
  HERO_PAD_KEYS,
  HERO_PAD_MAX,
  heroPadValue,
  isHeroAlign,
} from "@/features/home-neural/hero-layout";

const FIELD =
  "w-full rounded-lg border border-[#D4D4D4] bg-white px-2.5 py-1.5 text-[12px] text-[#303030] focus:border-[#303030] focus:outline-none";
const LABEL = "mb-1 block text-[11px] font-medium text-[#616161]";
const MULTILINE: NeuralItemField[] = ["title", "text"];
const LINK_LIST = SITE_LINKS_LIST_ID;

function TextField({
  label,
  value,
  multiline = false,
  isLink = false,
  onChange,
}: {
  label: string;
  value: string;
  multiline?: boolean;
  isLink?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className={LABEL}>{label}</span>
      {multiline ? (
        <textarea className={`${FIELD} min-h-[64px] resize-y`} value={value} rows={3} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className={FIELD} value={value} list={isLink ? LINK_LIST : undefined} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  );
}

function ListEditor({
  schema,
  items,
  onChange,
}: {
  schema: NeuralListSchema;
  items: NeuralItem[];
  onChange: (items: NeuralItem[]) => void;
}) {
  const fields = Object.entries(schema.fields) as [NeuralItemField, string][];
  const update = (idx: number, key: NeuralItemField, value: string) =>
    onChange(items.map((item, i) => (i === idx ? { ...item, [key]: value } : item)));
  const move = (idx: number, delta: number) => {
    const to = idx + delta;
    if (to < 0 || to >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(idx, 1);
    next.splice(to, 0, moved);
    onChange(next);
  };
  return (
    <fieldset className="space-y-2 border-t border-[#E3E3E3] px-4 py-3">
      <legend className="sr-only">{schema.label}</legend>
      <div className="flex items-center justify-between">
        <p className="text-[12px] font-semibold text-[#303030]">
          {schema.label} <span className="font-normal text-[#8A8A8A]">({items.length}/{schema.max})</span>
        </p>
        <button
          type="button"
          disabled={items.length >= schema.max}
          onClick={() => onChange([...items, emptyNeuralItem(items)])}
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-medium text-[#005BD3] hover:bg-[#F1F1F1] disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add
        </button>
      </div>
      {items.map((item, idx) => (
        <details key={item.id} className="rounded-lg border border-[#E3E3E3] bg-white" open={items.length <= 2}>
          <summary className="flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-[12px] text-[#303030]">
            <span className="min-w-0 flex-1 truncate">
              {idx + 1}. {(item.title || item.value || item.text || "Untitled").split("\n")[0]}
            </span>
            <button type="button" aria-label="Move up" onClick={(e) => (e.preventDefault(), move(idx, -1))} className="rounded p-0.5 text-[#616161] hover:bg-[#F1F1F1]">
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button type="button" aria-label="Move down" onClick={(e) => (e.preventDefault(), move(idx, 1))} className="rounded p-0.5 text-[#616161] hover:bg-[#F1F1F1]">
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Remove item"
              onClick={(e) => (e.preventDefault(), onChange(items.filter((_, i) => i !== idx)))}
              className="rounded p-0.5 text-[#8E1F0B] hover:bg-[#FEE9E8]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </summary>
          <div className="space-y-2 border-t border-[#F1F1F1] px-2.5 py-2">
            {fields.map(([key, label]) =>
              key === "imageUrl" ? (
                <AdminImageField key={key} label={label} value={item.imageUrl} onChange={(url) => update(idx, "imageUrl", url)} />
              ) : (
                <TextField
                  key={key}
                  label={label}
                  value={item[key]}
                  multiline={MULTILINE.includes(key) && /line|Lines|Quote|Description|Paragraph|Features/.test(label)}
                  isLink={key === "href"}
                  onChange={(value) => update(idx, key, value)}
                />
              )
            )}
          </div>
        </details>
      ))}
    </fieldset>
  );
}

/**
 * Phase 26 — hero copy alignment + paddings (desktop / mobile). Empty fields use
 * the defaults (shown as placeholders); values are saved into the block config.
 */
function HeroLayoutEditor({
  config,
  onPatch,
}: {
  config: Record<string, unknown>;
  onPatch: (patch: Record<string, unknown>) => void;
}) {
  const align = isHeroAlign(config.heroAlign) ? config.heroAlign : HERO_LAYOUT_DEFAULTS.heroAlign;
  const customised = isHeroAlign(config.heroAlign) || HERO_PAD_KEYS.some((k) => heroPadValue(config[k]) !== undefined);
  const padInput = (key: (typeof HERO_PAD_KEYS)[number], label: string) => {
    const current = heroPadValue(config[key]);
    const fallback = HERO_LAYOUT_DEFAULTS[key];
    return (
      <label key={key} className="block">
        <span className={LABEL}>{label}</span>
        <span className="relative block">
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={HERO_PAD_MAX}
            step={4}
            data-hero-pad={key}
            className={`${FIELD} pr-7`}
            value={current ?? ""}
            placeholder={fallback === null ? "Auto" : String(fallback)}
            onChange={(e) => onPatch({ [key]: e.target.value === "" ? undefined : heroPadValue(e.target.value) })}
          />
          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-[#8A8A8A]">px</span>
        </span>
      </label>
    );
  };
  return (
    <fieldset className="space-y-3 border-t border-[#E3E3E3] px-4 py-3" data-testid="hero-layout-editor">
      <legend className="sr-only">Hero text layout</legend>
      <div className="flex items-center justify-between">
        <p className="text-[12px] font-semibold text-[#303030]">Text position &amp; padding</p>
        {customised && (
          <button
            type="button"
            onClick={() => onPatch(Object.fromEntries(["heroAlign", ...HERO_PAD_KEYS].map((k) => [k, undefined])))}
            className="rounded-md px-1.5 py-0.5 text-[12px] font-medium text-[#005BD3] hover:bg-[#F1F1F1]"
          >
            Reset
          </button>
        )}
      </div>
      <div>
        <span className={LABEL}>Vertical alignment</span>
        <div role="radiogroup" aria-label="Vertical alignment" className="grid grid-cols-3 gap-1 rounded-lg bg-[#F1F1F1] p-1">
          {HERO_ALIGN_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              role="radio"
              aria-checked={align === opt}
              data-hero-align={opt}
              onClick={() => onPatch({ heroAlign: opt })}
              className={`rounded-md px-2 py-1 text-[12px] font-medium transition-colors ${
                align === opt ? "bg-white text-[#303030] shadow-sm" : "text-[#616161] hover:text-[#303030]"
              }`}
            >
              {HERO_ALIGN_LABELS[opt]}
            </button>
          ))}
        </div>
      </div>
      {(["desktop", "mobile"] as const).map((device) => (
        <div key={device}>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#8A8A8A]">
            {device === "desktop" ? "Desktop padding (scales down on small laptops)" : "Mobile padding (under 768px)"}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {HERO_PAD_FIELDS.filter((f) => f.device === device).map((f) => padInput(f.key, f.label))}
          </div>
        </div>
      ))}
      <p className="text-[11px] leading-snug text-[#8A8A8A]">
        Top is measured from under the menu, so equal top and bottom padding keeps the text exactly in the middle. Desktop &ldquo;Auto&rdquo;
        left/right lines the text up with the page content. Empty = default.
      </p>
    </fieldset>
  );
}

/** Settings panel for one block of the new home design (fields come from its schema). */
export function NeuralBlockInspector({
  section,
  index,
  onUpdateSection,
}: {
  section: PageSectionBlock;
  index: number;
  onUpdateSection: (index: number, patch: Partial<PageSectionBlock>) => void;
}) {
  const kind = neuralBlockKind(section);
  const schema = NEURAL_KIND_SCHEMAS[kind];
  const config = section.config ?? {};
  const setConfig = (key: string, value: unknown) => onUpdateSection(index, { config: { ...config, [key]: value } });
  const patchConfig = (patch: Record<string, unknown>) => {
    const next: Record<string, unknown> = { ...config };
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined) delete next[key];
      else next[key] = value;
    }
    onUpdateSection(index, { config: next as PageSectionBlock["config"] });
  };
  const f = schema.fields;

  return (
    <div data-testid="neural-block-inspector">
      <p className="px-4 pt-3 text-[12px] leading-snug text-[#616161]">{schema.hint}</p>
      <div className="space-y-2.5 px-4 py-3">
        {f.eyebrow && <TextField label={f.eyebrow} value={nxText(section, "eyebrow")} onChange={(v) => setConfig("eyebrow", v)} />}
        {f.title && (
          <TextField label={f.title} value={section.title} multiline={kind !== "hero" && kind !== "gallery"} onChange={(v) => onUpdateSection(index, { title: v })} />
        )}
        {f.subtitle && (
          <TextField label={f.subtitle} value={section.subtitle ?? ""} multiline onChange={(v) => onUpdateSection(index, { subtitle: v })} />
        )}
        {f.body2 && <TextField label={f.body2} value={nxText(section, "body2")} multiline onChange={(v) => setConfig("body2", v)} />}
        {f.accent && <TextField label={f.accent} value={nxText(section, "accent")} onChange={(v) => setConfig("accent", v)} />}
        {f.watermark && <TextField label={f.watermark} value={nxText(section, "watermark")} onChange={(v) => setConfig("watermark", v)} />}
        {f.cta && (
          <div className="grid grid-cols-2 gap-2">
            {kind !== "banner" && (
              <TextField label={`${f.cta} label`} value={nxText(section, "ctaLabel")} onChange={(v) => setConfig("ctaLabel", v)} />
            )}
            <TextField label={`${f.cta} link`} value={nxText(section, "ctaHref")} isLink onChange={(v) => setConfig("ctaHref", v)} />
          </div>
        )}
        {f.imageUrl && <AdminImageField label={f.imageUrl} value={nxText(section, "imageUrl")} onChange={(url) => setConfig("imageUrl", url)} />}
      </div>
      {kind === "hero" && <HeroLayoutEditor config={config as Record<string, unknown>} onPatch={patchConfig} />}
      {schema.items && <ListEditor schema={schema.items} items={nxItems(section)} onChange={(items) => setConfig("items", items)} />}
      {schema.stats && <ListEditor schema={schema.stats} items={nxItems(section, "stats")} onChange={(stats) => setConfig("stats", stats)} />}
    </div>
  );
}
