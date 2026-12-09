import React from "react";
import Link from "next/link";
import { Laptop, Smartphone, Tablet } from "lucide-react";
import type { PageSectionBlock } from "@/types/content";
import { MontolabPixelCutMSvg } from "@/components/ui/BrandMark";
import { nxItems, nxLines, nxText } from "@/features/home-neural/neural-blocks";
import { heroLayoutVars } from "@/features/home-neural/hero-layout";
import { NeuralCountUp } from "@/components/sections/neural/NeuralClientParts";
import { NeuralHeroSlider } from "@/components/sections/neural/NeuralHeroSlider";
import { NxAccent, NxButton, NxChevron, NxEyebrow, NxImg, NxLines } from "@/components/sections/neural/neural-ui";

type BlockProps = { section: PageSectionBlock };
const d = (n: number) => ({ "--nx-d": n }) as React.CSSProperties;

export function NeuralHero({ section }: BlockProps) {
  const defaultLabel = nxText(section, "ctaLabel");
  const defaultHref = nxText(section, "ctaHref", "/services");
  const slides = nxItems(section)
    .filter((s) => s.title.trim() || s.imageUrl)
    .map((s) => ({
      id: s.id,
      title: s.title,
      text: s.text,
      imageUrl: s.imageUrl,
      ctaLabel: s.label || defaultLabel,
      ctaHref: s.href || defaultHref,
    }));
  if (slides.length === 0) {
    slides.push({ id: "fallback", title: section.subtitle || "", text: "", imageUrl: "", ctaLabel: defaultLabel, ctaHref: defaultHref });
  }
  return <NeuralHeroSlider eyebrow={nxText(section, "eyebrow")} slides={slides} layoutVars={heroLayoutVars(section.config)} />;
}

export function NeuralBanner({ section }: BlockProps) {
  const href = nxText(section, "ctaHref", "/services");
  const label = nxText(section, "ctaLabel", "Explore services");
  return (
    <section className="nx-banner" aria-label={label}>
      <div className="nx-banner-media" aria-hidden="true">
        <NxImg src={nxText(section, "imageUrl")} alt="" sizes="100vw" />
      </div>
      <p className="nx-banner-text" data-nx-reveal="" style={d(2)}>
        <NxLines text={section.title} />
      </p>
      <div className="nx-notch nx-banner-notch">
        <Link href={href} className="nx-round-btn mt-button mt-button-primary mt-button-icon" aria-label={label}>
          <NxChevron />
        </Link>
      </div>
    </section>
  );
}

