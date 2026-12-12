import React from "react";

/**
 * Phase 32 — the link-preview card (Facebook, WhatsApp, LinkedIn, X, Slack…).
 *
 * ONE component for two renderers:
 *   - deploy time: next/og (satori) draws it to /og/<page>.png  (no Worker CPU at runtime)
 *   - Admin → Brand → Social sharing: the same element tree in the browser (live preview)
 * Satori rules followed here: inline styles only, every element with more than one
 * child is `display: flex`, no CSS classes / hooks / external fonts.
 */

export const SHARE_CARD_SIZE = { width: 1200, height: 630 } as const;
export const SHARE_CARD_FONTS = {
  heading: "Plus Jakarta Sans",
  body: "Inter",
} as const;

export interface ShareCardLogo {
  src: string;
  width: number;
  height: number;
}

export interface ShareCardModel {
  style: "light" | "dark";
  accent: string;
  accentText: string;
  logo: ShareCardLogo | null;
  brandName: string;
  eyebrow: string;
  title: string;
  description: string;
  badge: string | null;
  cta: string | null;
  domain: string;
  /** Large faded brand symbol in the corner (default Montolab "m"). */
  motif: boolean;
}

/* ---------- colour helpers (self-contained so the card can render anywhere) ---------- */

export function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const v = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1];
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}

