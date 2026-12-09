import React from "react";
import Link from "next/link";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "subtle";
export type ButtonSize = "sm" | "md" | "lg";

/**
 * Phase 25: buttons use the two global button types from Admin → Theme → Buttons
 * (`src/styles/mt-buttons.css`) — same colours and the same hover everywhere.
 * "ghost" stays a plain text control.
 */
const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "mt-button mt-button-primary",
  secondary: "mt-button mt-button-primary",
  outline: "mt-button mt-button-secondary",
  subtle: "mt-button mt-button-secondary",
  ghost:
    "text-ink-body transition-colors hover:bg-surface-muted hover:text-ink-heading",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "px-4 py-2 text-xs sm:text-sm",
  md: "px-5 py-2.5 text-sm",
  lg: "px-6 py-3.5 text-[0.94rem]",
};

interface SharedProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: React.ReactNode;
}

type ButtonAsButton = SharedProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof SharedProps> & {
    href?: undefined;
  };

type ButtonAsLink = SharedProps & {
  href: string;
  target?: string;
  rel?: string;
  onClick?: () => void;
};

export function Button(props: ButtonAsButton | ButtonAsLink) {
  const { variant = "primary", size = "md", className = "", children } = props;

  const base =
    "inline-flex items-center justify-center gap-2 rounded-full font-medium tracking-[-0.01em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mt-ring-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none";

  const combined = `${base} ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`;

  if ("href" in props && typeof props.href === "string") {
    return (
      <Link
        href={props.href}
        target={props.target}
        rel={props.rel}
        onClick={props.onClick}
        className={combined}
      >
        {children}
      </Link>
    );
  }

  const {
    variant: _v,
    size: _s,
    className: _c,
    children: _ch,
    ...buttonRest
  } = props as ButtonAsButton;
  void _v;
  void _s;
  void _c;
  void _ch;

  return (
    <button {...buttonRest} className={combined}>
      {children}
    </button>
  );
}
