import React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bot,
  ChartNoAxesColumnIncreasing,
  Check,
  Clock,
  Database,
  Download,
  FileText,
  Mail,
  MessageSquare,
  Phone,
  Plug,
  ShieldCheck,
  Sparkles,
  Users,
  Workflow,
  Zap,
} from "lucide-react";
import "@/styles/mt-content-blocks.css";
import type { PageSectionBlock } from "@/types/content";
import { Container } from "@/components/ui/Container";
import { CoverImage } from "@/components/ui/CoverImage";
import { MtArrowButton, MtEyebrow } from "@/components/ui/mt";
import { WaveText } from "@/components/animations/WaveText";
import { parseSafeMarkdown } from "@/features/blog/markdown";
import {
  isEmptyContentBlock,
  publicBlockText,
  resolveContentBlock,
  telHref,
  type BlockContactInfo,
  type BlockIcon,
  type ContentBlockItem,
  type ResolvedContentBlock,
} from "@/features/content-blocks/content-blocks";

/**
 * Phase 41 (A11) — the public markup of every content block. Server-safe (no
 * hooks); the page builder canvas renders this very component, so what the
 * owner edits is what visitors see. Blocks with nothing to show render null.
 */

const ICONS: Record<BlockIcon, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  workflow: Workflow,
  bot: Bot,
  zap: Zap,
  shield: ShieldCheck,
  chart: ChartNoAxesColumnIncreasing,
  clock: Clock,
  users: Users,
  message: MessageSquare,
  database: Database,
  plug: Plug,
  check: Check,
  sparkles: Sparkles,
};

