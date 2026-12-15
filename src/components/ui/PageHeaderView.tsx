import React from "react";
import "@/styles/mt-inner-pages.css";
import { Container } from "@/components/ui/Container";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/layout/Breadcrumbs";
import { MtArrowButton, MtEyebrow } from "@/components/ui/mt";
import { WaveText } from "@/components/animations/WaveText";
import type { PageSectionBlock } from "@/types/content";

export type InnerHeaderVariant = "default" | "editorial" | "image";

export interface PageHeaderProps {
  breadcrumbs: BreadcrumbItem[];
  badge?: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
  pageSlug?: string;
  variant?: InnerHeaderVariant;
  /** Owner-created pages pass their hero block directly (also used for draft previews). */
  block?: PageSectionBlock | null;
}

function resolveBannerVariant(
  rawConfigVariant: unknown,
  propVariant: InnerHeaderVariant
): "editorial" | "image" {
  if (rawConfigVariant === "editorial" || rawConfigVariant === "image") {
    return rawConfigVariant;
  }
  if (propVariant === "editorial") return "editorial";
  return "image";
}

/**
 * Phase 39 (A4): the decorative side word is shortened at a word boundary with
 * "…" (never cut mid-word); CSS adds an ellipsis too if it is still too tall.
 */
export function truncateWatermark(text: string, max = 26): string {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const base = lastSpace >= Math.floor(max / 2) ? cut.slice(0, lastSpace) : cut;
  return `${base.replace(/[\s,.;:–—-]+$/, "")}…`;
}

/**
 * Phase 36 — synchronous inner-page header (no data fetching), shared by the
 * public routes (via the async <PageHeader>) and the page builder canvas.
 */
export function PageHeaderView({
  breadcrumbs,
  badge,
  title,
  description,
  actions,
  pageSlug,
  variant = "default",
  headerBlock,
}: Omit<PageHeaderProps, "block"> & { headerBlock: PageSectionBlock | null }) {
  if (headerBlock && !headerBlock.isVisible) {
    return null;
  }

  const defaultBannerVariant = variant === "editorial" ? "editorial" : "image";
  const defaultWatermark =
    breadcrumbs[breadcrumbs.length - 1]?.label ||
    pageSlug ||
    "";

  const resolvedTitle = headerBlock?.title?.trim() || title;
  const resolvedDescription = headerBlock?.subtitle?.trim() || description;
  const resolvedBadge =
    typeof headerBlock?.config?.badgeLabel === "string" &&
    headerBlock.config.badgeLabel.trim()
      ? headerBlock.config.badgeLabel.trim()
      : badge;
  const customCtaLabel =
    typeof headerBlock?.config?.ctaLabel === "string"
      ? headerBlock.config.ctaLabel.trim()
      : "";
  const customCtaHref =
    typeof headerBlock?.config?.ctaHref === "string"
      ? headerBlock.config.ctaHref.trim()
      : "";
  const secondaryCtaLabel =
    typeof headerBlock?.config?.secondaryCtaLabel === "string"
      ? headerBlock.config.secondaryCtaLabel.trim()
      : "";
  const secondaryCtaHref =
    typeof headerBlock?.config?.secondaryCtaHref === "string"
      ? headerBlock.config.secondaryCtaHref.trim()
      : "";
  // Phase 22: owner can hide every header button of an inner page.
  const hideHeaderButtons = headerBlock?.config?.hideHeaderButtons === true;
  const bannerImageUrl =
    typeof headerBlock?.config?.bannerImageUrl === "string" &&
    headerBlock.config.bannerImageUrl.trim()
      ? headerBlock.config.bannerImageUrl.trim()
      : "";

  const effectiveVariant = resolveBannerVariant(
    headerBlock?.config?.bannerVariant,
    variant
  );

  const rawWatermark =
    typeof headerBlock?.config?.watermarkLabel === "string" &&
    headerBlock.config.watermarkLabel.trim()
      ? headerBlock.config.watermarkLabel.trim()
      : defaultWatermark;
  const watermarkText = truncateWatermark(rawWatermark);

  const veSectionId =
    headerBlock?.id || (pageSlug ? `sec_${pageSlug}_hero` : undefined);

  const customBannerStyle =
    effectiveVariant === "image" && bannerImageUrl
      ? ({
          backgroundImage: `radial-gradient(52% 88% at 88% 24%, rgba(232, 76, 84, 0.4) 0%, rgba(156, 54, 181, 0.22) 44%, rgba(59, 91, 219, 0.16) 68%, transparent 84%), linear-gradient(105deg, rgba(18, 18, 23, 0.94) 0%, rgba(22, 20, 29, 0.84) 54%, rgba(28, 22, 33, 0.74) 100%), url("${bannerImageUrl.replace(/"/g, "")}")`,
        } as React.CSSProperties)
      : undefined;

  return (
    <section
      data-ve-section-id={veSectionId}
      data-ve-section-type="hero"
      className="mt-inner-header-shell mt-light-surface px-3 pb-4 pt-28 sm:px-6 sm:pb-6 sm:pt-32 lg:pt-36"
    >
      <div
        data-default-banner-variant={defaultBannerVariant}
        style={customBannerStyle}
        className={`mt-inner-header mt-inner-header-${effectiveVariant} ${
          effectiveVariant === "image"
            ? "mt-dark-surface"
            : "mt-light-surface"
        }`}
      >
        {watermarkText ? (
          <span
            aria-hidden="true"
            data-ve-watermark=""
            data-default-watermark={defaultWatermark}
            className="mt-inner-watermark"
          >
            {watermarkText}
          </span>
        ) : null}

        <Container className="mt-inner-header-container relative z-10">
          <div className="mt-inner-header-content max-w-3xl">
            {resolvedBadge && (
              <div className="mb-4">
                <MtEyebrow>
                  <span data-ve-badge="" data-default-badge={badge || ""}>
                    {resolvedBadge}
                  </span>
                </MtEyebrow>
              </div>
            )}
            <h1
              data-ve-title=""
              data-reveal="heading"
              className="mt-h1 mt-inner-title text-ink-heading"
            >
              <WaveText text={resolvedTitle} />
            </h1>
            <p
              data-ve-subtitle=""
              className="mt-lead mt-inner-subtitle mt-4 max-w-2xl"
            >
              {resolvedDescription}
            </p>
            {!hideHeaderButtons && (customCtaLabel || secondaryCtaLabel || actions) && (
              <div
                data-ve-cta-slot=""
                className="mt-7 flex flex-wrap items-center gap-3.5"
              >
                {customCtaLabel || secondaryCtaLabel ? (
                  <>
                    {customCtaLabel && (
                      <MtArrowButton
                        href={customCtaHref || "/contact?intent=call"}
                        variant={
                          effectiveVariant === "image" ? "surface" : "primary"
                        }
                      >
                        {customCtaLabel}
                      </MtArrowButton>
                    )}
                    {secondaryCtaLabel && (
                      <MtArrowButton
                        href={secondaryCtaHref || "/demos"}
                        variant="outline"
                      >
                        {secondaryCtaLabel}
                      </MtArrowButton>
                    )}
                  </>
                ) : (
                  actions
                )}
              </div>
            )}
          </div>
        </Container>

        <div className="mt-breadcrumb-row">
          <div className="mt-breadcrumb-dock mt-light-surface">
            <Breadcrumbs items={breadcrumbs} />
          </div>
        </div>
      </div>
    </section>
  );
}
