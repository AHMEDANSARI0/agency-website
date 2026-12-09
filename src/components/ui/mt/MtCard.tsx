import React from "react";
import { MtEyebrow } from "./MtEyebrow";
import { WaveText } from "@/components/animations/WaveText";

interface MtCardProps {
  children: React.ReactNode;
  motionId?: string;
  interactive?: boolean;
  elevated?: boolean;
  reveal?: boolean;
  staggerIndex?: number;
  style?: React.CSSProperties;
  className?: string;
  as?: "div" | "article" | "section";
}

/**
 * Montolab rounded-26px architectural card shell.
 */
export function MtCard({
  children,
  motionId,
  interactive = false,
  elevated = false,
  reveal = false,
  staggerIndex,
  style,
  className = "",
  as: Tag = "div",
}: MtCardProps) {
  const mergedStyle =
    typeof staggerIndex === "number"
      ? ({
          "--d": Math.min(staggerIndex % 4, 3),
          "--card-idx": Math.min(staggerIndex % 4, 3),
          ...style,
        } as React.CSSProperties)
      : style;

  return (
    <Tag
      {...(reveal ? { "data-reveal": "card" } : {})}
      data-card-motion-id={motionId}
      data-scroll-card=""
      style={mergedStyle}
      className={`mt-card ${interactive ? "mt-card-interactive" : ""} ${
        elevated ? "!bg-surface-elevated shadow-elevated" : ""
      } ${className}`}
    >
      {children}
    </Tag>
  );
}

interface MtChipProps {
  children: React.ReactNode;
  active?: boolean;
  className?: string;
}

/**
 * Montolab capability / tag pill.
 */
export function MtChip({
  children,
  active = false,
  className = "",
}: MtChipProps) {
  return (
    <span
      className={`mt-chip ${
        active
          ? "!border-[color-mix(in_srgb,var(--mt-color-accent)_40%,transparent)] !bg-[color-mix(in_srgb,var(--mt-color-accent)_10%,transparent)] !text-primary font-semibold"
          : ""
      } ${className}`}
    >
      {children}
    </span>
  );
}

interface MtSectionHeaderProps {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: "left" | "center" | "split";
  action?: React.ReactNode;
  className?: string;
}

/**
 * Montolab editorial section header with automatic baseline wave character reveal on string headings.
 */
export function MtSectionHeader({
  eyebrow,
  title,
  description,
  align = "left",
  action,
  className = "",
}: MtSectionHeaderProps) {
  const renderedTitle =
    typeof title === "string" ? <WaveText text={title} /> : title;

  if (align === "split") {
    return (
      <div
        className={`flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end ${className}`}
      >
        <div className="max-w-2xl">
          {eyebrow && <MtEyebrow className="mb-4">{eyebrow}</MtEyebrow>}
          <h2 data-reveal="heading" className="mt-h2 text-ink-heading">
            {renderedTitle}
          </h2>
          {description && <p className="mt-lead mt-4">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    );
  }

  const centered = align === "center";
  return (
    <div
      className={`${
        centered ? "mx-auto max-w-3xl text-center" : "max-w-2xl"
      } ${className}`}
    >
      {eyebrow && <MtEyebrow className="mb-4">{eyebrow}</MtEyebrow>}
      <h2
        data-reveal="heading"
        className={`mt-h2 text-ink-heading ${
          centered ? "mx-auto" : "mt-measure-title"
        }`}
      >
        {renderedTitle}
      </h2>
      {description && (
        <p className={`mt-lead mt-4 ${centered ? "mx-auto" : ""}`}>
          {description}
        </p>
      )}
      {action && (
        <div className={`mt-6 ${centered ? "flex justify-center" : ""}`}>
          {action}
        </div>
      )}
    </div>
  );
}
