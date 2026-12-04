import React from "react";
import Link from "next/link";
import type { BlogPost, SiteSettings } from "@/types/content";
import type {
  CapabilityColumnItem,
  PartnerMarkItem,
} from "@/features/home/home-defaults";
import { AnimatedStrokeCounter } from "@/components/animations/AnimatedStrokeCounter";
import { WaveText } from "@/components/animations/WaveText";
import "@/styles/home-sections.css";

function parseNumericCounter(raw: string): { num: number; suffix: string } {
  const match = raw.trim().match(/^(\d+)(.*)$/);
  if (!match) return { num: 1, suffix: raw };
  return { num: Number.parseInt(match[1], 10) || 0, suffix: match[2] || "" };
}

export function HomeGradientOutlinePill({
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
      className={`mt-grad-pill ${
        tone === "dark" ? "mt-grad-pill-dark" : ""
      }`.trim()}
    >
      <span className="mt-grad-pill-chevron" aria-hidden="true">
        ›
      </span>
      <span>{label}</span>
    </Link>
  );
}

export function HomePartnerRow({
  partners,
  className = "",
}: {
  partners: PartnerMarkItem[];
  className?: string;
}) {
  if (!partners.length) return null;

  return (
    <div
      aria-label="Supported workflow integration layers"
      className={`mt-partner-row ${className}`.trim()}
    >
      {partners.map((partner, index) => {
        const styleKind =
          partner.iconStyle ||
          (index === 2
            ? "nodes"
            : index === 5
              ? "seal"
              : partner.badge
                ? "pipeline"
                : "wordmark");

        return (
          <div key={partner.id} className="mt-partner-item">
            {partner.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={partner.logoUrl}
                alt={partner.name}
                className="h-9 w-auto object-contain opacity-70 grayscale transition-opacity hover:opacity-95"
              />
            ) : styleKind === "nodes" ? (
              <div className="mt-partner-badged">
                <svg
                  viewBox="0 0 32 32"
                  className="h-7 w-7 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  aria-hidden="true"
                >
                  <circle cx="9" cy="10" r="3.2" />
                  <circle cx="23" cy="10" r="3.2" />
                  <circle cx="16" cy="22" r="3.2" />
                  <path d="M11.8 11.8L14.2 19.2M20.2 11.8L17.8 19.2M12.2 10H19.8" />
                </svg>
                <div className="mt-partner-badged-text">
                  <span className="mt-partner-name text-[0.92rem] tracking-tight">
                    {partner.name}
                  </span>
                  {partner.subtext && (
                    <span className="mt-partner-sub">{partner.subtext}</span>
                  )}
                </div>
              </div>
            ) : styleKind === "seal" ? (
              <div className="mt-partner-badged">
                <svg
                  viewBox="0 0 32 32"
                  className="h-8 w-8 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  aria-hidden="true"
                >
                  <rect x="4" y="4" width="24" height="24" rx="7" />
                  <path d="M11 16.5L14.5 20L21.5 12.5" strokeWidth="2" />
                </svg>
                <div className="mt-partner-badged-text">
                  <span className="mt-partner-name">{partner.name}</span>
                  {partner.subtext && (
                    <span className="mt-partner-sub">{partner.subtext}</span>
                  )}
                </div>
              </div>
            ) : partner.badge ? (
              <div className="mt-partner-badged">
                <span className="mt-partner-badge-box">{partner.badge}</span>
                <div className="mt-partner-badged-text">
                  <span className="mt-partner-name">{partner.name}</span>
                  {partner.subtext && (
                    <span className="mt-partner-sub">{partner.subtext}</span>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-partner-wordmark">
                <span className="mt-partner-name-lg">{partner.name}</span>
                {partner.subtext && (
                  <span className="mt-partner-sub-track">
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

function CapabilityGlyph({
  glyphKey,
  fallbackTag,
}: {
  glyphKey?: CapabilityColumnItem["glyphKey"];
  fallbackTag: string;
}) {
  if (glyphKey === "crm") {
    return (
      <span className="mt-cap-brand-icon" aria-hidden="true">
        <svg viewBox="0 0 36 36" className="h-9 w-9" fill="none">
          <rect x="3" y="5" width="30" height="26" rx="7" stroke="#3B5BDB" strokeWidth="2" />
          <path d="M10 14H26M10 21H20" stroke="#18181B" strokeWidth="2" strokeLinecap="round" />
          <circle cx="25" cy="21" r="2.5" fill="#E84C54" />
        </svg>
      </span>
    );
  }

  if (glyphKey === "inbox") {
    return (
      <span className="mt-cap-brand-icon" aria-hidden="true">
        <svg viewBox="0 0 36 36" className="h-9 w-9" fill="none">
          <path
            d="M6 10C6 7.8 7.8 6 10 6H26C28.2 6 30 7.8 30 10V22C30 24.2 28.2 26 26 26H15L9 31V26H10C7.8 26 6 24.2 6 22V10Z"
            stroke="#9C36B5"
            strokeWidth="2"
          />
          <path d="M13 16L16.5 19.5L23.5 12.5" stroke="#18181B" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </span>
    );
  }

  if (glyphKey === "sync") {
    return (
      <span className="mt-cap-brand-icon" aria-hidden="true">
        <svg viewBox="0 0 36 36" className="h-9 w-9" fill="none">
          <circle cx="11" cy="18" r="5" stroke="#3B5BDB" strokeWidth="2" />
          <circle cx="25" cy="11" r="4" stroke="#E84C54" strokeWidth="2" />
          <circle cx="25" cy="25" r="4" stroke="#18181B" strokeWidth="2" />
          <path d="M15.6 15.8L21.2 12.8M15.6 20.2L21.2 23.2" stroke="#18181B" strokeWidth="1.8" />
        </svg>
      </span>
    );
  }

  if (glyphKey === "guardrail") {
    return (
      <span className="mt-cap-brand-icon" aria-hidden="true">
        <svg viewBox="0 0 36 36" className="h-9 w-9" fill="none">
          <path
            d="M18 4L29 8.5V17.5C29 24.4 24.3 29.9 18 32C11.7 29.9 7 24.4 7 17.5V8.5L18 4Z"
            stroke="#E84C54"
            strokeWidth="2"
          />
          <path d="M13.5 18L16.8 21.2L23 14.8" stroke="#18181B" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </span>
    );
  }

  return <span className="mt-capability-tag">{fallbackTag}</span>;
}

export function HomePartnerAndShowcase({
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
  const ribbonImg = marqueeImageUrl?.trim() || "/images/mt-ribbon-flow.jpg";
  const coreImg = bentoCenterImageUrl?.trim() || "/images/mt-systems-core.jpg";
  const leftImg = bentoLeftImageUrl?.trim() || "/images/mt-architect-grid.jpg";
  const parsed1 = parseNumericCounter(stat1Value);
  const parsed2 = parseNumericCounter(stat2Value);
  const brandTitle =
    centerBrandLabel?.trim() || settings.companyName.toUpperCase();
  const watermark = watermarkLabel?.trim() || settings.companyName;

  return (
    <div className="mt-showcase-wrap">
      {showPartnerRow && partners.length > 0 && (
        <HomePartnerRow partners={partners} />
      )}

      <div
        className="mt-ribbon-marquee"
        style={{ backgroundImage: `url('${ribbonImg}')` }}
      >
        <div className="mt-ribbon-scrim" aria-hidden="true" />
        <div className="mt-ribbon-track" aria-label={marqueeText}>
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              aria-hidden={idx > 0 ? "true" : undefined}
              className="mt-ribbon-phrase"
            >
              / {marqueeText}
            </span>
          ))}
        </div>
      </div>

      {showBentoGrid && (
        <div className="mt-bento-grid">
          <div className="mt-bento-left-stack">
            <div
              data-reveal="card"
              className="mt-bento-architect-card"
              style={{
                backgroundImage: `url('${leftImg}')`,
                backgroundSize: "cover",
                backgroundPosition: "center top",
              }}
            />

            <div data-reveal="card" className="mt-bento-stats-card">
              <div className="mt-bento-stats-two-col">
                <div className="mt-coral-stroke-num">
                  <AnimatedStrokeCounter
                    value={parsed1.num}
                    suffix={parsed1.suffix}
                    label={stat1Label}
                  />
                </div>
                <div className="mt-coral-stroke-num">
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
            data-mt-parallax="14"
            className="mt-bento-center-card group"
          >
            <div
              className="mt-bento-center-bg"
              style={{ backgroundImage: `url('${coreImg}')` }}
              aria-hidden="true"
            />
            <div className="mt-bento-center-scrim" aria-hidden="true" />
            <div className="mt-bento-center-brand">
              <svg
                viewBox="0 0 44 36"
                className="h-7 w-9 text-white"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                aria-hidden="true"
              >
                <rect x="2" y="4" width="40" height="28" rx="8" />
                <path d="M11 24V12L22 20L33 12V24" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>{brandTitle}</span>
              <sup className="mt-bento-ai-sup">OPS</sup>
            </div>

            <Link href={videoCtaHref} className="mt-bento-cutout-cta">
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
            className="mt-bento-right-dark"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 240 520"
              fill="none"
              className="mt-bento-right-waves"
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
            <span className="mt-bento-vertical-word">{watermark}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function HomeAboutSplitSection({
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
    `Engineered to connect the operational stack\n${companyName} clients already run`;

  return (
    <div className="mt-about-section">
      <div className="mt-about-top-grid">
        <div className="mt-about-symbol-col" aria-hidden="true">
          <svg
            viewBox="0 0 380 280"
            className="mt-about-giant-nodes"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
          >
            <rect x="24" y="138" width="108" height="108" rx="28" fill="currentColor" fillOpacity="0.08" />
            <rect x="148" y="34" width="108" height="108" rx="28" fill="currentColor" fillOpacity="0.12" />
            <rect x="248" y="152" width="108" height="108" rx="28" fill="currentColor" fillOpacity="0.08" />
            <path d="M132 192H184C196 192 202 184 202 172V142M256 88H288C300 88 302 96 302 108V152" />
            <circle cx="78" cy="192" r="14" fill="currentColor" />
            <circle cx="202" cy="88" r="14" fill="currentColor" />
            <circle cx="302" cy="206" r="14" fill="currentColor" />
          </svg>
        </div>

        <div className="mt-about-copy-col">
          <p className="mt-slash-eyebrow">{badgeLabel}</p>
          <h2 data-reveal="heading" className="mt-editorial-h2">
            <WaveText text={title} />
          </h2>

          <div data-reveal="" className="mt-about-paragraphs">
            <p>{paragraph1}</p>
            {paragraph2?.trim() && <p>{paragraph2}</p>}
          </div>

          <div data-reveal="" className="mt-8">
            <HomeGradientOutlinePill href={ctaHref} label={ctaLabel} />
          </div>
        </div>
      </div>

      {capabilities.length > 0 && (
        <div className="mt-integrations-block">
          <h3 data-reveal="heading" className="mt-integrations-h3">
            <WaveText text={resolvedIntegrationsHeading} />
          </h3>

          <div className="mt-capabilities-row">
            {capabilities.slice(0, 4).map((cap, idx) => (
              <article
                key={cap.id || idx}
                data-reveal="card"
                style={{ "--d": idx } as React.CSSProperties}
                className="mt-capability-item"
              >
                <div className="mt-capability-brand-slot">
                  <CapabilityGlyph
                    glyphKey={cap.glyphKey}
                    fallbackTag={cap.tag}
                  />
                  <span className="sr-only">{cap.tag}</span>
                </div>
                <h4 className="mt-capability-title">{cap.title}</h4>
                <p className="mt-capability-desc">{cap.description}</p>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function HomeFeatureBannerSection({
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
  const bgUrl = bannerImageUrl?.trim() || "/images/mt-workflow-tubes.jpg";
  return (
    <div data-mt-parallax="18" className="mt-feature-banner">
      <div
        className="mt-feature-banner-bg"
        style={{ backgroundImage: `url('${bgUrl}')` }}
        aria-hidden="true"
      />
      <div className="mt-feature-banner-scrim" aria-hidden="true" />
      <div className="mt-feature-banner-inner">
        <div className="mt-feature-banner-top">
          <h2 data-reveal="heading" className="mt-feature-banner-title">
            <WaveText text={title} />
          </h2>
        </div>

        <div className="mt-feature-banner-bottom">
          {ctaLabel?.trim() && ctaHref?.trim() ? (
            <Link href={ctaHref} className="mt-feature-banner-cta">
              <span aria-hidden="true">›</span>
              <span>{ctaLabel}</span>
            </Link>
          ) : (
            <span />
          )}

          {subtitle?.trim() && (
            <p data-reveal="" className="mt-feature-banner-caption">
              {subtitle}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function HomeBlogSection({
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
    <div className="mt-blog-home-island relative overflow-hidden">
      <svg
        aria-hidden="true"
        viewBox="0 0 420 680"
        fill="none"
        className="mt-blog-left-waves pointer-events-none"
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

      <div className="mt-blog-home-inner">
        <div className="mb-10">
          <p className="mt-slash-eyebrow">{badgeLabel}</p>
          <h2 data-reveal="heading" className="mt-editorial-h2 max-w-2xl">
            <WaveText text={title} />
          </h2>
        </div>

        <div className="mt-blog-rows">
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
                className="mt-blog-row-item mt-blog-row"
              >
                <div className="mt-blog-date-col">
                  <span className="mt-blog-day">{day}</span>
                  <span className="mt-blog-month">{monthYear}</span>
                </div>

                <div className="mt-blog-body-col">
                  <h3 className="mt-blog-row-title">
                    <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                  </h3>
                  <p className="mt-blog-row-excerpt">{post.excerpt}</p>
                  <div className="mt-blog-row-meta">
                    <span>/ {post.category} /</span>
                    <span>{post.authorName}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-10 sm:pl-[132px]">
          <HomeGradientOutlinePill href={ctaHref} label={ctaLabel} />
        </div>
      </div>
    </div>
  );
}
