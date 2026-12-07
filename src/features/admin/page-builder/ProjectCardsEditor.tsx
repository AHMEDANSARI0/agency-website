"use client";

import React from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import {
  MAX_PROJECT_CARDS,
  normalizeProjectCards,
  type HomeProjectCard,
} from "@/features/home/project-cards";
import { AdminImageField } from "@/features/admin/page-builder/AdminImageField";
import { SITE_LINKS_LIST_ID } from "@/features/admin/pages/SiteLinksDatalist";

interface ProjectCardsEditorProps {
  value: unknown;
  onChange: (cards: HomeProjectCard[]) => void;
}

const FIELD =
  "w-full rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading";

function rawCards(value: unknown): HomeProjectCard[] {
  // Keep cards with an empty title while the owner is typing.
  if (!Array.isArray(value)) return [];
  return value.map((raw, idx) => {
    const obj = (raw && typeof raw === "object" ? raw : {}) as Partial<HomeProjectCard>;
    return {
      id: obj.id || `pc_${idx + 1}`,
      title: obj.title ?? "",
      summary: obj.summary ?? "",
      imageUrl: obj.imageUrl ?? "",
      imageAlt: obj.imageAlt ?? "",
      href: obj.href ?? "",
      linkLabel: obj.linkLabel ?? "",
      isVisible: obj.isVisible !== false,
    };
  });
}

/** Home "/ projects /" hover cards: image, title, text, link, order, show/hide. */
export function ProjectCardsEditor({ value, onChange }: ProjectCardsEditorProps) {
  const cards = rawCards(value);
  const update = (idx: number, patch: Partial<HomeProjectCard>) =>
    onChange(cards.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= cards.length) return;
    const next = [...cards];
    [next[idx], next[target]] = [next[target], next[idx]];
    onChange(next);
  };
  const add = () =>
    onChange([
      ...cards,
      {
        id: `pc_${Date.now().toString(36)}`,
        title: "New project",
        summary: "",
        imageUrl: "",
        imageAlt: "",
        href: "",
        linkLabel: "Explore more",
        isVisible: true,
      },
    ]);
  const liveCount = normalizeProjectCards(cards).filter((c) => c.isVisible).length;

  return (
    <div className="space-y-2 rounded-lg border border-line-subtle bg-canvas-tertiary/30 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
          Project cards ({liveCount} visible)
        </span>
        <button
          type="button"
          onClick={add}
          disabled={cards.length >= MAX_PROJECT_CARDS}
          className="inline-flex items-center gap-1 rounded-md bg-primary px-2 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
        >
          <Plus className="h-3 w-3" aria-hidden="true" /> Add card
        </button>
      </div>
      <p className="text-[11px] text-ink-muted">
        {liveCount > 0
          ? "These cards replace the case-study cards on the home page. The first 4 show; the arrows rotate the rest."
          : "No custom cards yet, so published case studies are shown. Add a card to take control."}{" "}
        On phones the image and text are always visible (no hover needed).
      </p>

      {cards.map((card, idx) => (
        <div
          key={card.id}
          className={`space-y-2 rounded-lg border border-line-subtle bg-surface-card p-2 ${card.isVisible ? "" : "opacity-60"}`}
        >
          <div className="flex items-center gap-1">
            <span className="mr-auto font-mono text-[10px] text-ink-muted">
              Card {idx + 1}
            </span>
            <button type="button" onClick={() => update(idx, { isVisible: !card.isVisible })} className="rounded p-1 text-ink-muted hover:text-primary" aria-label={card.isVisible ? "Hide card" : "Show card"}>
              {card.isVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            </button>
            <button type="button" onClick={() => move(idx, -1)} disabled={idx === 0} className="rounded p-1 text-ink-muted hover:text-primary disabled:opacity-30" aria-label="Move card up">
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => move(idx, 1)} disabled={idx === cards.length - 1} className="rounded p-1 text-ink-muted hover:text-primary disabled:opacity-30" aria-label="Move card down">
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => onChange(cards.filter((_, i) => i !== idx))} className="rounded p-1 text-ink-muted hover:text-red-500" aria-label="Delete card">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <input value={card.title} onChange={(e) => update(idx, { title: e.target.value })} placeholder="Card title" className={FIELD} aria-label="Card title" />
          <textarea rows={2} value={card.summary} onChange={(e) => update(idx, { summary: e.target.value })} placeholder="Short description shown on hover / always on mobile" className={FIELD} aria-label="Card description" />
          <div className="grid grid-cols-2 gap-2">
            <input value={card.href} onChange={(e) => update(idx, { href: e.target.value })} list={SITE_LINKS_LIST_ID} placeholder="/case-studies/... or https://..." className={FIELD} aria-label="Card link" />
            <input value={card.linkLabel} onChange={(e) => update(idx, { linkLabel: e.target.value })} placeholder="Explore more" className={FIELD} aria-label="Card link label" />
          </div>
          <AdminImageField
            label="Card image"
            value={card.imageUrl}
            altHint={card.title}
            onChange={(url, altText) =>
              update(idx, {
                imageUrl: url,
                ...(altText && !card.imageAlt ? { imageAlt: altText } : {}),
              })
            }
          />
          <input value={card.imageAlt} onChange={(e) => update(idx, { imageAlt: e.target.value })} placeholder="Image alt text (for SEO & screen readers)" className={FIELD} aria-label="Card image alt text" />
        </div>
      ))}
    </div>
  );
}
