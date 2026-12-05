import React from "react";
import Link from "next/link";
import type { BrandAssetConfig } from "@/types/brand";

export interface BrandMarkProps {
  brand?: BrandAssetConfig | null;
  brandAssets?: BrandAssetConfig | null;
  companyName?: string;
  href?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
  asLink?: boolean;
  tone?: "auto" | "light" | "inverse";
  variant?: "default" | "symbol";
}

const fullSizeClasses = {
  sm: "h-8 w-auto",
  md: "h-9 w-auto",
  lg: "h-11 w-auto",
};

const symbolSizeClasses = {
  sm: "h-6 w-auto",
  md: "h-7 w-auto",
  lg: "h-8 w-auto",
};

const fallbackNameClasses = {
  sm: "text-[16px]",
  md: "text-[18px]",
  lg: "text-[21px]",
};

/**
 * Exact Montolab "m" glyph with the signature top-left corner pixel cut.
 */
export function MontolabPixelCutMSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 52"
      className={className}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M 0.5 14.2 H 11.5 V 5.82 A 18.5 18.5 0 0 1 32.3 9.34 A 18.5 18.5 0 0 1 63.8 22.5 V 49.5 H 53.3 V 22.5 C 53.3 16.8 49.9 14.2 45.3 14.2 C 40.7 14.2 37.3 16.8 37.3 22.5 V 49.5 H 27.3 V 22.5 C 27.3 16.8 23.9 14.2 19.1 14.2 C 13.7 14.2 11.5 15.8 11.5 20.8 V 49.5 H 0.5 Z" />
    </svg>
  );
}

/**
 * Exact Montolab full lockup ("montolab" + square accent + "FUTURE TECH & AUTOMATION").
 */
export function MontolabLockupSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="36 38 400 104"
      className={className}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M 40.0 68.2 H 51.0 V 59.82 A 18.5 18.5 0 0 1 71.8 63.34 A 18.5 18.5 0 0 1 103.3 76.5 V 103.5 H 92.8 V 76.5 C 92.8 70.8 89.4 68.2 84.8 68.2 C 80.2 68.2 76.8 70.8 76.8 76.5 V 103.5 H 66.8 V 76.5 C 66.8 70.8 63.4 68.2 58.6 68.2 C 53.2 68.2 51.0 69.8 51.0 74.8 V 103.5 H 40.0 Z" />
      <path
        fillRule="evenodd"
        d="M 133.2 57.8 A 23.2 23.2 0 1 1 133.19 57.8 Z M 133.2 68.4 A 12.6 12.6 0 1 0 133.21 68.4 Z"
      />
      <path d="M 164.0 78.1 A 20.3 20.3 0 0 1 204.6 78.1 V 103.5 H 194.1 V 78.1 A 9.8 9.8 0 0 0 174.5 78.1 V 103.5 H 164.0 Z" />
      <path d="M 213.0 46.0 H 223.3 V 59.0 H 234.8 V 68.4 H 223.3 V 89.2 C 223.3 93.4 226.0 94.8 234.8 94.8 V 103.6 C 220.2 103.6 213.0 98.4 213.0 89.2 Z" />
      <path
        fillRule="evenodd"
        d="M 262.2 57.8 A 23.2 23.2 0 1 1 262.19 57.8 Z M 262.2 68.4 A 12.6 12.6 0 1 0 262.21 68.4 Z"
      />
      <rect x="293.0" y="42.2" width="10.3" height="61.3" />
      <path
        fillRule="evenodd"
        d="M 334.0 57.8 A 23.2 23.2 0 1 0 346.8 100.3 V 103.5 H 357.2 V 81.0 A 23.2 23.2 0 0 0 334.0 57.8 Z M 334.0 68.4 A 12.6 12.6 0 1 0 334.01 68.4 Z"
      />
      <path
        fillRule="evenodd"
        d="M 365.5 42.5 H 376.0 V 61.6 A 23.2 23.2 0 1 1 365.5 81.0 Z M 388.7 68.4 A 12.6 12.6 0 1 0 388.71 68.4 Z"
      />
      <rect x="416.0" y="42.0" width="15.8" height="15.8" />
      <text
        x="235.8"
        y="136.0"
        textAnchor="middle"
        fontFamily="Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
        fontSize="16.5"
        fontWeight="500"
        letterSpacing="1.15"
      >
        FUTURE TECH &amp; AUTOMATION
      </text>
    </svg>
  );
}

