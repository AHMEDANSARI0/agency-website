import React from "react";
import Link from "next/link";
import type { BlogPost, SiteSettings } from "@/types/content";
import type {
  CapabilityColumnItem,
  PartnerMarkItem,
} from "@/features/home/neuros-home-defaults";
import { AnimatedStrokeCounter } from "@/components/animations/AnimatedStrokeCounter";
import "@/styles/neuros-home-sections.css";

function parseNumericCounter(raw: string): { num: number; suffix: string } {
  const match = raw.trim().match(/^(\d+)(.*)$/);
  if (!match) return { num: 1, suffix: raw };
  return { num: Number.parseInt(match[1], 10) || 0, suffix: match[2] || "" };
}

export function NeurosGradientOutlinePill({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <Link href={href} className="neuros-grad-pill">
      <span className="neuros-grad-pill-chevron" aria-hidden="true">
        ›
      </span>
      <span>{label}</span>
    </Link>
  );
}

export function NeurosPartnerAndShowcase({
  partners,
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
  const ribbonImg = marqueeImageUrl?.trim() || "/images/neuros-crimson-ribbon.jpg";
  const coreImg = bentoCenterImageUrl?.trim() || "/images/neuros-neural-core.jpg";
  const leftImg = bentoLeftImageUrl?.trim() || "";
  const parsed1 = parseNumericCounter(stat1Value);
  const parsed2 = parseNumericCounter(stat2Value);
  const brandTitle =
    centerBrandLabel?.trim() || `${settings.companyName.toUpperCase()} AI`;
  const watermark = watermarkLabel?.trim() || settings.companyName;

  return (
    <div className="neuros-showcase-wrap">
      {/* Row 1: 6 Monochrome Partner Marks (matching image-14.png bottom strip) */}
      {partners.length > 0 && (
        <div
          aria-label="Compatible platforms and partner marks"
          className="neuros-partner-row"
        >
          {partners.map((partner) => (
            <div key={partner.id} className="neuros-partner-item">
              {partner.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={partner.logoUrl}
                  alt={partner.name}
                  className="h-9 w-auto object-contain opacity-60 grayscale transition-opacity hover:opacity-95"
                />
              ) : partner.badge ? (
                <div className="neuros-partner-badged">
                  <span className="neuros-partner-badge-box">
                    {partner.badge}
                  </span>
                  <div className="neuros-partner-badged-text">
                    <span className="neuros-partner-name">{partner.name}</span>
                    {partner.subtext && (
                      <span className="neuros-partner-sub">
                        {partner.subtext}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="neuros-partner-wordmark">
                  <span className="neuros-partner-name-lg">{partner.name}</span>
                  {partner.subtext && (
                    <span className="neuros-partner-sub-track">
                      {partner.subtext}
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Row 2: Full-Width Rounded 3D Crimson-Cobalt Marquee Ribbon */}
      <div
        className="neuros-ribbon-marquee"
        style={{ backgroundImage: `url('${ribbonImg}')` }}
      >
        <div className="neuros-ribbon-scrim" aria-hidden="true" />
        <div className="neuros-ribbon-track" aria-label={marqueeText}>
          {[0, 1, 2].map((idx) => (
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

      {/* Row 3: 3-Column Asymmetric Bento Grid (matching f-007.jpg) */}
      {showBentoGrid && (
        <div className="neuros-bento-grid">
          <div className="neuros-bento-left-stack">
            <div
              className="neuros-bento-architect-card"
              style={
                leftImg
                  ? {
                      backgroundImage: `url('${leftImg}')`,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                    }
                  : undefined
              }
            >
              {!leftImg && (
                <div className="neuros-bento-architect-art" aria-hidden="true">
                  <div className="neuros-bento-stripes" />
                  <div className="neuros-bento-monolith" />
                </div>
              )}
            </div>

            <div className="neuros-bento-stats-card">
              <div>
                <div className="neuros-coral-stroke-num">
                  <AnimatedStrokeCounter
                    value={parsed1.num}
                    suffix={parsed1.suffix}
                    label={stat1Label}
                  />
                </div>
              </div>
              <div className="mt-4">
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
            className="neuros-bento-center-card"
            style={{ backgroundImage: `url('${coreImg}')` }}
          >
            <div className="neuros-bento-center-scrim" aria-hidden="true" />
            <div className="neuros-bento-center-brand">
              <svg
                viewBox="0 0 44 28"
                className="h-7 w-11 text-white"
                fill="currentColor"
                aria-hidden="true"
              >
                <circle cx="6.5" cy="19.5" r="4.1" />
                <circle cx="17.5" cy="9.2" r="4.5" />
                <circle cx="26.8" cy="19.5" r="4.3" />
                <circle cx="37.2" cy="9.2" r="4.1" />
                <path d="M8.8 16.9 L14.9 11.4 L17.9 14.2 L11.4 19.8 Z" />
                <path d="M19.8 11.5 L25.6 17.4 L22.5 20.1 L16.9 13.9 Z" />
              </svg>
              <span>{brandTitle}</span>
            </div>

            <Link href={videoCtaHref} className="neuros-bento-cutout-cta">
              <svg
                viewBox="0 0 14 14"
                className="h-3 w-3 text-[#171717]"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M3.5 2.4L11.5 7L3.5 11.6V2.4Z" />
              </svg>
              <span>{videoCtaLabel}</span>
            </Link>
          </div>

          <div className="neuros-bento-right-dark" aria-hidden="true">
            <svg
              viewBox="0 0 220 460"
              fill="none"
              className="neuros-bento-right-waves"
            >
              {[0, 12, 24, 36, 48, 60, 72].map((o) => (
                <path
                  key={o}
                  d={`M -30 ${40 + o * 1.4} C ${95 - o * 0.6} ${150 + o * 0.7}, ${115 - o * 0.5} ${290 + o * 0.5}, -20 ${410 + o}`}
                  stroke="rgba(224, 72, 72, 0.36)"
                  strokeWidth="1"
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
  capabilities,
}: {
  badgeLabel: string;
  title: string;
  paragraph1: string;
  paragraph2?: string;
  ctaLabel: string;
  ctaHref: string;
  capabilities: CapabilityColumnItem[];
}) {
  return (
    <div className="neuros-about-section">
      <div className="neuros-about-top-grid">
        <div className="neuros-about-symbol-col" aria-hidden="true">
          <svg
            viewBox="0 0 320 220"
            className="neuros-about-giant-nodes"
            fill="currentColor"
          >
            <circle cx="54" cy="162" r="34" />
            <circle cx="136" cy="76" r="36" />
            <circle cx="212" cy="162" r="34" />
            <circle cx="276" cy="84" r="32" />
            <path d="M72 138 L114 94 L142 120 L98 166 Z" />
            <path d="M156 94 L198 142 L172 168 L130 118 Z" />
          </svg>
        </div>

        <div className="neuros-about-copy-col">
          <p className="neuros-slash-eyebrow">{badgeLabel}</p>
          <h2 data-reveal="heading" className="neuros-editorial-h2">
            {title}
          </h2>

          <div className="neuros-about-paragraphs">
            <p>{paragraph1}</p>
            {paragraph2?.trim() && <p>{paragraph2}</p>}
          </div>

          <div className="mt-7">
            <NeurosGradientOutlinePill href={ctaHref} label={ctaLabel} />
          </div>
        </div>
      </div>

      {capabilities.length > 0 && (
        <div className="neuros-capabilities-row">
          {capabilities.slice(0, 4).map((cap, idx) => (
            <article key={cap.id || idx} className="neuros-capability-item">
              <span className="neuros-capability-tag">{cap.tag}</span>
              <h3 className="neuros-capability-title">{cap.title}</h3>
              <p className="neuros-capability-desc">{cap.description}</p>
            </article>
          ))}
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
  const bgUrl = bannerImageUrl?.trim() || "/images/neuros-crimson-ribbon.jpg";
  return (
    <div
      className="neuros-feature-banner"
      style={{ backgroundImage: `url('${bgUrl}')` }}
    >
      <div className="neuros-feature-banner-scrim" aria-hidden="true" />
      <div className="neuros-feature-banner-inner">
        <h2 data-reveal="heading" className="neuros-feature-banner-title">
          {title}
        </h2>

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
            <p className="neuros-feature-banner-caption">{subtitle}</p>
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
    <div className="neuros-blog-home-wrap relative overflow-hidden">
      <svg
        aria-hidden="true"
        viewBox="0 0 380 560"
        fill="none"
        className="neuros-blog-left-waves pointer-events-none"
      >
        {[0, 14, 28, 42, 56, 70, 84, 98].map((o) => (
          <path
            key={o}
            d={`M -40 ${20 + o * 1.1} C ${160 - o * 0.5} ${120 + o * 0.8}, ${180 - o * 0.6} ${340 + o * 0.4}, -30 ${500 + o}`}
            stroke="rgba(17, 17, 17, 0.09)"
            strokeWidth="1"
          />
        ))}
      </svg>

      <div className="neuros-blog-home-inner">
        <div className="mb-8">
          <p className="neuros-slash-eyebrow">{badgeLabel}</p>
          <h2 data-reveal="heading" className="neuros-editorial-h2 max-w-2xl">
            {title}
          </h2>
        </div>

        <div className="neuros-blog-rows">
          {posts.slice(0, 3).map((post) => {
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

        <div className="mt-9 sm:pl-[140px]">
          <NeurosGradientOutlinePill href={ctaHref} label={ctaLabel} />
        </div>
      </div>
    </div>
  );
}
