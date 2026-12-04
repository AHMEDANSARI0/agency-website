import React from "react";

interface MtEyebrowProps {
  children: React.ReactNode;
  className?: string;
  showStar?: boolean;
}

/**
 * Montolab-aligned editorial slash / diamond eyebrow pill.
 * Preserves `MtEyebrow` export & `mt-eyebrow` class for backward test compatibility.
 */
export function MtEyebrow({
  children,
  className = "",
  showStar = true,
}: MtEyebrowProps) {
  return (
    <div className={`mt-eyebrow-pill ${className}`.trim()}>
      {showStar && (
        <span
          aria-hidden="true"
          className="inline-block h-2 w-2 shrink-0 rounded-full bg-[#e84c54]"
        />
      )}
      <span className="mt-eyebrow !text-ink-heading">{children}</span>
    </div>
  );
}
