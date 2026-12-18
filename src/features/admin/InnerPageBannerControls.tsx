"use client";

import React from "react";
import { Plus, Trash2, RotateCcw } from "lucide-react";
import {
  getInnerPageDefaults,
  type InnerPageCardItem,
} from "@/features/pages/inner-page-defaults";

interface InnerPageBannerControlsProps {
  pageSlug?: string;
  config?: Record<string, unknown>;
  onChange: (nextConfig: Record<string, unknown>) => void;
}

export function InnerPageBannerControls({
  pageSlug = "about",
  config,
  onChange,
}: InnerPageBannerControlsProps) {
  const defaults = getInnerPageDefaults(pageSlug);

  const bannerVariant =
    config?.bannerVariant === "image" || config?.bannerVariant === "editorial"
      ? config.bannerVariant
      : "default";
  const badgeLabel =
    typeof config?.badgeLabel === "string" ? config.badgeLabel : "";
  const watermarkLabel =
    typeof config?.watermarkLabel === "string" ? config.watermarkLabel : "";
  const bannerImageUrl =
    typeof config?.bannerImageUrl === "string" ? config.bannerImageUrl : "";
  const secondaryCtaLabel =
    typeof config?.secondaryCtaLabel === "string"
      ? config.secondaryCtaLabel
      : "";
  const secondaryCtaHref =
    typeof config?.secondaryCtaHref === "string" ? config.secondaryCtaHref : "";

  const sectionEyebrow =
    typeof config?.sectionEyebrow === "string" ? config.sectionEyebrow : "";
  const sectionHeading =
    typeof config?.sectionHeading === "string" ? config.sectionHeading : "";
  const accentPhrase =
    typeof config?.accentPhrase === "string" ? config.accentPhrase : "";
  const sectionHeadingSuffix =
    typeof config?.sectionHeadingSuffix === "string"
      ? config.sectionHeadingSuffix
      : "";
  const cardEyebrow =
    typeof config?.cardEyebrow === "string" ? config.cardEyebrow : "";
  const cardTitle =
    typeof config?.cardTitle === "string" ? config.cardTitle : "";
  const bodyParagraph1 =
    typeof config?.bodyParagraph1 === "string" ? config.bodyParagraph1 : "";
  const bodyParagraph2 =
    typeof config?.bodyParagraph2 === "string" ? config.bodyParagraph2 : "";
  const bodyParagraph3 =
    typeof config?.bodyParagraph3 === "string" ? config.bodyParagraph3 : "";
  const secondaryEyebrow =
    typeof config?.secondaryEyebrow === "string" ? config.secondaryEyebrow : "";
  const secondaryHeading =
    typeof config?.secondaryHeading === "string" ? config.secondaryHeading : "";
  const secondaryDescription =
    typeof config?.secondaryDescription === "string"
      ? config.secondaryDescription
      : "";
  const showBodySection =
    typeof config?.showBodySection === "boolean" ? config.showBodySection : true;
  const showSecondarySection =
    typeof config?.showSecondarySection === "boolean"
      ? config.showSecondarySection
      : true;

  const rawCards = Array.isArray(config?.innerCards)
    ? (config?.innerCards as InnerPageCardItem[])
    : [];

  const patch = (next: Record<string, unknown>) =>
    onChange({
      ...config,
      ...next,
    });

  const updateCard = (index: number, nextFields: Partial<InnerPageCardItem>) => {
    const base = rawCards.length > 0 ? [...rawCards] : [...defaults.innerCards];
    const current = base[index];
    if (!current) return;
    base[index] = { ...current, ...nextFields };
    patch({ innerCards: base });
  };

  const addCard = () => {
    const base = rawCards.length > 0 ? [...rawCards] : [...defaults.innerCards];
    const nextIdx = base.length + 1;
    base.push({
      id: `${pageSlug}_card_${Date.now()}`,
      tag: `0${nextIdx}`,
      title: `Highlight ${nextIdx}`,
      description: "Describe the operational benefit or deliverable.",
    });
    patch({ innerCards: base });
  };

  const removeCard = (index: number) => {
    const base = rawCards.length > 0 ? [...rawCards] : [...defaults.innerCards];
    const filtered = base.filter((_, i) => i !== index);
    patch({ innerCards: filtered });
  };

  return (
    <div className="space-y-3.5 rounded-lg border border-line-subtle bg-surface-muted/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
          Inner Page Banner &amp; Full Section Content ({pageSlug})
        </p>
        <button
          type="button"
          onClick={() =>
            patch({
              sectionEyebrow: defaults.sectionEyebrow,
              sectionHeading: defaults.sectionHeading,
              accentPhrase: defaults.accentPhrase,
              sectionHeadingSuffix: defaults.sectionHeadingSuffix,
              cardEyebrow: defaults.cardEyebrow,
              cardTitle: defaults.cardTitle,
              bodyParagraph1: defaults.bodyParagraph1,
              bodyParagraph2: defaults.bodyParagraph2,
              bodyParagraph3: defaults.bodyParagraph3,
              secondaryEyebrow: defaults.secondaryEyebrow,
              secondaryHeading: defaults.secondaryHeading,
              secondaryDescription: defaults.secondaryDescription,
              innerCards: defaults.innerCards,
            })
          }
          className="inline-flex items-center gap-1 rounded border border-line-subtle bg-surface-card px-2 py-1 text-[10px] font-semibold text-ink-heading hover:border-primary/40"
        >
          <RotateCcw className="h-3 w-3" />
          Load Defaults Into Editor
        </button>
      </div>

      {/* Banner Surface + Image */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div>
          <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            Banner Surface
          </label>
          <select
            value={bannerVariant}
            onChange={(e) => patch({ bannerVariant: e.target.value })}
            aria-label="Banner Surface"
            className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
          >
            <option value="default">Route Default</option>
            <option value="image">Dark Artwork Island (#1F1F1F)</option>
            <option value="editorial">Light Editorial Island</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            Banner Artwork URL (Optional)
          </label>
          <input
            type="text"
            value={bannerImageUrl}
            onChange={(e) => patch({ bannerImageUrl: e.target.value })}
            placeholder="/images/mt-ribbon-flow.jpg"
            className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div>
          <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            Eyebrow Badge Override
          </label>
          <input
            type="text"
            value={badgeLabel}
            onChange={(e) => patch({ badgeLabel: e.target.value })}
            placeholder="Route default badge"
            className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
          />
        </div>
        <div>
          <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            Vertical Watermark
          </label>
          <input
            type="text"
            value={watermarkLabel}
            onChange={(e) => patch({ watermarkLabel: e.target.value })}
            placeholder="Auto from breadcrumb"
            className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
          />
        </div>
      </div>

      {/* Secondary Hero Button */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div>
          <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            Secondary Hero Button Label
          </label>
          <input
            type="text"
            value={secondaryCtaLabel}
            onChange={(e) => patch({ secondaryCtaLabel: e.target.value })}
            placeholder="e.g. See Live Demo"
            className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
          />
        </div>
        <div>
          <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            Secondary Hero Button Link
          </label>
          <input
            type="text"
            value={secondaryCtaHref}
            onChange={(e) => patch({ secondaryCtaHref: e.target.value })}
            placeholder="/demos"
            className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
          />
        </div>
      </div>

      {/* Main Body Section Copy */}
      <div className="space-y-2 border-t border-line-subtle pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
            Main Page Section Copy
          </p>
          <div className="flex items-center gap-3 text-[11px] text-ink-body">
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={showBodySection}
                onChange={(e) => patch({ showBodySection: e.target.checked })}
              />
              Show Main Section
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={showSecondarySection}
                onChange={(e) =>
                  patch({ showSecondarySection: e.target.checked })
                }
              />
              Show Secondary Section
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Section Eyebrow
            </label>
            <input
              type="text"
              value={sectionEyebrow}
              onChange={(e) => patch({ sectionEyebrow: e.target.value })}
              placeholder={defaults.sectionEyebrow || "/ section /"}
              className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Gradient Highlight Phrase (Optional)
            </label>
            <input
              type="text"
              value={accentPhrase}
              onChange={(e) => patch({ accentPhrase: e.target.value })}
              placeholder={defaults.accentPhrase || "Optional gradient phrase"}
              className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Section Heading
            </label>
            <input
              type="text"
              value={sectionHeading}
              onChange={(e) => patch({ sectionHeading: e.target.value })}
              placeholder={defaults.sectionHeading || "Main section heading"}
              className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Heading Suffix (After Gradient Phrase)
            </label>
            <input
              type="text"
              value={sectionHeadingSuffix}
              onChange={(e) => patch({ sectionHeadingSuffix: e.target.value })}
              placeholder={defaults.sectionHeadingSuffix || "Optional suffix"}
              className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
            />
          </div>
        </div>

        {(defaults.cardTitle || cardTitle || pageSlug === "about") && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                Story Card Eyebrow
              </label>
              <input
                type="text"
                value={cardEyebrow}
                onChange={(e) => patch({ cardEyebrow: e.target.value })}
                placeholder={defaults.cardEyebrow}
                className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                Story Card Heading
              </label>
              <input
                type="text"
                value={cardTitle}
                onChange={(e) => patch({ cardTitle: e.target.value })}
                placeholder={defaults.cardTitle}
                className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
              />
            </div>
          </div>
        )}

        <div>
          <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            Primary Intro / Story Paragraph
          </label>
          <textarea
            rows={2}
            value={bodyParagraph1}
            onChange={(e) => patch({ bodyParagraph1: e.target.value })}
            placeholder={defaults.bodyParagraph1 || "Section intro paragraph"}
            className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
          />
        </div>

        {pageSlug === "about" && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                Story Paragraph 2
              </label>
              <textarea
                rows={2}
                value={bodyParagraph2}
                onChange={(e) => patch({ bodyParagraph2: e.target.value })}
                placeholder={defaults.bodyParagraph2}
                className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                Story Paragraph 3
              </label>
              <textarea
                rows={2}
                value={bodyParagraph3}
                onChange={(e) => patch({ bodyParagraph3: e.target.value })}
                placeholder={defaults.bodyParagraph3}
                className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
              />
            </div>
          </div>
        )}

        {/* Secondary Callout / Section Header */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Secondary Eyebrow
            </label>
            <input
              type="text"
              value={secondaryEyebrow}
              onChange={(e) => patch({ secondaryEyebrow: e.target.value })}
              placeholder={defaults.secondaryEyebrow || "Secondary eyebrow"}
              className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Secondary Heading
            </label>
            <input
              type="text"
              value={secondaryHeading}
              onChange={(e) => patch({ secondaryHeading: e.target.value })}
              placeholder={defaults.secondaryHeading || "Secondary heading"}
              className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Secondary Description
            </label>
            <input
              type="text"
              value={secondaryDescription}
              onChange={(e) => patch({ secondaryDescription: e.target.value })}
              placeholder={
                defaults.secondaryDescription || "Secondary description"
              }
              className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
            />
          </div>
        </div>
      </div>

      {/* Editable Cards / Principles / Phases / Deliverables */}
      {(defaults.innerCards.length > 0 || rawCards.length > 0) && (
        <div className="space-y-2 border-t border-line-subtle pt-3">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              Page Cards / Principles / Stages (
              {(rawCards.length > 0 ? rawCards : defaults.innerCards).length})
            </p>
            <button
              type="button"
              onClick={addCard}
              className="inline-flex items-center gap-1 rounded border border-line-subtle bg-surface-card px-2 py-1 text-[10px] font-semibold text-ink-heading hover:border-primary/40"
            >
              <Plus className="h-3 w-3" />
              Add Card
            </button>
          </div>

          <div className="space-y-2">
            {(rawCards.length > 0 ? rawCards : defaults.innerCards).map(
              (card, cIdx) => (
                <div
                  key={card.id || cIdx}
                  className="grid grid-cols-1 gap-2 rounded-lg border border-line-subtle bg-surface-card p-2 sm:grid-cols-[5.5rem_1fr_1.4fr_auto]"
                >
                  <input
                    type="text"
                    value={card.tag}
                    onChange={(e) => updateCard(cIdx, { tag: e.target.value })}
                    placeholder="01"
                    aria-label={`Card ${cIdx + 1} Tag`}
                    className="rounded border border-line-subtle bg-surface-muted/40 px-2 py-1 text-xs font-mono text-ink-heading"
                  />
                  <input
                    type="text"
                    value={card.title}
                    onChange={(e) => updateCard(cIdx, { title: e.target.value })}
                    placeholder="Card title"
                    aria-label={`Card ${cIdx + 1} Title`}
                    className="rounded border border-line-subtle bg-surface-muted/40 px-2 py-1 text-xs font-medium text-ink-heading"
                  />
                  <input
                    type="text"
                    value={card.description}
                    onChange={(e) =>
                      updateCard(cIdx, { description: e.target.value })
                    }
                    placeholder="Card description"
                    aria-label={`Card ${cIdx + 1} Description`}
                    className="rounded border border-line-subtle bg-surface-muted/40 px-2 py-1 text-xs text-ink-body"
                  />
                  <button
                    type="button"
                    onClick={() => removeCard(cIdx)}
                    title="Remove card"
                    aria-label={`Remove card ${cIdx + 1}`}
                    className="inline-flex items-center justify-center rounded border border-line-subtle px-2 py-1 text-ink-muted hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