export function NeuralAbout({ section }: BlockProps) {
  const stats = nxItems(section, "stats").filter((s) => s.value.trim());
  const cta = nxText(section, "ctaLabel");
  const body2 = nxText(section, "body2");
  return (
    <section className="nx-section" aria-labelledby={`${section.id}-h`}>
      <div className="nx-container nx-about-grid">
        <div className="nx-about-copy">
          <div data-nx-reveal="">
            <NxEyebrow label={nxText(section, "eyebrow")} />
            <h2 id={`${section.id}-h`} className="nx-h2">
              <NxLines text={section.title} />
            </h2>
          </div>
          <div data-nx-reveal="" style={d(1)}>
            {section.subtitle && <p className="nx-p">{section.subtitle}</p>}
            {body2 && <p className="nx-p">{body2}</p>}
            {cta && <NxButton href={nxText(section, "ctaHref", "/about")}>{cta}</NxButton>}
          </div>
        </div>
        {stats.length > 0 && (
          <div className="nx-stats-col">
            {stats.map((s, i) => (
              <div key={s.id} data-nx-reveal="" style={d(i + 1)}>
                <NeuralCountUp value={s.value} className="nx-outline nx-stat-value" />
                <span className="nx-stat-label">{s.title}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function NeuralStatement({ section }: BlockProps) {
  return (
    <section className="nx-section" style={{ paddingTop: 0 }} aria-label={section.title}>
      <div className="nx-container nx-statement-grid">
        <div className="nx-statement-mark" aria-hidden="true" data-nx-reveal="">
          <MontolabPixelCutMSvg />
        </div>
        <h2 className="nx-display nx-statement-title" data-nx-reveal="" style={d(1)}>
          <NxAccent text={section.title} accent={nxText(section, "accent")} />
        </h2>
      </div>
    </section>
  );
}

function RibbonTrack({ text, accent }: { text: string; accent: string }) {
  const unit = (
    <>
      {Array.from({ length: 4 }, (_, i) => (
        <span key={i} className="nx-ribbon-item">
          {text}
          {accent && <em>/</em>}
          {accent}
          <em>/</em>
        </span>
      ))}
    </>
  );
  return (
    <div className="nx-ribbon-track">
      {unit}
      <span aria-hidden="true" style={{ display: "contents" }}>
        {unit}
      </span>
    </div>
  );
}

export function NeuralRibbons({ section }: BlockProps) {
  const accent = nxText(section, "accent");
  return (
    <section className="nx-ribbons" aria-label={section.title}>
      <div className="nx-ribbon nx-ribbon-dark" aria-hidden="true">
        <RibbonTrack text={section.subtitle || section.title} accent={accent} />
      </div>
      <div className="nx-ribbon nx-ribbon-red" aria-hidden="true">
        <RibbonTrack text={section.title} accent={accent} />
      </div>
      <p className="sr-only">{section.title}</p>
    </section>
  );
}

function PatternCard() {
  return (
    <>
      <span className="nx-card-pattern" aria-hidden="true" />
      <span className="nx-card-devices" aria-hidden="true">
        <Laptop strokeWidth={1.2} style={{ height: 26 }} />
        <Tablet strokeWidth={1.2} />
        <Smartphone strokeWidth={1.2} style={{ height: 18 }} />
      </span>
    </>
  );
}

export function NeuralServices({ section }: BlockProps) {
  const cards = nxItems(section).filter((c) => c.title.trim());
  const stats = nxItems(section, "stats").filter((s) => s.value.trim());
  const watermark = nxText(section, "watermark");
  return (
    <section className="nx-dark nx-on-dark" aria-labelledby={`${section.id}-h`}>
      <div className="nx-container nx-section">
        <div className="nx-dark-head">
          <div data-nx-reveal="">
            <NxEyebrow label={nxText(section, "eyebrow")} />
            <h2 id={`${section.id}-h`} className="nx-h2">
              <NxLines text={section.title} />
            </h2>
          </div>
          {watermark && (
            <span className="nx-watermark" aria-hidden="true" data-nx-reveal="" style={d(1)}>
              {watermark}
              <sup>AI</sup>
            </span>
          )}
        </div>
        {cards.length > 0 && (
          <div className="nx-cards">
            {cards.map((card, i) => (
              <Link key={card.id} href={card.href || "/services"} className="nx-card" data-nx-reveal="" style={d(i)}>
                {card.imageUrl ? (
                  <span className="nx-card-media" aria-hidden="true">
                    <NxImg src={card.imageUrl} alt="" sizes="(min-width: 768px) 30vw, 100vw" />
                  </span>
                ) : (
                  <PatternCard />
                )}
                <h3 className="nx-h3">{card.title}</h3>
                <ul className="nx-card-lines">
                  {nxLines(card.text).map((line, li) => (
                    <li key={li}>{line}</li>
                  ))}
                </ul>
              </Link>
            ))}
          </div>
        )}
        {stats.length > 0 && (
          <div className="nx-dark-stats">
            {stats.map((s, i) => (
              <div key={s.id} className="nx-dark-stat" data-nx-reveal="" style={d(i)}>
                <NeuralCountUp value={s.value} className="nx-outline nx-dark-stat-value" />
                <h3 className="nx-h3">{s.title}</h3>
                {s.text && <p className="nx-p">{s.text}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
