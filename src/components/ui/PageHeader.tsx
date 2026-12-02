import React from "react";
import "@/styles/neuros-inner-pages.css";
import { Container } from "@/components/ui/Container";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/layout/Breadcrumbs";
import { SoaleArrowButton, SoaleEyebrow } from "@/components/ui/soale";
import { getCachedPageBySlug } from "@/lib/cache/public-cache";

export type InnerHeaderVariant = "default" | "editorial" | "image";

interface PageHeaderProps {
  breadcrumbs: BreadcrumbItem[];
  badge?: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
  pageSlug?: string;
  variant?: InnerHeaderVariant;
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

export async function PageHeader({
  breadcrumbs,
  badge,
  title,
  description,
  actions,
  pageSlug,
  variant = "default",
}: PageHeaderProps) {
  const pageDoc = pageSlug ? await getCachedPageBySlug(pageSlug) : null;
  const headerBlock = pageDoc?.sections.find((s) => s.type === "hero") ?? null;

  if (headerBlock && !headerBlock.isVisible) {
    return null;
  }

  const defaultBannerVariant = variant === "editorial" ? "editorial" : "image";
  const defaultWatermark = (
    breadcrumbs[breadcrumbs.length - 1]?.label ||
    pageSlug ||
    ""
  ).slice(0, 26);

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

  const effectiveVariant = resolveBannerVariant(
    headerBlock?.config?.bannerVariant,
    variant
  );

  const rawWatermark =
    typeof headerBlock?.config?.watermarkLabel === "string" &&
    headerBlock.config.watermarkLabel.trim()
      ? headerBlock.config.watermarkLabel.trim()
      : defaultWatermark;
  const watermarkText = rawWatermark.slice(0, 26);

  const veSectionId =
    headerBlock?.id || (pageSlug ? `sec_${pageSlug}_hero` : undefined);

  return (
    <section
      data-ve-section-id={veSectionId}
      data-ve-section-type="hero"
      className="neuros-inner-header-shell neuros-light-surface px-3 pb-4 pt-24 sm:px-6 sm:pb-6 sm:pt-28"
    >
      <div
        data-default-banner-variant={defaultBannerVariant}
        className={`neuros-inner-header neuros-inner-header-${effectiveVariant} ${
          effectiveVariant === "image"
            ? "neuros-dark-surface"
            : "neuros-light-surface"
        }`}
      >
        {watermarkText ? (
          <span
            aria-hidden="true"
            data-ve-watermark=""
            data-default-watermark={defaultWatermark}
            className="neuros-inner-watermark"
          >
            {watermarkText}
          </span>
        ) : null}

        <Container className="neuros-inner-header-container relative z-10">
          <div className="neuros-inner-header-content max-w-3xl">
            {resolvedBadge && (
              <div className="mb-4">
                <SoaleEyebrow>
                  <span data-ve-badge="" data-default-badge={badge || ""}>
                    {resolvedBadge}
                  </span>
                </SoaleEyebrow>
              </div>
            )}
            <h1
              data-ve-title=""
              data-reveal="heading"
              className="soale-h1 neuros-inner-title text-ink-heading"
            >
              {resolvedTitle}
            </h1>
            <p
              data-ve-subtitle=""
              className="soale-lead neuros-inner-subtitle mt-4"
            >
              {resolvedDescription}
            </p>
            {(customCtaLabel || actions) && (
              <div
                data-ve-cta-slot=""
                className="mt-7 flex flex-wrap items-center gap-3.5"
              >
                {customCtaLabel ? (
                  <SoaleArrowButton
                    href={customCtaHref || "/contact?intent=call"}
                    variant={effectiveVariant === "image" ? "surface" : "primary"}
                  >
                    {customCtaLabel}
                  </SoaleArrowButton>
                ) : (
                  actions
                )}
              </div>
            )}
          </div>
        </Container>

        <div className="neuros-breadcrumb-row">
          <div className="neuros-breadcrumb-dock neuros-light-surface">
            <Breadcrumbs items={breadcrumbs} />
          </div>
        </div>
      </div>
    </section>
  );
}
