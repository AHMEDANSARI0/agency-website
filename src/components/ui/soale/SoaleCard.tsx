import React from "react";
import { SoaleEyebrow } from "./SoaleEyebrow";
import { NeurosWaveText } from "@/components/animations/NeurosWaveText";

interface SoaleCardProps {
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
 * Neuros rounded-26px architectural card shell.
 */
export function SoaleCard({
  children,
  motionId,
  interactive = false,
  elevated = false,
  reveal = false,
  staggerIndex,
  style,
  className = "",
  as: Tag = "div",
}: SoaleCardProps) {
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
      className={`soale-card ${interactive ? "soale-card-interactive" : ""} ${
        elevated ? "!bg-surface-elevated shadow-elevated" : ""
      } ${className}`}
    >
      {children}
    </Tag>
  );
}

interface SoaleChipProps {
  children: React.ReactNode;
  active?: boolean;
  className?: string;
}

/**
 * Neuros capability / tag pill.
 */
export function SoaleChip({
  children,
  active = false,
  className = "",
}: SoaleChipProps) {
  return (
    <span
      className={`soale-chip ${
        active
          ? "!border-[#e84c54]/40 !bg-[#e84c54]/10 !text-[#c9363e] font-semibold"
          : ""
      } ${className}`}
    >
      {children}
    </span>
  );
}

interface SoaleSectionHeaderProps {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: "left" | "center" | "split";
  action?: React.ReactNode;
  className?: string;
}

/**
 * Neuros editorial section header with automatic baseline wave character reveal on string headings.
 */
export function SoaleSectionHeader({
  eyebrow,
  title,
  description,
  align = "left",
  action,
  className = "",
}: SoaleSectionHeaderProps) {
  const renderedTitle =
    typeof title === "string" ? <NeurosWaveText text={title} /> : title;

  if (align === "split") {
    return (
      <div
        className={`flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end ${className}`}
      >
        <div className="max-w-2xl">
          {eyebrow && <SoaleEyebrow className="mb-4">{eyebrow}</SoaleEyebrow>}
          <h2 data-reveal="heading" className="soale-h2 text-ink-heading">
            {renderedTitle}
          </h2>
          {description && <p className="soale-lead mt-4">{description}</p>}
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
      {eyebrow && <SoaleEyebrow className="mb-4">{eyebrow}</SoaleEyebrow>}
      <h2
        data-reveal="heading"
        className={`soale-h2 text-ink-heading ${
          centered ? "mx-auto" : "soale-measure-title"
        }`}
      >
        {renderedTitle}
      </h2>
      {description && (
        <p className={`soale-lead mt-4 ${centered ? "mx-auto" : ""}`}>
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