const pad = (n: number) => String(n).padStart(2, "0");
const isExternal = (href: string) => /^https?:\/\//i.test(href);
/** Links to a file (by extension, or an uploaded asset) get a download button; pages get "Open". */
const isFileLink = (href: string) =>
  /\.(pdf|docx?|xlsx?|pptx?|csv|txt|zip|png|jpe?g|webp|svg|md|json)(?:[?#].*)?$/i.test(href) || href.startsWith("/uploads/");

/** Internal links use next/link; external ones open in a new tab. */
function BlockLink({
  href,
  className,
  children,
  download,
  ariaLabel,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
  download?: boolean;
  ariaLabel?: string;
}) {
  if (isExternal(href) || href.startsWith("mailto:") || href.startsWith("tel:") || download) {
    const external = isExternal(href);
    return (
      <a
        href={href}
        className={className}
        aria-label={ariaLabel}
        {...(download && !external ? { download: "" } : {})}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className} aria-label={ariaLabel}>
      {children}
    </Link>
  );
}

function BlockHeader({ block, align = "left" }: { block: ResolvedContentBlock; align?: "left" | "center" }) {
  if (!block.title && !block.subtitle && !block.eyebrow) return null;
  return (
    <header className={`mt-cb-header ${align === "center" ? "mt-cb-header--center" : ""}`}>
      {block.eyebrow && <MtEyebrow className="mb-4">{block.eyebrow}</MtEyebrow>}
      {block.title && (
        <h2 data-ve-title="" data-reveal="heading" className="mt-h2 text-ink-heading">
          <WaveText text={block.title} />
        </h2>
      )}
      {block.subtitle && (
        <p data-ve-subtitle="" className="mt-lead mt-4 text-ink-body">
          {block.subtitle}
        </p>
      )}
    </header>
  );
}

function BlockButtons({ block, fallbackHref }: { block: ResolvedContentBlock; fallbackHref?: string }) {
  const primaryHref = block.ctaHref || fallbackHref || "";
  const showPrimary = Boolean(block.ctaLabel && primaryHref);
  const showSecondary = Boolean(block.secondaryCtaLabel && block.secondaryCtaHref);
  if (!showPrimary && !showSecondary) return null;
  return (
    <div data-ve-cta-slot="" className="mt-cb-buttons">
      {showPrimary && (
        <MtArrowButton href={primaryHref} variant="primary">
          {block.ctaLabel}
        </MtArrowButton>
      )}
      {showSecondary && (
        <MtArrowButton href={block.secondaryCtaHref} variant="outline">
          {block.secondaryCtaLabel}
        </MtArrowButton>
      )}
    </div>
  );
}

function Markdown({ text }: { text: string }) {
  const blocks = parseSafeMarkdown(text)
    .map((blk) =>
      blk.type === "ul"
        ? { ...blk, items: blk.items.map(publicBlockText).filter(Boolean) }
        : "text" in blk
          ? { ...blk, text: publicBlockText(blk.text) }
          : blk
    )
    .filter((blk) => (blk.type === "ul" ? blk.items.length > 0 : "text" in blk ? Boolean(blk.text) : false));
  if (blocks.length === 0) return null;
  return (
    <div className="mt-cb-prose">
      {blocks.map((blk, i) =>
        blk.type === "p" ? (
          <p key={i}>{blk.text}</p>
        ) : blk.type === "h2" || blk.type === "h3" ? (
          <h3 key={i} className="mt-h3 text-ink-heading">
            {blk.text}
          </h3>
        ) : blk.type === "ul" ? (
          <ul key={i}>
            {blk.items.map((li, j) => (
              <li key={j}>
                <Check className="mt-cb-prose-check" aria-hidden />
                <span>{li}</span>
              </li>
            ))}
          </ul>
        ) : blk.type === "blockquote" ? (
          <blockquote key={i}>{blk.text}</blockquote>
        ) : null
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- */

function FeatureGrid({ block }: { block: ResolvedContentBlock }) {
  return (
    <>
      <BlockHeader block={block} />
      <ul role="list" className={`mt-cb-grid mt-cb-grid--${block.columns}`}>
        {block.items.map((it, i) => {
          const Icon = it.icon ? ICONS[it.icon] : null;
          return (
            <li key={it.id} className="mt-cb-card mt-card" data-reveal="card" style={{ "--d": i % 4 } as React.CSSProperties}>
              {Icon && (
                <span className="mt-cb-icon">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
              )}
              {it.title && <h3 className="mt-cb-card-title">{it.title}</h3>}
              {it.text && <p className="mt-cb-card-text">{it.text}</p>}
              {it.href && (
                <BlockLink href={it.href} className="mt-cb-card-link">
                  {it.tag || "Learn more"}
                  <ArrowUpRight className="h-4 w-4" aria-hidden />
                  {!it.tag && it.title && <span className="sr-only"> about {it.title}</span>}
                </BlockLink>
              )}
            </li>
          );
        })}
      </ul>
      <BlockButtons block={block} />
    </>
  );
}

function ProcessSteps({ block }: { block: ResolvedContentBlock }) {
  const cols = Math.min(Math.max(block.items.length, 2), 4);
  return (
    <>
      <BlockHeader block={block} />
      <ol className={`mt-cb-steps mt-cb-grid--${cols}`}>
        {block.items.map((it, i) => (
          <li key={it.id} className="mt-cb-step" data-reveal="card" style={{ "--d": i % 4 } as React.CSSProperties}>
            <div className="mt-cb-step-head">
              <span className="mt-cb-step-num" aria-hidden="true">
                {pad(i + 1)}
              </span>
              <span className="mt-cb-step-rule" aria-hidden="true" />
            </div>
            <h3 className="mt-cb-card-title">
              <span className="sr-only">Step {i + 1}: </span>
              {it.title}
            </h3>
            {it.text && <p className="mt-cb-card-text">{it.text}</p>}
            {it.tag && <p className="mt-cb-step-tag">{it.tag}</p>}
          </li>
        ))}
      </ol>
      <BlockButtons block={block} />
    </>
  );
}

function StatsRow({ block }: { block: ResolvedContentBlock }) {
  const cols = Math.min(Math.max(block.items.length, 2), 4);
  return (
    <>
      <BlockHeader block={block} />
      <dl className={`mt-cb-stats mt-cb-grid--${cols}`}>
        {block.items.map((it) => (
          <div key={it.id} className="mt-cb-stat">
            <dt className="mt-cb-stat-label">{it.title}</dt>
            <dd className="mt-cb-stat-value">
              {it.value}
              {it.tag && <span className="mt-cb-stat-suffix">{it.tag}</span>}
            </dd>
            {it.text && <dd className="mt-cb-stat-note">{it.text}</dd>}
          </div>
        ))}
      </dl>
      <BlockButtons block={block} />
    </>
  );
}

function ImageText({ block }: { block: ResolvedContentBlock }) {
  const text = (
    <div className="mt-cb-split-text">
      <BlockHeader block={block} />
      <Markdown text={block.markdown} />
      <BlockButtons block={block} />
    </div>
  );
  if (!block.imageUrl) return <div className="mt-cb-split mt-cb-split--text-only">{text}</div>;
  return (
    <div className={`mt-cb-split ${block.imageSide === "left" ? "mt-cb-split--image-left" : ""}`}>
      {text}
      <div className="mt-cb-split-media">
        <CoverImage src={block.imageUrl} alt={block.imageAlt} sizes="(min-width: 1024px) 50vw, 100vw" />
      </div>
    </div>
  );
}

function LogoStrip({ block }: { block: ResolvedContentBlock }) {
  return (
    <>
      <BlockHeader block={block} align="center" />
      <ul role="list" className="mt-cb-logos">
        {block.items.map((it) => {
          const body = it.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={it.imageUrl} alt={it.title} loading="lazy" decoding="async" className="mt-cb-logo-img" />
          ) : (
            <span className="mt-cb-logo-name">{it.title}</span>
          );
          return (
            <li key={it.id} className="mt-cb-logo">
              {it.href ? (
                <BlockLink href={it.href} className="mt-cb-logo-link" ariaLabel={it.imageUrl ? it.title : undefined}>
                  {body}
                </BlockLink>
              ) : (
                body
              )}
            </li>
          );
        })}
      </ul>
      <BlockButtons block={block} />
    </>
  );
}

function ContactCard({ block, contact }: { block: ResolvedContentBlock; contact: BlockContactInfo }) {
  const email = block.showEmail ? contact.email : "";
  const hours = block.showHours ? contact.hours : "";
  const phoneLink = block.phone ? telHref(block.phone) : "";
  const rows = [
    email && { key: "email", icon: Mail, label: "Email", value: email, href: `mailto:${email}` },
    block.phone && { key: "phone", icon: Phone, label: "Phone", value: block.phone, href: phoneLink },
    hours && { key: "hours", icon: Clock, label: "Hours", value: hours, href: "" },
  ].filter(Boolean) as { key: string; icon: typeof Mail; label: string; value: string; href: string }[];
  const primaryLabel = block.ctaLabel || contact.primaryLabel;
  const primaryHref = block.ctaHref || contact.primaryHref;
  return (
    <div className={`mt-cb-contact mt-card ${rows.length === 0 ? "mt-cb-contact--solo" : ""}`} data-reveal="card">
      <div className="mt-cb-contact-main">
        <BlockHeader block={block} />
        <div data-ve-cta-slot="" className="mt-cb-buttons">
          <MtArrowButton href={primaryHref} variant="primary">
            {primaryLabel}
          </MtArrowButton>
          {block.secondaryCtaLabel && block.secondaryCtaHref && (
            <MtArrowButton href={block.secondaryCtaHref} variant="outline">
              {block.secondaryCtaLabel}
            </MtArrowButton>
          )}
        </div>
      </div>
      {rows.length > 0 && (
        <dl className="mt-cb-contact-rows">
          {rows.map(({ key, icon: Icon, label, value, href }) => (
            <div key={key} className="mt-cb-contact-row" data-contact-row={key}>
              <span className="mt-cb-icon">
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <div>
                <dt className="mt-cb-contact-label">{label}</dt>
                <dd className="mt-cb-contact-value">
                  {href ? (
                    <a href={href} className="mt-cb-contact-link">
                      {value}
                    </a>
                  ) : (
                    value
                  )}
                </dd>
              </div>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function Timeline({ block }: { block: ResolvedContentBlock }) {
  return (
    <div className="mt-cb-timeline-wrap">
      <BlockHeader block={block} />
      <ol className="mt-cb-timeline">
        {block.items.map((it) => (
          <li key={it.id} className="mt-cb-milestone" data-reveal="card">
            <span className="mt-cb-dot" aria-hidden="true" />
            {it.tag && <p className="mt-cb-milestone-tag">{it.tag}</p>}
            {it.title && <h3 className="mt-cb-card-title">{it.title}</h3>}
            {it.text && <p className="mt-cb-card-text">{it.text}</p>}
          </li>
        ))}
      </ol>
      <BlockButtons block={block} />
    </div>
  );
}

function Downloads({ block }: { block: ResolvedContentBlock }) {
  return (
    <div className="mt-cb-downloads-wrap">
      <BlockHeader block={block} />
      <ul role="list" className="mt-cb-downloads">
        {block.items.map((it: ContentBlockItem) => (
          <li key={it.id} className="mt-cb-download mt-card">
            <span className="mt-cb-icon">
              <FileText className="h-5 w-5" aria-hidden />
            </span>
            <div className="mt-cb-download-body">
              <h3 className="mt-cb-card-title">{it.title}</h3>
              {it.text && <p className="mt-cb-card-text">{it.text}</p>}
            </div>
            {it.tag && <span className="mt-cb-download-tag">{it.tag}</span>}
            {isFileLink(it.href) ? (
              <BlockLink href={it.href} download className="mt-cb-download-btn" ariaLabel={`Download ${it.title}`}>
                <Download className="h-4 w-4" aria-hidden />
                <span>Download</span>
              </BlockLink>
            ) : (
              <BlockLink href={it.href} className="mt-cb-download-btn" ariaLabel={`Open ${it.title}`}>
                <ArrowUpRight className="h-4 w-4" aria-hidden />
                <span>Open</span>
              </BlockLink>
            )}
          </li>
        ))}
      </ul>
      <BlockButtons block={block} />
    </div>
  );
}

/* ---------------------------------------------------------------- */

const FALLBACK_CONTACT: BlockContactInfo = {
  email: "",
  hours: "",
  contactHref: "/contact",
  primaryLabel: "Book a free review",
  primaryHref: "/contact",
};

/** The block's inner markup (no outer section) — null when there is nothing to show. */
export function renderContentBlockBody(block: ResolvedContentBlock, contact: BlockContactInfo): React.ReactNode {
  if (isEmptyContentBlock(block)) return null;
  switch (block.kind) {
    case "feature_grid":
      return <FeatureGrid block={block} />;
    case "process_steps":
      return <ProcessSteps block={block} />;
    case "stats_row":
      return <StatsRow block={block} />;
    case "image_text":
      return <ImageText block={block} />;
    case "logo_strip":
      return <LogoStrip block={block} />;
    case "contact_card":
      return <ContactCard block={block} contact={contact} />;
    case "timeline":
      return <Timeline block={block} />;
    case "downloads":
      return <Downloads block={block} />;
  }
}

/** One content block as a page section (null when empty). */
export function ContentBlockView({
  section,
  contact = FALLBACK_CONTACT,
  withMarkers = false,
}: {
  section: PageSectionBlock;
  contact?: BlockContactInfo;
  /** Adds the section markers (pages that don't wrap sections themselves). */
  withMarkers?: boolean;
}) {
  const block = resolveContentBlock(section);
  if (!block) return null;
  const body = renderContentBlockBody(block, contact);
  if (!body) return null;
  return (
    <section
      {...(withMarkers ? { "data-ve-section-id": section.id, "data-ve-section-type": section.type } : {})}
      data-content-block={block.kind}
      className="mt-cb mt-light-surface bg-canvas"
    >
      <Container>{body}</Container>
    </section>
  );
}

/**
 * The block as an element, or null when it would show nothing — lets section
 * renderers (and the builder's "nothing to show" notice) skip empty blocks.
 */
export function contentBlockOrNull(
  section: PageSectionBlock,
  contact?: BlockContactInfo,
  withMarkers = false
): React.ReactElement | null {
  const block = resolveContentBlock(section);
  if (!block || isEmptyContentBlock(block)) return null;
  return <ContentBlockView key={section.id} section={section} contact={contact} withMarkers={withMarkers} />;
}
