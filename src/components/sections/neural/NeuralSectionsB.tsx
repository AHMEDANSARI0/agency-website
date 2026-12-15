import React from "react";
import Link from "next/link";
import {
  BarChart3,
  Bird,
  Droplet,
  Expand,
  Image as ImageIcon,
  Languages,
  Layers,
  Link2,
  ShieldCheck,
  SquarePen,
  Type,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { PageSectionBlock } from "@/types/content";
import { nxItems, nxLines, nxText } from "@/features/home-neural/neural-blocks";
import { NeuralContactForm } from "@/components/sections/neural/NeuralContactForm";
import { NeuralCountUp, NeuralTestimonialSlider, type NeuralQuote } from "@/components/sections/neural/NeuralClientParts";
import { NxButton, NxEyebrow, NxImg, NxLines } from "@/components/sections/neural/neural-ui";

export interface NeuralCaseCard {
  id: string;
  title: string;
  href: string;
  tags: string[];
  date: string;
  imageUrl: string;
}

export interface NeuralHomeData {
  contactEmail: string;
  supportHours: string;
  caseStudies: NeuralCaseCard[];
  /** Only published, authorised and verified testimonials (never editor text). */
  testimonials: NeuralQuote[];
  /** Phase 39: detail links of every published case study (fallback cards may only point here). */
  caseStudyHrefs?: string[];
  /** Phase 39: settings-driven location line for {{location}} (blank = the line is hidden). */
  location?: string;
}

type BlockProps = { section: PageSectionBlock };
const d = (n: number) => ({ "--nx-d": n }) as React.CSSProperties;

function Heading({ section, className = "nx-h2" }: BlockProps & { className?: string }) {
  return (
    <div data-nx-reveal="">
      <NxEyebrow label={nxText(section, "eyebrow")} />
      <h2 id={`${section.id}-h`} className={className}>
        <NxLines text={section.title} />
      </h2>
    </div>
  );
}

export function NeuralGallery({ section }: BlockProps) {
  const items = nxItems(section).filter((i) => i.imageUrl).slice(0, 3);
  if (items.length === 0) return null;
  return (
    <section className="nx-gallery" aria-label={section.title}>
      {items.map((item, i) => {
        const body = (
          <>
            <NxImg src={item.imageUrl} alt={item.title} sizes={i === 2 ? "(min-width: 768px) 64vw, 100vw" : "(min-width: 768px) 32vw, 100vw"} />
            {item.title && <span className="nx-notch nx-gallery-label">{item.title}</span>}
          </>
        );
        return item.href ? (
          <Link key={item.id} href={item.href} className="nx-gallery-item" data-nx-reveal="" style={d(i)}>
            {body}
          </Link>
        ) : (
          <div key={item.id} className="nx-gallery-item" tabIndex={0} data-nx-reveal="" style={d(i)}>
            {body}
          </div>
        );
      })}
    </section>
  );
}

const FEATURE_ICONS: Record<string, LucideIcon> = {
  image: ImageIcon,
  style: Bird,
  zoom: Expand,
  drop: Droplet,
  text: Type,
  layers: Layers,
  edit: SquarePen,
  translate: Languages,
  bolt: Zap,
  shield: ShieldCheck,
  chart: BarChart3,
  link: Link2,
};

export function NeuralFeatures({ section }: BlockProps) {
  const items = nxItems(section).filter((i) => i.title.trim());
  return (
    <section className="nx-section" aria-labelledby={`${section.id}-h`}>
      <div className="nx-container">
        <Heading section={section} />
        <div className="nx-features">
          {items.map((item, i) => {
            const Icon = FEATURE_ICONS[item.tag.trim().toLowerCase()] ?? ImageIcon;
            return (
              <div key={item.id} className="nx-feature" data-nx-reveal="" style={d(i % 4)}>
                <h3 className="nx-h3">{item.title}</h3>
                {item.text && <p className="nx-p">{item.text}</p>}
                <span className="nx-feature-icon" aria-hidden="true">
                  <Icon strokeWidth={1.4} />
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function TopoArt({ className }: { className: string }) {
  const lines = Array.from({ length: 11 }, (_, i) => {
    const o = i * 7;
    return `M${-10 + o * 0.4} 230 C ${20 + o} ${170 - o * 0.6}, ${60 + o * 0.8} ${150 - o}, ${95 + o * 0.6} ${120 - o * 0.4} S ${150 + o * 0.5} ${60 + o * 0.3}, ${190 + o * 0.2} ${30 + o}`;
  });
  return (
    <svg viewBox="0 0 230 230" className={className} fill="none" stroke="currentColor" strokeWidth="0.8" aria-hidden="true">
      {lines.map((dPath, i) => (
        <path key={i} d={dPath} />
      ))}
    </svg>
  );
}

export function NeuralPricing({ section }: BlockProps) {
  const plans = nxItems(section).filter((p) => p.title.trim());
  return (
    <section className="nx-section" style={{ paddingTop: 0 }} aria-labelledby={`${section.id}-h`}>
      <div className="nx-container nx-pricing-grid">
        <div data-nx-reveal="">
          <NxEyebrow label={nxText(section, "eyebrow")} />
          <h2 id={`${section.id}-h`} className="nx-h2 nx-pricing-title">
            <NxLines text={section.title} />
            {section.subtitle && (
              <>
                <br />
                <NxLines text={section.subtitle} />
              </>
            )}
          </h2>
        </div>
        <div className="nx-plans">
          {plans.map((plan, i) => {
            const popular = i === 1;
            return (
              <article key={plan.id} className={`nx-plan${popular ? " nx-plan-popular" : ""}`} data-nx-reveal="" style={d(i)}>
                {popular && <span className="nx-notch nx-plan-tab">Popular</span>}
                {popular && <TopoArt className="nx-plan-art" />}
                <div>
                  <h3 className="nx-plan-name">{plan.title}</h3>
                  {plan.label && <p className="nx-plan-sub">{plan.label}</p>}
                </div>
                <ul className="nx-plan-list">
                  {nxLines(plan.text).map((line, li) => (
                    <li key={li}>{line}</li>
                  ))}
                </ul>
                <div className="nx-plan-price">
                  <span className="nx-plan-amount">
                    {plan.value}
                    {plan.tag && <small>{plan.tag}</small>}
                  </span>
                  <NxButton href={plan.href || "/contact?intent=call"} tone={popular ? "dark" : "outline"} small>
                    Get started
                  </NxButton>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** Editor-only note for a block that is hidden on the live site (never rendered publicly). */
function EditorNote({ text }: { text: string }) {
  return (
    <p className="nx-container" style={{ padding: "18px 0", fontSize: 13, opacity: 0.7 }} data-editor-note="">
      {text}
    </p>
  );
}

/**
 * Phase 39 (honest proof): only published + authorised + verified testimonials.
 * With none, the whole section (heading, counter, image) is not rendered at all.
 */
export function NeuralTestimonials({ section, data, preview = false }: BlockProps & { data: NeuralHomeData; preview?: boolean }) {
  const quotes = data.testimonials;
  if (quotes.length === 0) {
    return preview ? <EditorNote text="Testimonials are hidden on the live site until a published, authorised and verified testimonial exists (Admin → Content → Testimonials)." /> : null;
  }
  const counter = nxItems(section, "stats")[0];
  return (
    <section className="nx-testi" aria-labelledby={`${section.id}-h`}>
      <div className="nx-testi-bg" aria-hidden="true">
        <NxImg src={nxText(section, "imageUrl")} alt="" sizes="100vw" />
      </div>
      <div className="nx-testi-grid">
        <div className="nx-testi-card">
          <NeuralTestimonialSlider quotes={quotes} />
        </div>
        <div className="nx-testi-side">
          <div data-nx-reveal="">
            <NxEyebrow label={nxText(section, "eyebrow")} />
            <h2 id={`${section.id}-h`} className="nx-h2">
              <NxLines text={section.title} />
            </h2>
          </div>
          {counter?.value && (
            <div data-nx-reveal="" style={d(1)}>
              <NeuralCountUp value={counter.value} className="nx-outline-white nx-testi-count" />
              <p className="nx-testi-count-label">{counter.title}</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function WaveArt() {
  return (
    <svg viewBox="0 0 700 520" className="nx-cases-waves" fill="none" stroke="currentColor" strokeWidth="0.7" aria-hidden="true">
      {Array.from({ length: 34 }, (_, i) => (
        <path key={i} d={`M ${120 + i * 6} 520 C ${150 + i * 5} ${330 - i * 4}, ${300 + i * 3} ${190 - i * 3}, ${720} ${40 + i * 9}`} />
      ))}
    </svg>
  );
}

function formatDate(iso: string): { top: string; day: string } | null {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return null;
  const month = date.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
  return { top: `${month} / ${String(date.getUTCFullYear()).slice(2)}`, day: String(date.getUTCDate()).padStart(2, "0") };
}

export function NeuralCases({ section, data, preview = false }: BlockProps & { data: NeuralHomeData; preview?: boolean }) {
  const items = nxItems(section);
  const live: NeuralCaseCard[] = data.caseStudies.slice(0, 2).map((c, i) => ({ ...c, imageUrl: items[i]?.imageUrl || c.imageUrl }));
  // Phase 39: an editable card may only link to a real, published case-study page;
  // cards pointing at the generic list (or anything unpublished) are not shown.
  const realHrefs = new Set([...(data.caseStudyHrefs ?? []), ...data.caseStudies.map((c) => c.href)]);
  const usedHrefs = new Set(live.map((c) => c.href));
  const fallback: NeuralCaseCard[] = items
    .filter((i) => i.title.trim() && realHrefs.has(i.href.trim()) && !usedHrefs.has(i.href.trim()))
    .map((i) => ({
      id: i.id,
      title: i.title,
      href: i.href.trim(),
      tags: i.tag.split(",").map((t) => t.trim()).filter(Boolean),
      date: "",
      imageUrl: i.imageUrl,
    }));
  const cards: NeuralCaseCard[] = [...live, ...fallback].slice(0, 2);
  if (cards.length === 0) {
    return preview ? <EditorNote text="Case studies are hidden on the live site until a case study is published." /> : null;
  }
  const cta = nxText(section, "ctaLabel");
  return (
    <section className="nx-cases" aria-labelledby={`${section.id}-h`}>
      <WaveArt />
      <div className="nx-container nx-section">
        <div className="nx-cases-head">
          <Heading section={section} />
          {cta && (
            <div data-nx-reveal="" style={d(1)}>
              <NxButton href={nxText(section, "ctaHref", "/case-studies")} tone="red" small>
                {cta}
              </NxButton>
            </div>
          )}
        </div>
        <div className="nx-case-grid">
          {cards.map((card, i) => {
            const date = formatDate(card.date);
            return (
              <article key={card.id} className="nx-case" data-nx-reveal="" style={d(i)}>
                <div className="nx-case-tags">
                  {card.tags.slice(0, 3).map((tag) => (
                    <Link key={tag} href="/case-studies" className="nx-case-tag">
                      {tag}
                    </Link>
                  ))}
                </div>
                {date && (
                  <span className="nx-case-date">
                    <small>{date.top}</small>
                    <strong>{date.day}</strong>
                  </span>
                )}
                <h3 className="nx-case-title">
                  <Link href={card.href}>{card.title}</Link>
                </h3>
                <Link href={card.href} className="nx-case-media" tabIndex={-1} aria-hidden="true">
                  <NxImg src={card.imageUrl} alt="" sizes="(min-width: 768px) 40vw, 100vw" />
                </Link>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function NeuralPartners({ section }: BlockProps) {
  const logos = nxItems(section).filter((l) => l.title.trim() || l.imageUrl);
  return (
    <section className="nx-section" aria-labelledby={`${section.id}-h`}>
      <div className="nx-container">
        <Heading section={section} />
        <div className="nx-logos">
          {logos.map((logo, i) => {
            const inner = logo.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo.imageUrl} alt={logo.title} loading="lazy" decoding="async" />
            ) : (
              <>
                <span className="nx-logo-name">{logo.title}</span>
                {logo.label && <span className="nx-logo-sub">{logo.label}</span>}
              </>
            );
            return logo.href ? (
              <a key={logo.id} href={logo.href} className="nx-logo" target="_blank" rel="noopener noreferrer" data-nx-reveal="" style={d(i % 6)}>
                {inner}
              </a>
            ) : (
              <div key={logo.id} className="nx-logo" data-nx-reveal="" style={d(i % 6)}>
                {inner}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function fillTokens(text: string, data: NeuralHomeData): string {
  return text
    .replace(/\{\{email\}\}/g, data.contactEmail)
    .replace(/\{\{hours\}\}/g, data.supportHours)
    .replace(/\{\{location\}\}/g, data.location ?? "");
}

export function NeuralContact({ section, data }: BlockProps & { data: NeuralHomeData }) {
  const info = nxItems(section)
    .filter((i) => i.title.trim())
    .map((i) => ({ ...i, lines: nxLines(fillTokens(i.text, data)).filter((l) => !l.includes("{{")) }))
    .filter((i) => i.lines.length > 0);
  return (
    <section className="nx-dark nx-on-dark nx-contact" aria-labelledby={`${section.id}-h`}>
      <div className="nx-container nx-section nx-contact-grid">
        <div>
          <Heading section={section} />
          {section.subtitle && (
            <p className="nx-p" data-nx-reveal="" style={d(1)}>
              {section.subtitle}
            </p>
          )}
          {info.length > 0 && (
            <div className="nx-contact-info" data-nx-reveal="" style={d(2)}>
              {info.map((item) => (
                <div key={item.id}>
                  <h3>{item.title}</h3>
                  <p>
                    {item.lines.map((line, li) => {
                      const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(line);
                      const href = li === 0 && item.href ? item.href : isEmail ? `mailto:${line}` : "";
                      return (
                        <React.Fragment key={li}>
                          {li > 0 && <br />}
                          {href ? <a href={href}>{line}</a> : line}
                        </React.Fragment>
                      );
                    })}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
        <div data-nx-reveal="" style={d(1)}>
          <NeuralContactForm title={nxText(section, "accent", "Get in Touch")} text={nxText(section, "body2")} />
        </div>
      </div>
    </section>
  );
}
