import React from "react";
import "@/styles/mt-inner-pages.css";
import { Container } from "@/components/ui/Container";
import { MtArrowButton, MtCard, MtEyebrow } from "@/components/ui/mt";
import { WaveText } from "@/components/animations/WaveText";
import { parseSafeMarkdown } from "@/features/blog/markdown";
import { stripAdminHintsFromMarkdown } from "@/lib/site/public-text";
import type { PageDocument } from "@/types/content";
import { contentBlockOrNull } from "@/components/sections/blocks/ContentBlockView";
import {
  CONTENT_BLOCK_TYPE,
  isEmptyRichTextSection,
  publicRichTextParts,
  type BlockContactInfo,
} from "@/features/content-blocks/content-blocks";
import { isTextHidden } from "@/features/pages/hidden-texts";

export interface PageConversionBannerProps {
  eyebrow?: string;
  title: string;
  description: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  pageSlug?: string;
  onlyExplicitCta?: boolean;
  /** Phase 41: email / hours for content-block contact cards (public settings). */
  blockContact?: BlockContactInfo;
}

/**
 * Phase 36 — synchronous closing banner (no data fetching), shared by the
 * public routes (via the async <PageConversionBanner>) and the page builder.
 */
export function PageConversionBannerView({
  eyebrow = "/ free 25-minute workflow review /",
  title,
  description,
  primaryLabel,
  primaryHref,
  secondaryLabel = "See live demo",
  secondaryHref = "/demos",
  pageSlug,
  onlyExplicitCta = false,
  blockContact,
  pageDoc,
}: PageConversionBannerProps & { pageDoc: PageDocument | null }) {
  // Text blocks and (Phase 41) content blocks, in the order the owner placed them.
  const customEditorialBlocks =
    pageDoc?.sections.filter(
      (s) => (s.type === "rich_text" || s.type === CONTENT_BLOCK_TYPE) && s.isVisible && s.config?.removed !== true
    ) ?? [];
  customEditorialBlocks.sort((a, b) => a.order - b.order);
  const ctaBlock =
    pageDoc?.sections.find((s) => s.type === "cta_banner") ?? null;

  const showBanner = ctaBlock ? ctaBlock.isVisible : !onlyExplicitCta;
  const resolvedTitle = ctaBlock?.title?.trim() || title;
  // Phase 48: texts the owner emptied in the page builder stay hidden.
  const ctaCfg = ctaBlock?.config;
  const hidden = (key: string) => isTextHidden(ctaCfg, key);
  const resolvedDescription = ctaBlock?.subtitle?.trim() || (hidden("subtitle") ? "" : description);
  const resolvedPrimaryLabel =
    typeof ctaBlock?.config?.ctaLabel === "string" &&
    ctaBlock.config.ctaLabel.trim()
      ? ctaBlock.config.ctaLabel.trim()
      : hidden("ctaLabel")
        ? ""
        : primaryLabel;
  const resolvedPrimaryHref =
    typeof ctaBlock?.config?.ctaHref === "string" &&
    ctaBlock.config.ctaHref.trim()
      ? ctaBlock.config.ctaHref.trim()
      : primaryHref;

  // Phase 37: the closing banner's small label and second button are editable too.
  const ctaText = (key: string): string =>
    typeof ctaBlock?.config?.[key] === "string" ? String(ctaBlock.config[key]).trim() : "";
  const resolvedEyebrow = ctaText("badgeLabel") || (hidden("badgeLabel") ? "" : eyebrow);
  const resolvedSecondaryLabel = ctaText("secondaryCtaLabel") || (hidden("secondaryCtaLabel") ? "" : secondaryLabel);
  const resolvedSecondaryHref = ctaText("secondaryCtaHref") || secondaryHref;

  const veCtaId =
    ctaBlock?.id || (pageSlug ? `sec_${pageSlug}_cta` : undefined);

  return (
    <>
      {customEditorialBlocks.map((sec) => {
        if (sec.type === CONTENT_BLOCK_TYPE) {
          return contentBlockOrNull(sec, blockContact, true);
        }
        // Phase 47: builder sample text never reaches visitors; an empty text block is skipped.
        if (isEmptyRichTextSection(sec)) return null;
        const text = publicRichTextParts(sec);
        const md = text.markdown;
        // Phase 44.1: admin instructions in old saved text never reach visitors.
        const parsed = parseSafeMarkdown(stripAdminHintsFromMarkdown(md));
        const blockCtaLabel =
          typeof sec.config?.ctaLabel === "string"
            ? sec.config.ctaLabel.trim()
            : "";
        const blockCtaHref =
          typeof sec.config?.ctaHref === "string"
            ? sec.config.ctaHref.trim()
            : "";

        return (
          <section
            key={sec.id}
            data-ve-section-id={sec.id}
            data-ve-section-type="rich_text"
            className="mt-light-surface border-t border-line-subtle/60 bg-canvas py-12 sm:py-16"
          >
            <Container>
              <MtCard
                motionId={
                  "components-sections-PageConversionBanner.tsx:1:" +
                  String(sec.id)
                }
                className="mx-auto max-w-4xl rounded-[26px] p-6 sm:p-10"
              >
                {text.title && (
                  <h2
                    data-ve-title=""
                    data-reveal="heading"
                    className="mt-h3 text-ink-heading"
                  >
                    <WaveText text={text.title} />
                  </h2>
                )}
                {text.subtitle && (
                  <p data-ve-subtitle="" className="mt-2 text-sm text-ink-muted">
                    {text.subtitle}
                  </p>
                )}
                {parsed.length > 0 && (
                  <div className="mt-5 space-y-3.5 text-sm leading-relaxed text-ink-body sm:text-base">
                    {parsed.map((blk, i) =>
                      blk.type === "p" ? (
                        <p key={i}>{blk.text}</p>
                      ) : blk.type === "h2" || blk.type === "h3" ? (
                        <h3
                          key={i}
                          className="pt-2 text-base font-semibold text-ink-heading"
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
                          className="border-l-2 border-line-strong pl-4 italic text-ink-muted"
                        >
                          {blk.text}
                        </blockquote>
                      ) : null
                    )}
                  </div>
                )}
                {blockCtaLabel && (
                  <div data-ve-cta-slot="" className="mt-6">
                    <MtArrowButton
                      href={blockCtaHref || primaryHref}
                      variant="primary"
                      size="sm"
                    >
                      {blockCtaLabel}
                    </MtArrowButton>
                  </div>
                )}
              </MtCard>
            </Container>
          </section>
        );
      })}

      {showBanner && (
        <section
          data-ve-section-id={veCtaId}
          data-ve-section-type="cta_banner"
          className="mt-light-surface bg-canvas py-14 sm:py-20"
        >
          <Container>
            <div
              data-card-motion-id="shared-conversion-banner"
              data-scroll-card=""
              className="mt-horizon-card mt-closing-banner mt-dark-surface rounded-[26px] px-5 py-12 text-center sm:px-14 sm:py-18"
            >
              <div className="relative z-10 mx-auto max-w-3xl">
                {resolvedEyebrow && <MtEyebrow className="mb-5">{resolvedEyebrow}</MtEyebrow>}

                <h2
                  data-ve-title=""
                  data-reveal="heading"
                  className="mt-h2 mx-auto text-ink-heading"
                >
                  <WaveText text={resolvedTitle} />
                </h2>

                {resolvedDescription && (
                <p
                  data-ve-subtitle=""
                  className="mt-lead mx-auto mt-4 max-w-2xl text-ink-body"
                >
                  {resolvedDescription}
                </p>
                )}

                {(resolvedPrimaryLabel || resolvedSecondaryLabel) && (
                <div
                  data-ve-cta-slot=""
                  className="mt-7 flex flex-col items-center justify-center gap-3 sm:mt-9 sm:flex-row sm:flex-wrap sm:gap-4"
                >
                  {resolvedPrimaryLabel && (
                  <MtArrowButton
                    href={resolvedPrimaryHref}
                    variant="secondary"
                  >
                    {resolvedPrimaryLabel}
                  </MtArrowButton>
                  )}
                  {resolvedSecondaryLabel && (
                  <MtArrowButton href={resolvedSecondaryHref} variant="outline">
                    {resolvedSecondaryLabel}
                  </MtArrowButton>
                  )}
                </div>
                )}
              </div>

              <div aria-hidden="true" className="mt-horizon-beam" />
            </div>
          </Container>
        </section>
      )}
    </>
  );
}
