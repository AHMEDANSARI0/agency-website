import React from "react";

export interface WaveTextProps {
  text: string;
  className?: string;
  startIndex?: number;
}

/**
 * Montolab character baseline clip-mask wave reveal.
 * Server-compatible (zero client JS required; driven by `[data-reveal].in`
 * via MotionRuntime's IntersectionObserver). Keeps unbroken sr-only text for screen
 * readers, search engines, and static markup unit tests.
 */
export function WaveText({
  text,
  className = "",
  startIndex = 0,
}: WaveTextProps) {
  const normalized = (text || "").trim();
  if (!normalized) return null;

  const plainForScreenReader = normalized.replace(/\s*\n\s*/g, " ");
  const lines = normalized.split("\n");
  let charCursor = startIndex;

  return (
    <span className={`mt-wave-text ${className}`.trim()}>
      <span className="sr-only">{plainForScreenReader}</span>
      <span aria-hidden="true" className="mt-wave-visual">
        {lines.map((line, lineIdx) => {
          const words = line.trim().split(/\s+/).filter(Boolean);
          return (
            <React.Fragment key={`ln-${lineIdx}`}>
              {lineIdx > 0 ? <br /> : null}
              {words.map((word, wordIdx) => {
                const chars = Array.from(word);
                return (
                  <React.Fragment key={`wd-${lineIdx}-${wordIdx}`}>
                    <span className="mt-wave-word">
                      {chars.map((ch, chIdx) => {
                        const idx = charCursor++;
                        return (
                          <span
                            key={`ch-${lineIdx}-${wordIdx}-${chIdx}`}
                            className="mt-wave-char"
                            style={{ "--char-i": idx } as React.CSSProperties}
                          >
                            {ch}
                          </span>
                        );
                      })}
                    </span>
                    {wordIdx < words.length - 1 ? " " : null}
                  </React.Fragment>
                );
              })}
            </React.Fragment>
          );
        })}
      </span>
    </span>
  );
}
