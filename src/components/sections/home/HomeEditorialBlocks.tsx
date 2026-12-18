import React from "react";
import { Container } from "@/components/ui/Container";
import { MtCard } from "@/components/ui/mt";
import { parseSafeMarkdown } from "@/features/blog/markdown";
import { stripAdminHintsFromMarkdown } from "@/lib/site/public-text";
import type { PageSectionBlock } from "@/types/content";
import { publicRichTextParts } from "@/features/content-blocks/content-blocks";

/*
 * Server-rendered text block (rich_text) for pages built in Admin → Pages.
 * Phase 45: the Classic home editorial blocks (pillars, client profiles,
 * governance, process/pricing note, FAQ closing banner) were removed.
 * NOTE: the `motionId` value below is a persisted card motion key (admin Card
 * Motion settings) and must stay byte-identical, even though it still
 * references the original route file name.
 */

type SectionProps = { section: PageSectionBlock };

/** rich_text — admin-authored safe markdown block. */
export function HomeRichTextSection({ section }: SectionProps) {
  // Phase 47: builder sample text never reaches visitors.
  const text = publicRichTextParts(section);
  const markdown = text.markdown;
  const blocks = parseSafeMarkdown(stripAdminHintsFromMarkdown(markdown));
  return (
    <section className="py-14 sm:py-18">
      <Container>
        <MtCard motionId="app-(website)-page.tsx:6" className="mx-auto max-w-4xl p-7 sm:p-10">
          {text.title && (
            <h2
              data-ve-title=""
              className="mt-h2 text-ink-heading"
            >
              {text.title}
            </h2>
          )}
          {text.subtitle && (
            <p data-ve-subtitle="" className="mt-lead mt-3">
              {text.subtitle}
            </p>
          )}
          <div className="mt-6 space-y-4 text-sm leading-relaxed text-ink-body">
            {blocks.map((blk, i) =>
              blk.type === "p" ? (
                <p key={i}>{blk.text}</p>
              ) : blk.type === "h2" || blk.type === "h3" ? (
                <h3
                  key={i}
                  className="mt-h3 pt-2 text-ink-heading"
                >
                  {blk.text}
                </h3>
              ) : blk.type === "ul" ? (
                <ul
                  key={i}
                  className="list-disc space-y-1.5 pl-5 text-ink-body"
                >
                  {blk.items.map((item, j) => (
                    <li key={j}>{item}</li>
                  ))}
                </ul>
              ) : blk.type === "blockquote" ? (
                <blockquote
                  key={i}
                  className="border-l-2 border-primary/50 pl-4 italic text-ink-muted"
                >
                  {blk.text}
                </blockquote>
              ) : null
            )}
          </div>
        </MtCard>
      </Container>
    </section>
  );
}
