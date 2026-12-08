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

/** Pill button: "› Label" that fills red and swaps the chevron on hover. */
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
  const cls = `nx-btn nx-btn-${tone}${small ? " nx-btn-sm" : ""} ${className}`.trim();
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

/**
 * Splits one line of heading text into word spans. The runtime measures which
 * visual line every word lands on (`--nx-l`) so headings rise line by line,
 * bottom to top, exactly like the reference. Plain text stays readable without JS.
 */
function NxWords({ text, className = "nx-w" }: { text: string; className?: string }) {
  const parts = text.split(/(\s+)/);
  return (
    <>
      {parts.map((part, i) =>
        part.trim() ? (
          <span key={i} className={className}>
            {part}
          </span>
        ) : part ? (
          <React.Fragment key={i}> </React.Fragment>
        ) : null
      )}
    </>
  );
}

/** Heading text where the editor's line breaks become <br />. */
export function NxLines({ text }: { text: string }) {
  const lines = nxLines(text);
  return (
    <>
      {lines.map((line, i) => (
        <React.Fragment key={i}>
          {i > 0 && <br />}
          <NxWords text={line} />
        </React.Fragment>
      ))}
    </>
  );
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
    <>
      <NxRaw text={text.slice(0, at)} />
      <NxWords text={phrase} className="nx-w nx-gradient-text" />
      <NxRaw text={text.slice(at + phrase.length)} />
    </>
  );
}

/** Keeps spaces around an accent phrase; only line breaks become <br />. */
function NxRaw({ text }: { text: string }) {
  return (
    <>
      {text.split(/\r?\n/).map((part, i) => (
        <React.Fragment key={i}>
          {i > 0 && <br />}
          <NxWords text={part} />
        </React.Fragment>
      ))}
    </>
  );
}
