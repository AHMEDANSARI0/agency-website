import React from "react";
import Link from "next/link";
import type { BlogPost, SiteSettings } from "@/types/content";
import type {
  CapabilityColumnItem,
  PartnerMarkItem,
} from "@/features/home/neuros-home-defaults";
import { AnimatedStrokeCounter } from "@/components/animations/AnimatedStrokeCounter";
import { NeurosWaveText } from "@/components/animations/NeurosWaveText";
import "@/styles/neuros-home-sections.css";

function parseNumericCounter(raw: string): { num: number; suffix: string } {
  const match = raw.trim().match(/^(\d+)(.*)$/);
  if (!match) return { num: 1, suffix: raw };
  return { num: Number.parseInt(match[1], 10) || 0, suffix: match[2] || "" };
}

export function NeurosGradientOutlinePill({
  href,
  label,
  tone = "light",
}: {
  href: string;
  label: string;
  tone?: "light" | "dark";
}) {
  return (
    <Link
      href={href}
      className={`neuros-grad-pill ${
        tone === "dark" ? "neuros-grad-pill-dark" : ""
      }`.trim()}
    >
      <span className="neuros-grad-pill-chevron" aria-hidden="true">
        ›
      </span>
      <span>{label}</span>
    </Link>
  );
}

export function NeurosPartnerRow({
  partners,
  className = "",
}: {
  partners: PartnerMarkItem[];
  className?: string;
}) {
  if (!partners.length) return null;

  return (
    <div
      aria-label="Compatible platforms and partner marks"
      className={`neuros-partner-row ${className}`.trim()}
    >
      {partners.map((partner, index) => {
        const styleKind =
          partner.iconStyle ||
          (partner.badge === "ND2"
            ? "nd2"
            : partner.badge === "AG"
              ? "agrimax"
              : index === 2
                ? "metriks"
                : index === 5
                  ? "crest"
                  : index === 3
                    ? "quo"
                    : "wordmark");

        return (
          <div key={partner.id} className="neuros-partner-item">
            {partner.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={partner.logoUrl}
                alt={partner.name}
                className="h-9 w-auto object-contain opacity-65 grayscale transition-opacity hover:opacity-95"
              />
            ) : styleKind === "metriks" ? (
              <div className="neuros-partner-badged">
                <svg
                  viewBox="0 0 32 32"
                  className="h-8 w-8 shrink-0"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <circle cx="10" cy="9" r="3.6" />
                  <circle cx="22" cy="9" r="3.6" />
                  <circle cx="16" cy="18" r="3.6" />
                  <circle cx="9" cy="24" r="2.6" opacity="0.65" />
                  <circle cx="23" cy="24" r="2.6" opacity="0.65" />
                </svg>
                <div className="neuros-partner-badged-text">
                  <span className="neuros-partner-name text-[0.98rem] tracking-tight">
                    {partner.name}
                  </span>
                  {partner.subtext && (
                    <span className="neuros-partner-sub">{partner.subtext}</span>
                  )}
                </div>
              </div>
            ) : styleKind === "crest" ? (
              <div
                className="neuros-partner-crest"
                title={`${partner.name} ${partner.subtext || ""}`.trim()}
              >
                <span className="sr-only">
                  {partner.name} {partner.subtext}
                </span>
                <svg
                  viewBox="0 0 64 56"
                  className="h-12 w-14"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle
                    cx="32"
                    cy="28"
                    r="21"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeDasharray="2.5 2"
                  />
                  <circle
                    cx="32"
                    cy="28"
                    r="17"
                    stroke="currentColor"
                    strokeWidth="1.2"
                  />
                  <line
                    x1="32"
                    y1="15"
                    x2="32"
                    y2="41"
                    stroke="currentColor"
                    strokeWidth="1.2"
                  />
                  <text
                    x="22"
                    y="32"
                    fill="currentColor"
                    fontSize="11"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    V
                  </text>
                  <text
                    x="42"
                    y="32"
                    fill="currentColor"
                    fontSize="11"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    S
                  </text>
                </svg>
              </div>
            ) : styleKind === "agrimax" ? (
              <div className="neuros-partner-badged">
                <span className="neuros-partner-ag-frame" aria-hidden="true">
                  {partner.badge || "AG"}
                </span>
                <span className="neuros-partner-name tracking-[0.14em]">
                  {partner.name}
                </span>
              </div>
            ) : partner.badge ? (
              <div className="neuros-partner-badged">
                <span className="neuros-partner-badge-box">{partner.badge}</span>
                <div className="neuros-partner-badged-text">
                  <span className="neuros-partner-name">{partner.name}</span>
                  {partner.subtext && (
                    <span className="neuros-partner-sub">{partner.subtext}</span>
                  )}
                </div>
              </div>
            ) : (
              <div className="neuros-partner-wordmark">
                <span
                  className={
                    styleKind === "quo"
                      ? "neuros-partner-quo-lg"
                      : "neuros-partner-name-lg"
                  }
                >
                  {partner.name}
                </span>
                {partner.subtext && (
                  <span className="neuros-partner-sub-track">
                    {partner.subtext}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function CapabilityBrandMark({
  brandKey,
  fallbackTag,
}: {
  brandKey?: CapabilityColumnItem["brandKey"];
  fallbackTag: string;
}) {
  if (brandKey === "atlassian") {
    return (
      <span className="neuros-cap-brand-icon" aria-hidden="true">
        <svg viewBox="0 0 40 38" className="h-9 w-9" fill="none">
          <path
            d="M12.2 18.7C11.4 17.7 10 17.8 9.4 18.9L1.8 34.1C1.3 35.1 2 36.2 3.1 36.2H13.8C14.4 36.2 14.9 35.9 15.2 35.3C17.6 30.2 16.2 23.4 12.2 18.7Z"
            fill="#2684FF"
          />
          <path
            d="M19.3 2.7C14.9 9.7 14.4 18.5 17.9 26.2L22.3 35.3C22.6 35.9 23.1 36.2 23.7 36.2H35.1C36.2 36.2 36.9 35.1 36.4 34.1L21.9 2.7C21.4 1.6 19.9 1.6 19.3 2.7Z"
            fill="#0052CC"
          />
        </svg>
      </span>
    );
  }

  if (brandKey === "windows") {
    return (
      <span className="neuros-cap-brand-icon" aria-hidden="true">
        <svg viewBox="0 0 38 38" className="h-9 w-9" fill="none">
          <rect x="2" y="2" width="15.5" height="15.5" rx="1.2" fill="#00A4EF" />
          <rect x="20.5" y="2" width="15.5" height="15.5" rx="1.2" fill="#00A4EF" />
          <rect x="2" y="20.5" width="15.5" height="15.5" rx="1.2" fill="#00A4EF" />
          <rect
            x="20.5"
            y="20.5"
            width="15.5"
            height="15.5"
            rx="1.2"
            fill="#00A4EF"
          />
        </svg>
      </span>
    );
  }

  if (brandKey === "microsoft") {
    return (
      <span className="neuros-cap-brand-word neuros-cap-microsoft" aria-hidden="true">
        Microsoft
      </span>
    );
  }

  if (brandKey === "intel") {
    return (
      <span className="neuros-cap-brand-word neuros-cap-intel" aria-hidden="true">
        intel<span className="text-[#00A3F5]">.</span>
      </span>
    );
  }

  return <span className="neuros-capability-tag">{fallbackTag}</span>;
}

export function NeurosPartnerAndShowcase({
  partners,
  showPartnerRow = true,
  marqueeText,
  marqueeImageUrl,
  showBentoGrid = true,
  bentoLeftImageUrl,
  bentoCenterImageUrl,
  centerBrandLabel,
  videoCtaLabel,
  videoCtaHref,
  stat1Value,
  stat1Label,
  stat2Value,
  stat2Label,
  watermarkLabel,
  settings,
}: {
  partners: PartnerMarkItem[];
  showPartnerRow?: boolean;
  marqueeText: string;
  marqueeImageUrl?: string;
  showBentoGrid?: boolean;
  bentoLeftImageUrl?: string;
  bentoCenterImageUrl?: string;
  centerBrandLabel?: string;
  videoCtaLabel: string;
  videoCtaHref: string;
  stat1Value: string;
  stat1Label: string;
  stat2Value: string;
  stat2Label: string;
  watermarkLabel?: string;
  settings: SiteSettings;
}) {
  const ribbonImg =
    marqueeImageUrl?.trim() || "/images/neuros-crimson-ribbon.jpg";
  const coreImg =
    bentoCenterImageUrl?.trim() || "/images/neuros-neural-core.jpg";
  const leftImg =
    bentoLeftImageUrl?.trim() || "/images/neuros-bento-architect.jpg";
  const parsed1 = parseNumericCounter(stat1Value);
  const parsed2 = parseNumericCounter(stat2Value);
  const brandTitle =
    centerBrandLabel?.trim() || settings.companyName.toUpperCase();
  const watermark = watermarkLabel?.trim() || settings.companyName;

  return (
    <div className="neuros-showcase-wrap">
      {/* Row 1: 6 Monochrome Partner Marks (when rendered standalone) */}
      {showPartnerRow && partners.length > 0 && (
        <NeurosPartnerRow partners={partners} />
      )}

      {/* Row 2: Full-Viewport-Bleed 3D Crimson-Cobalt Marquee Ribbon */}
      <div
        className="neuros-ribbon-marquee"
        style={{ backgroundImage: `url('${ribbonImg}')` }}
      >
        <div className="neuros-ribbon-scrim" aria-hidden="true" />
        <div className="neuros-ribbon-track" aria-label={marqueeText}>
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              aria-hidden={idx > 0 ? "true" : undefined}
              className="neuros-ribbon-phrase"
            >
              / {marqueeText}
            </span>
          ))}
        </div>
      </div>

      {/* Row 3: 3-Column Asymmetric Bento Grid */}
      {showBentoGrid && (
        <div className="neuros-bento-grid">
          <div className="neuros-bento-left-stack">
            <div
              data-reveal="card"
              className="neuros-bento-architect-card"
              style={{
                backgroundImage: `url('${leftImg}')`,
                backgroundSize: "cover",
                backgroundPosition: "center top",
              }}
            />

            <div data-reveal="card" className="neuros-bento-stats-card">
              <div className="neuros-bento-stats-two-col">
                <div className="neuros-coral-stroke-num">
                  <AnimatedStrokeCounter
                    value={parsed1.num}
                    suffix={parsed1.suffix}
                    label={stat1Label}
                  />
                </div>
                <div className="neuros-coral-stroke-num">
                  <AnimatedStrokeCounter
                    value={parsed2.num}
                    suffix={parsed2.suffix}
                    label={stat2Label}
                  />
                </div>
              </div>
            </div>
          </div>

          <div
            data-reveal="card"
            data-neuros-parallax="14"
            className="neuros-bento-center-card group"
          >
            <div
              className="neuros-bento-center-bg"
              style={{ backgroundImage: `url('${coreImg}')` }}
              aria-hidden="true"
            />
            <div className="neuros-bento-center-scrim" aria-hidden="true" />
            <div className="neuros-bento-center-brand">
              <svg
                viewBox="0 0 64 52"
                className="h-8 w-10 text-white"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M 0.5 14.2 H 11.5 V 5.82 A 18.5 18.5 0 0 1 32.3 9.34 A 18.5 18.5 0 0 1 63.8 22.5 V 49.5 H 53.3 V 22.5 C 53.3 16.8 49.9 14.2 45.3 14.2 C 40.7 14.2 37.3 16.8 37.3 22.5 V 49.5 H 27.3 V 22.5 C 27.3 16.8 23.9 14.2 19.1 14.2 C 13.7 14.2 11.5 15.8 11.5 20.8 V 49.5 H 0.5 Z" />
              </svg>
              <span>{brandTitle}</span>
              <sup className="neuros-bento-ai-sup">AI</sup>
            </div>

            <Link href={videoCtaHref} className="neuros-bento-cutout-cta">
              <svg
                viewBox="0 0 14 14"
                className="h-3 w-3 text-current"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M3.5 2.4L11.5 7L3.5 11.6V2.4Z" />
              </svg>
              <span>{videoCtaLabel}</span>
            </Link>
          </div>

          <div
            data-reveal="card"
            className="neuros-bento-right-dark"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 240 520"
              fill="none"
              className="neuros-bento-right-waves"
            >
              {[0, 9, 18, 27, 36, 45, 54, 63, 72, 81, 90].map((o) => (
                <path
                  key={o}
                  d={`M ${-48 + o * 0.3} ${18 + o * 1.15} C ${128 - o * 0.65} ${128 + o * 0.72}, ${148 - o * 0.55} ${312 + o * 0.45}, ${-32 + o * 0.2} ${470 + o * 0.85}`}
                  stroke="rgba(232, 82, 88, 0.42)"
                  strokeWidth="1.05"
                />
              ))}
            </svg>
            <span className="neuros-bento-vertical-word">{watermark}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function NeurosAboutSplitSection({
  badgeLabel,
  title,
  paragraph1,
  paragraph2,
  ctaLabel,
  ctaHref,
  integrationsHeading,
  companyName = "Montolab",
  capabilities,
}: {
  badgeLabel: string;
  title: string;
  paragraph1: string;
  paragraph2?: string;
  ctaLabel: string;
  ctaHref: string;
  integrationsHeading?: string;
  companyName?: string;
  capabilities: CapabilityColumnItem[];
}) {
  const resolvedIntegrationsHeading =
    integrationsHeading?.trim() ||
    `2,000 companies use ${companyName}\nto power their integrations`;

  return (
    <div className="neuros-about-section">
      <div className="neuros-about-top-grid">
        <div className="neuros-about-symbol-col" aria-hidden="true">
          {/* Organic 3-lobe metaball neural silhouette + floating upper-right node (matching s_001.jpg & s_031.jpg) */}
          <svg
            viewBox="0 0 380 280"
            className="neuros-about-giant-nodes"
            fill="currentColor"
          >
            {/* Connected 3-lobe smooth metaball body */}
            <path d="M74 150C40.9 150 14 176.9 14 210C14 243.1 40.9 270 74 270C103.6 270 128.2 248.6 133.1 220.4C137.4 195.8 148.6 174.2 167.2 157.8C183.4 143.5 202.8 143.8 218.8 158.1C236.2 173.6 246.5 194.9 250.9 220.4C255.8 248.6 280.4 270 310 270C343.1 270 370 243.1 370 210C370 176.9 343.1 150 310 150C283.8 150 261.5 166.8 253.3 190.2C244.5 166.4 233.2 142.2 242.8 112.4C249.5 91.6 246.4 66.2 230.2 47.6C208.4 22.6 170.5 20.1 145.5 41.9C126.9 58.1 121.6 83.8 128.8 106.2C138.4 136 127.8 163.2 117.4 188.6C109.2 166.1 93 150 74 150Z" />
            {/* Detached upper-right floating node */}
            <circle cx="318" cy="78" r="52" />
          </svg>
        </div>

        <div className="neuros-about-copy-col">
          <p className="neuros-slash-eyebrow">{badgeLabel}</p>
          <h2 data-reveal="heading" className="neuros-editorial-h2">
            <NeurosWaveText text={title} />
          </h2>

          <div data-reveal="" className="neuros-about-paragraphs">
            <p>{paragraph1}</p>
            {paragraph2?.trim() && <p>{paragraph2}</p>}
          </div>

          <div data-reveal="" className="mt-8">
            <NeurosGradientOutlinePill href={ctaHref} label={ctaLabel} />
          </div>
        </div>
      </div>

      {capabilities.length > 0 && (
        <div className="neuros-integrations-block">
          <h3 data-reveal="heading" className="neuros-integrations-h3">
            <NeurosWaveText text={resolvedIntegrationsHeading} />
          </h3>

          <div className="neuros-capabilities-row">
            {capabilities.slice(0, 4).map((cap, idx) => (
              <article
                key={cap.id || idx}
                data-reveal="card"
                style={{ "--d": idx } as React.CSSProperties}
                className="neuros-capability-item"
              >
                <div className="neuros-capability-brand-slot">
                  <CapabilityBrandMark
                    brandKey={cap.brandKey}
                    fallbackTag={cap.tag}
                  />
                  <span className="sr-only">{cap.tag}</span>
                </div>
                <h4 className="neuros-capability-title">{cap.title}</h4>
                <p className="neuros-capability-desc">{cap.description}</p>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function NeurosFeatureBannerSection({
  title,
  subtitle,
  bannerImageUrl,
  ctaLabel,
  ctaHref,
}: {
  title: string;
  subtitle?: string;
  bannerImageUrl?: string;
  ctaLabel?: string;
  ctaHref?: string;
}) {
  const bgUrl = bannerImageUrl?.trim() || "/images/neuros-feature-tubes.jpg";
  return (
    <div data-neuros-parallax="18" className="neuros-feature-banner">
      <div
        className="neuros-feature-banner-bg"
        style={{ backgroundImage: `url('${bgUrl}')` }}
        aria-hidden="true"
      />
      <div className="neuros-feature-banner-scrim" aria-hidden="true" />
      <div className="neuros-feature-banner-inner">
        <div className="neuros-feature-banner-top">
          <h2 data-reveal="heading" className="neuros-feature-banner-title">
            <NeurosWaveText text={title} />
          </h2>
        </div>

        <div className="neuros-feature-banner-bottom">
          {ctaLabel?.trim() && ctaHref?.trim() ? (
            <Link href={ctaHref} className="neuros-feature-banner-cta">
              <span aria-hidden="true">›</span>
              <span>{ctaLabel}</span>
            </Link>
          ) : (
            <span />
          )}

          {subtitle?.trim() && (
            <p data-reveal="" className="neuros-feature-banner-caption">
              {subtitle}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function NeurosHomeBlogSection({
  posts,
  badgeLabel,
  title,
  ctaLabel,
  ctaHref,
}: {
  posts: BlogPost[];
  badgeLabel: string;
  title: string;
  ctaLabel: string;
  ctaHref: string;
}) {
  if (!posts.length) return null;
  return (
    <div className="neuros-blog-home-island relative overflow-hidden">
      {/* Concentric left-edge parametric wireframe ribbon loop (matching s_077.jpg) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 680"
        fill="none"
        className="neuros-blog-left-waves pointer-events-none"
      >
        {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130].map(
          (o) => (
            <path
              key={o}
              d={`M ${-95 + o * 0.32} ${55 + o * 0.95} C ${175 - o * 0.45} ${145 + o * 0.72}, ${235 - o * 0.52} ${365 + o * 0.35}, ${-75 + o * 0.24} ${565 + o * 0.8}`}
              stroke="rgba(25, 27, 34, 0.14)"
              strokeWidth="1.05"
            />
          )
        )}
      </svg>

      <div className="neuros-blog-home-inner">
        <div className="mb-10">
          <p className="neuros-slash-eyebrow">{badgeLabel}</p>
          <h2 data-reveal="heading" className="neuros-editorial-h2 max-w-2xl">
            <NeurosWaveText text={title} />
          </h2>
        </div>

        <div className="neuros-blog-rows">
          {posts.slice(0, 3).map((post, idx) => {
            const d = post.publishedAt
              ? new Date(post.publishedAt)
              : new Date(post.updatedAt);
            const validDate = !Number.isNaN(d.getTime());
            const day = validDate
              ? String(d.getUTCDate()).padStart(2, "0")
              : "01";
            const monthYear = validDate
              ? d.toLocaleDateString("en-US", {
                  month: "short",
                  year: "numeric",
                  timeZone: "UTC",
                })
              : "2026";
            return (
              <article
                key={post.id}
                data-reveal="card"
                style={{ "--d": idx } as React.CSSProperties}
                className="neuros-blog-row-item neuros-blog-row"
              >
                <div className="neuros-blog-date-col">
                  <span className="neuros-blog-day">{day}</span>
                  <span className="neuros-blog-month">{monthYear}</span>
                </div>

                <div className="neuros-blog-body-col">
                  <h3 className="neuros-blog-row-title">
                    <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                  </h3>
                  <p className="neuros-blog-row-excerpt">{post.excerpt}</p>
                  <div className="neuros-blog-row-meta">
                    <span>/ {post.category} /</span>
                    <span>{post.authorName}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-10 sm:pl-[132px]">
          <NeurosGradientOutlinePill href={ctaHref} label={ctaLabel} />
        </div>
      </div>
    </div>
  );
}
