"use client";

import React from "react";
import type { PageSectionBlock } from "@/types/content";
import { Container } from "@/components/ui/Container";
import { contentBlockOrNull, renderContentBlockBody } from "@/components/sections/blocks/ContentBlockView";
import {
  contentBlockMeta,
  isContentBlockKind,
  resolveContentBlock,
  type BlockContactInfo,
  type ContentBlockKind,
} from "@/features/content-blocks/content-blocks";
import { contentBlockLiveGap, sectionSamplePhrases } from "@/features/admin/builder/sample-check";

/**
 * Phase 47 — a content block in the builder canvas.
 *
 *  - Filled block: the live-site markup, plus a badge when part of it is
 *    hidden on the live site ("2 numbers hidden: add …").
 *  - Empty block (a new one): a GREY example built from the design's
 *    placeholder text — never stored, never public — with a badge saying
 *    the block is hidden on the live site until it is filled in.
 */
export function BuilderBlockPreview({
  section,
  contact,
}: {
  section: PageSectionBlock;
  contact: BlockContactInfo;
}) {
  const kind = section.config?.block;
  if (!isContentBlockKind(kind)) return null;
  const meta = contentBlockMeta(kind as ContentBlockKind);
  const gap = contentBlockLiveGap(section.config, { title: section.title, subtitle: section.subtitle }, contact);
  const hasSample = sectionSamplePhrases(section).length > 0;
  const rendered = contentBlockOrNull(section, contact);

  if (rendered) {
    return (
      <div className="relative" data-builder-block-preview="live">
        {(gap || hasSample) && <GapBadge text={hasSample ? "Sample text — hidden on live site until you replace it" : gap!} />}
        {rendered}
      </div>
    );
  }

  // Empty: show what the design looks like with example text, greyed out.
  const resolved = resolveContentBlock({ ...section, isVisible: true });
  if (!resolved) return null;
  const example = {
    ...resolved,
    title: resolved.title || meta.placeholder.title,
    subtitle: resolved.subtitle || meta.placeholder.subtitle || "",
    items: resolved.items.length ? resolved.items : (meta.placeholder.items ?? []),
    markdown: resolved.markdown || meta.placeholder.markdown || "",
  };
  const body = renderContentBlockBody(example, contact);
  return (
    <div className="relative" data-builder-block-preview="example">
      <GapBadge text={gap || "Hidden on live site: fill in this block in the panel on the right"} />
      <section
        aria-label={`${meta.label} — example only, not shown on the live site`}
        className="mt-cb mt-light-surface bg-canvas pointer-events-none select-none opacity-45 grayscale"
      >
        <Container>{body}</Container>
      </section>
      <p className="pointer-events-none absolute bottom-3 right-4 rounded-md bg-white/90 px-2 py-1 font-sans text-[11px] font-medium text-[#4A4F5C] shadow-sm">
        Example text only — never saved or published
      </p>
    </div>
  );
}

function GapBadge({ text }: { text: string }) {
  return (
    <div
      role="note"
      data-builder-live-gap=""
      className="pointer-events-none absolute right-3 top-3 z-[60] max-w-[min(90%,520px)] rounded-full bg-[#B45309] px-3 py-1 font-sans text-[11px] font-semibold text-white shadow"
    >
      {text}
    </div>
  );
}