function luminance([r, g, b]: [number, number, number]): number {
  const ch = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

export function contrastRatio(a: string, b: string): number {
  const ra = hexToRgb(a);
  const rb = hexToRgb(b);
  if (!ra || !rb) return 1;
  const la = luminance(ra);
  const lb = luminance(rb);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function withAlpha(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return `rgba(10, 11, 13, ${alpha})`;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

/** Readable text colour on a filled accent button. */
export function readableTextOn(bg: string): string {
  return contrastRatio(bg, "#FFFFFF") >= contrastRatio(bg, "#0A0B0D") ? "#FFFFFF" : "#0A0B0D";
}

/* ---------- text fitting (satori has no reliable line clamp) ---------- */

export function clampText(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:–—-]+$/, "")}…`;
}

/** Headline size by length: short titles big, long titles still fit in 3 lines. */
export function titleFontSize(title: string): number {
  const n = title.length;
  if (n <= 26) return 76;
  if (n <= 44) return 66;
  if (n <= 66) return 58;
  return 50;
}

export const SHARE_CARD_TEXT_MAX = { eyebrow: 60, title: 90, description: 125, badge: 44, cta: 30 } as const;

const PALETTE = {
  light: {
    bg: "#F7F8FA",
    grid: "rgba(10, 11, 13, 0.045)",
    heading: "#0A0B0D",
    body: "#475569",
    muted: "#64748B",
    pillBg: "#FFFFFF",
    pillBorder: "#D9DEE5",
    divider: "#E2E6EC",
    motif: 0.045,
  },
  dark: {
    bg: "#0A0B0D",
    grid: "rgba(255, 255, 255, 0.05)",
    heading: "#FFFFFF",
    body: "#B4BCC8",
    muted: "#8D96A3",
    pillBg: "rgba(255, 255, 255, 0.06)",
    pillBorder: "rgba(255, 255, 255, 0.16)",
    divider: "rgba(255, 255, 255, 0.12)",
    motif: 0.08,
  },
} as const;

/** Montolab "m" symbol (public/logo-symbol.svg, viewBox 0 0 64 52). */
const SYMBOL_PATH =
  "M 0.5 14.2 H 11.5 V 5.82 A 18.5 18.5 0 0 1 32.3 9.34 A 18.5 18.5 0 0 1 63.8 22.5 V 49.5 H 53.3 V 22.5 C 53.3 16.8 49.9 14.2 45.3 14.2 C 40.7 14.2 37.3 16.8 37.3 22.5 V 49.5 H 27.3 V 22.5 C 27.3 16.8 23.9 14.2 19.1 14.2 C 13.7 14.2 11.5 15.8 11.5 20.8 V 49.5 H 0.5 Z";

export function ShareCard({ model }: { model: ShareCardModel }) {
  const p = PALETTE[model.style];
  const accent = hexToRgb(model.accent) ? model.accent : p.heading;
  // Eyebrow / dots use the accent only when it is visible on the card background.
  const accentOnBg = contrastRatio(accent, p.bg) >= 2.6 ? accent : p.heading;
  const ctaBorder = contrastRatio(accent, p.bg) < 1.6 ? p.pillBorder : accent;
  const eyebrow = clampText(model.eyebrow, SHARE_CARD_TEXT_MAX.eyebrow);
  const title = clampText(model.title, SHARE_CARD_TEXT_MAX.title);
  const description = clampText(model.description, SHARE_CARD_TEXT_MAX.description);
  const badge = model.badge ? clampText(model.badge, SHARE_CARD_TEXT_MAX.badge) : "";
  const cta = model.cta ? clampText(model.cta, SHARE_CARD_TEXT_MAX.cta) : "";
  const size = titleFontSize(title);

  return (
    <div
      style={{
        width: SHARE_CARD_SIZE.width,
        height: SHARE_CARD_SIZE.height,
        position: "relative",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "60px 80px 52px 80px",
        overflow: "hidden",
        backgroundColor: p.bg,
        backgroundImage: `linear-gradient(${p.grid} 1px, transparent 1px), linear-gradient(90deg, ${p.grid} 1px, transparent 1px)`,
        backgroundSize: "48px 48px",
        color: p.heading,
        fontFamily: SHARE_CARD_FONTS.body,
        boxSizing: "border-box",
      }}
    >
      {/* soft accent glow */}
      <div
        style={{
          position: "absolute",
          top: -260,
          right: -200,
          width: 720,
          height: 720,
          borderRadius: 9999,
          backgroundImage: `radial-gradient(circle, ${withAlpha(accent, model.style === "dark" ? 0.28 : 0.16)} 0%, ${withAlpha(accent, 0)} 68%)`,
          display: "flex",
        }}
      />
      {model.motif ? (
        <svg
          width="400"
          height="325"
          viewBox="0 0 64 52"
          style={{ position: "absolute", right: -40, top: 150, opacity: p.motif }}
        >
          <path d={SYMBOL_PATH} fill={accentOnBg} />
        </svg>
      ) : null}
      {/* accent strip */}
      <div style={{ position: "absolute", top: 0, left: 0, width: SHARE_CARD_SIZE.width, height: 10, backgroundColor: accent, display: "flex" }} />

      {/* top: logo + badge */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
        {model.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={model.logo.src} width={model.logo.width} height={model.logo.height} alt="" style={{ width: model.logo.width, height: model.logo.height }} />
        ) : (
          <div style={{ display: "flex", fontFamily: SHARE_CARD_FONTS.heading, fontWeight: 800, fontSize: 44, letterSpacing: -1.5, color: p.heading }}>
            {model.brandName.toLowerCase()}
          </div>
        )}
        {badge ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 20px",
              borderRadius: 999,
              backgroundColor: p.pillBg,
              border: `1.5px solid ${p.pillBorder}`,
              fontSize: 17,
              fontWeight: 500,
              letterSpacing: 1.6,
              textTransform: "uppercase",
              color: p.heading,
            }}
          >
            <div style={{ display: "flex", width: 9, height: 9, borderRadius: 9, backgroundColor: accentOnBg, marginRight: 12 }} />
            {badge}
          </div>
        ) : null}
      </div>

      {/* middle: eyebrow, title, description */}
      <div style={{ display: "flex", flexDirection: "column", width: 1000 }}>
        {eyebrow ? (
          <div style={{ display: "flex", alignItems: "center", marginBottom: 20 }}>
            <div style={{ display: "flex", width: 34, height: 4, borderRadius: 4, backgroundColor: accentOnBg, marginRight: 16 }} />
            <div
              style={{
                display: "flex",
                fontFamily: SHARE_CARD_FONTS.heading,
                fontWeight: 700,
                fontSize: 20,
                letterSpacing: 2.6,
                textTransform: "uppercase",
                color: accentOnBg,
              }}
            >
              {eyebrow}
            </div>
          </div>
        ) : null}
        <div
          style={{
            display: "flex",
            fontFamily: SHARE_CARD_FONTS.heading,
            fontWeight: 800,
            fontSize: size,
            lineHeight: 1.08,
            letterSpacing: size * -0.032,
            color: p.heading,
          }}
        >
          {title}
        </div>
        {description ? (
          <div style={{ display: "flex", marginTop: 22, fontSize: 25, lineHeight: 1.42, color: p.body, width: 900 }}>
            {description}
          </div>
        ) : null}
      </div>

      {/* bottom: domain + CTA */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          paddingTop: 26,
          borderTop: `1.5px solid ${p.divider}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", fontSize: 23, fontWeight: 500, color: p.heading }}>
          <div style={{ display: "flex", width: 12, height: 12, borderRadius: 3, backgroundColor: accentOnBg, marginRight: 14 }} />
          {model.domain}
        </div>
        {cta ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "14px 28px",
              borderRadius: 999,
              backgroundColor: accent,
              border: `1.5px solid ${ctaBorder}`,
              color: model.accentText,
              fontFamily: SHARE_CARD_FONTS.heading,
              fontWeight: 700,
              fontSize: 22,
            }}
          >
            {cta}
            <svg width="20" height="20" viewBox="0 0 24 24" style={{ marginLeft: 12 }}>
              <path d="M4 12h15M13 5l7 7-7 7" fill="none" stroke={model.accentText} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        ) : null}
      </div>
    </div>
  );
}
