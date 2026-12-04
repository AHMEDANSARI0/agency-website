import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export type MtButtonVariant = "primary" | "secondary" | "surface" | "outline";
export type MtButtonSize = "md" | "sm";

interface BaseMtArrowButtonProps {
  children: React.ReactNode;
  variant?: MtButtonVariant;
  size?: MtButtonSize;
  iconOnly?: boolean;
  ariaLabel?: string;
  className?: string;
}

interface LinkMtArrowButtonProps extends BaseMtArrowButtonProps {
  href: string;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
}

interface ActionMtArrowButtonProps extends BaseMtArrowButtonProps {
  href?: undefined;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
}

export type MtArrowButtonProps =
  | LinkMtArrowButtonProps
  | ActionMtArrowButtonProps;

const LABEL_VARIANTS: Record<MtButtonVariant, string> = {
  primary:
    "border border-transparent bg-[var(--mt-btn-primary-bg,var(--mt-color-primary))] text-primary-foreground shadow-sm group-hover:bg-primary-hover",
  secondary:
    "border border-transparent bg-secondary text-secondary-foreground shadow-sm group-hover:opacity-95",
  surface:
    "border border-line bg-surface-card text-ink-heading shadow-sm group-hover:border-primary/40",
  outline:
    "border border-line-strong bg-transparent text-ink-heading group-hover:border-primary group-hover:bg-accent-subtle/60",
};

const BOX_VARIANTS: Record<MtButtonVariant, string> = {
  primary:
    "border border-transparent bg-[var(--mt-btn-primary-bg,var(--mt-color-primary))] text-primary-foreground shadow-sm group-hover:bg-primary-hover",
  secondary:
    "border border-transparent bg-secondary text-secondary-foreground shadow-sm group-hover:opacity-95",
  surface:
    "border border-line bg-surface-card text-ink-heading shadow-sm group-hover:border-primary/40 group-hover:text-primary",
  outline:
    "border border-line-strong bg-transparent text-ink-heading group-hover:border-primary group-hover:bg-accent-subtle/60 group-hover:text-primary",
};

/**
 * Signature Montolab Dual-Capsule CTA:
 * - 17px (`1.0625rem`) rounded label capsule + 45x45px rounded icon box (`overflow: hidden`)
 * - Twin diagonal arrows glide smoothly across on hover/focus via pure GPU translate3d.
 */
export function MtArrowButton(props: MtArrowButtonProps) {
  const {
    children,
    variant = "primary",
    size = "md",
    iconOnly = false,
    ariaLabel,
    className = "",
  } = props;

  const sizeLabelClass =
    size === "sm"
      ? "!px-4 !py-2.5 !text-[0.84rem]"
      : "px-6 py-3.5 text-[0.94rem]";
  const sizeBoxClass = size === "sm" ? "!h-11 !w-11" : "h-[45px] w-[45px]";
  const responsiveSizeClass =
    size === "md" ? "mt-arrow-btn-md" : "mt-arrow-btn-sm";

  const inner = (
    <>
      {!iconOnly && (
        <span
          className={`mt-arrow-label ${sizeLabelClass} ${LABEL_VARIANTS[variant]}`}
        >
          {children}
        </span>
      )}
      <span
        aria-hidden="true"
        className={`mt-arrow-box ${sizeBoxClass} ${BOX_VARIANTS[variant]}`}
      >
        <ArrowUpRight className="mt-arrow-icon-primary h-4 w-4" />
        <ArrowUpRight className="mt-arrow-icon-secondary h-4 w-4" />
      </span>
    </>
  );

  if (typeof props.href === "string") {
    return (
      <Link
        href={props.href}
        onClick={props.onClick}
        aria-label={ariaLabel}
        className={`group mt-arrow-btn ${responsiveSizeClass} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mt-ring-focus)] ${className}`}
      >
        {inner}
      </Link>
    );
  }

  return (
    <button
      type={props.type ?? "button"}
      disabled={props.disabled}
      onClick={props.onClick}
      aria-label={ariaLabel}
      className={`group mt-arrow-btn ${responsiveSizeClass} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mt-ring-focus)] disabled:pointer-events-none disabled:opacity-55 ${className}`}
    >
      {inner}
    </button>
  );
}
