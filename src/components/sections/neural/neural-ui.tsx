import React from "react";
import Image from "next/image";
import Link from "next/link";
import { nxLines } from "@/features/home-neural/neural-blocks";

/** Local images go through next/image; uploaded (https) images stay plain. */
export function NxImg({
  src,
  alt,
  sizes,
  priority = false,
}: {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
}) {
  if (!src) return null;
  if (src.startsWith("/")) {
    return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
    />
  );
}

export function NxChevron({ className, dir = "right" }: { className?: string; dir?: "right" | "left" | "up" }) {
  const d = dir === "left" ? "M10 3 5 8l5 5" : dir === "up" ? "M3 10l5-5 5 5" : "M6 3l5 5-5 5";
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Pill button: "› Label" — colours + hover from the global button settings; the chevron swaps on hover. */
export function NxButton({
  href,
  children,
  tone = "outline",
  small = false,
  className = "",
}: {
  href: string;
  children: React.ReactNode;
  tone?: "outline" | "red" | "dark";
  small?: boolean;
  className?: string;
}) {
  // Phase 25: outline = global Secondary button, red/dark = global Primary button.
  const type = tone === "outline" ? "secondary" : "primary";
  const cls = `nx-btn nx-btn-${tone} mt-button mt-button-${type}${small ? " nx-btn-sm" : ""} ${className}`.trim();
  const inner = (
    <>
      <NxChevron className="nx-btn-chev nx-btn-chev-start" />
      <span className="nx-btn-label">{children}</span>
      <NxChevron className="nx-btn-chev nx-btn-chev-end" />
    </>
  );
  return (
    <Link href={href || "/contact"} className={cls}>
      {inner}
    </Link>
  );
}

type WaveSeg = { text: string; accent?: boolean };

const ACCENT_STOPS: Array<[number, number, number]> = [
  [242, 86, 79],
  [210, 77, 154],
  [139, 92, 246],
];

/** Coral → pink → purple, sampled per letter (no background-clip: stays crisp while letters move). */
function accentColor(t: number): string {
  const x = Math.min(1, Math.max(0, t)) * (ACCENT_STOPS.length - 1);
  const i = Math.min(ACCENT_STOPS.length - 2, Math.floor(x));
  const f = x - i;
  const [r, g, b] = ACCENT_STOPS[i].map((v, k) => Math.round(v + (ACCENT_STOPS[i + 1][k] - v) * f));
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Phase 20 — the footer's letter wave on every neural heading. Same markup as
 * WaveText (mt-wave-text / mt-wave-word / mt-wave-char + --char-i) so one
 * admin setting (Theme → Heading text animation) drives the whole site.
 * One animated span per word (delay = running letter offset); accent words get
 * a per-word gradient through --nx-a1/--nx-a2. Screen readers and search
 * engines get the plain sentence.
 */
function NxWave({ segments }: { segments: WaveSeg[] }) {
  const plain = segments.map((s) => s.text).join("").replace(/\s*\n\s*/g, " ").replace(/\s+/g, " ").trim();
  if (!plain) return null;
  const accentTotal = segments.filter((s) => s.accent).reduce((n, s) => n + s.text.replace(/\s/g, "").length, 0);
  let charIndex = 0;
  let accentIndex = 0;
  const out: React.ReactNode[] = [];
  segments.forEach((seg, si) => {
    seg.text.split(/(\n|[ \t]+)/).forEach((token, ti) => {
      const key = `${si}-${ti}`;
      if (!token) return;
      if (token === "\n") return void out.push(<br key={key} />);
      if (!token.trim()) return void out.push(" ");
      out.push(
        <span key={key} className={seg.accent ? "mt-wave-word nx-gradient-text" : "mt-wave-word"}>
          {(() => {
            const len = Array.from(token).length;
            const style: React.CSSProperties & Record<string, string | number> = { "--char-i": charIndex };
            charIndex += len;
            if (seg.accent) {
              const at = (i: number) => accentColor(accentTotal > 1 ? i / (accentTotal - 1) : 0);
              style["--nx-a1"] = at(accentIndex);
              style["--nx-a2"] = at(accentIndex + len - 1);
              accentIndex += len;
            }
            return (
              <span className={seg.accent ? "mt-wave-char nx-wave-accent" : "mt-wave-char"} style={style}>
                {token}
              </span>
            );
          })()}
        </span>
      );
    });
  });
  return (
    <span className="mt-wave-text">
      <span className="sr-only">{plain}</span>
      <span aria-hidden="true" className="mt-wave-visual">
        {out}
      </span>
    </span>
  );
}

/** Heading text where the editor's line breaks become <br />, animated letter by letter. */
export function NxLines({ text }: { text: string }) {
  return <NxWave segments={[{ text: nxLines(text).join("\n") }]} />;
}

/** "/ label /" eyebrow used above every heading. */
export function NxEyebrow({ label }: { label: string }) {
  if (!label.trim()) return null;
  return <p className="nx-eyebrow">/ {label.trim()} /</p>;
}

/** Heading where one phrase is painted with the brand gradient. */
export function NxAccent({ text, accent }: { text: string; accent: string }) {
  const phrase = accent.trim();
  const at = phrase ? text.indexOf(phrase) : -1;
  if (at < 0) return <NxLines text={text} />;
  return (
    <NxWave
      segments={[
        { text: text.slice(0, at).replace(/\r/g, "") },
        { text: phrase, accent: true },
        { text: text.slice(at + phrase.length).replace(/\r/g, "") },
      ]}
    />
  );
}
