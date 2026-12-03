import React from "react";

interface SoaleEyebrowProps {
  children: React.ReactNode;
  className?: string;
  showStar?: boolean;
}

/**
 * Neuros-aligned editorial slash / diamond eyebrow pill.
 * Preserves `SoaleEyebrow` export & `soale-eyebrow` class for backward test compatibility.
 */
export function SoaleEyebrow({
  children,
  className = "",
  showStar = true,
}: SoaleEyebrowProps) {
  return (
    <div className={`neuros-eyebrow-pill ${className}`.trim()}>
      {showStar && (
        <span
          aria-hidden="true"
          className="inline-block h-2 w-2 shrink-0 rounded-full bg-[#e84c54]"
        />
      )}
      <span className="soale-eyebrow !text-ink-heading">{children}</span>
    </div>
  );
}