export function BrandMark({
  brand: brandProp,
  brandAssets: brandAssetsProp,
  companyName,
  href = "/",
  size = "md",
  className = "",
  asLink = true,
  tone = "auto",
  variant = "default",
}: BrandMarkProps) {
  const brandAssets = brandAssetsProp ?? brandProp;
  const brandName = (brandAssets?.brandName || companyName || "Montolab").trim() || "Montolab";
  const linked = asLink && Boolean(href);
  // Inside the home link the images are decorative: the link is named by the
  // screen-reader text below (WCAG 2.5.3 — the lockup SVG contains visible
  // tagline text, so a fixed aria-label would not include what users see).
  const altText = linked ? "" : brandAssets?.altText?.trim() || `${brandName} Logo`;

  const resolvedLightLogo = brandAssets?.lightLogoUrl || null;
  const resolvedDarkLogo =
    brandAssets?.darkLogoUrl ||
    (resolvedLightLogo === "/logo.svg" ? "/logo-dark.svg" : null);

  const symbolUrl = brandAssets?.symbolUrl || null;
  const showFallback = brandAssets?.showTextFallback ?? true;
  const isDefaultMontolab = brandName.trim().toLowerCase() === "montolab";

  const toneColorClass =
    tone === "inverse"
      ? "text-white"
      : tone === "light"
        ? "text-[#0A0B0D]"
        : "text-ink-heading dark:text-white";

  let logoImageNode: React.ReactNode = null;
  if (tone === "inverse") {
    const src = resolvedDarkLogo || resolvedLightLogo;
    if (src) {
      logoImageNode = (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={altText}
          className={`${fullSizeClasses[size]} object-contain`}
        />
      );
    }
  } else if (tone === "light") {
    const src = resolvedLightLogo || resolvedDarkLogo;
    if (src) {
      logoImageNode = (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={altText}
          className={`${fullSizeClasses[size]} object-contain`}
        />
      );
    }
  } else if (resolvedLightLogo && resolvedDarkLogo && resolvedLightLogo !== resolvedDarkLogo) {
    logoImageNode = (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resolvedLightLogo}
          alt={altText}
          className={`${fullSizeClasses[size]} object-contain dark:hidden`}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resolvedDarkLogo}
          alt={altText}
          className={`hidden ${fullSizeClasses[size]} object-contain dark:block`}
        />
      </>
    );
  } else {
    const singleLogo = resolvedLightLogo || resolvedDarkLogo;
    if (singleLogo) {
      logoImageNode = (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={singleLogo}
          alt={altText}
          className={`${fullSizeClasses[size]} object-contain`}
        />
      );
    }
  }

  const content =
    variant === "symbol" ? (
      <span
        className={`inline-flex items-center justify-center ${toneColorClass} ${className}`}
      >
        {symbolUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={symbolUrl}
            alt={altText}
            className={`${symbolSizeClasses[size]} object-contain`}
          />
        ) : (
          <MontolabPixelCutMSvg className={symbolSizeClasses[size]} />
        )}
      </span>
    ) : (
      <span
        className={`inline-flex items-center gap-2.5 ${toneColorClass} ${className}`}
      >
        {logoImageNode ? (
          logoImageNode
        ) : isDefaultMontolab ? (
          <MontolabLockupSvg className={fullSizeClasses[size]} />
        ) : (
          <>
            <MontolabPixelCutMSvg className={symbolSizeClasses[size]} />
            {showFallback && (
              <span
                className={`font-display font-semibold tracking-[-0.025em] ${toneColorClass} ${fallbackNameClasses[size]}`}
              >
                {brandName}
              </span>
            )}
          </>
        )}
      </span>
    );

  if (!linked || !href) return content;

  const showsVisibleName =
    variant !== "symbol" && !logoImageNode && !isDefaultMontolab && showFallback;

  return (
    <Link
      href={href}
      className="inline-flex shrink-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {content}
      <span className="sr-only">{showsVisibleName ? " home" : `${brandName} home`}</span>
    </Link>
  );
}
