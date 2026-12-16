import React from "react";
import Link from "next/link";
import "@/styles/home-sections.css";

/** Small shared pieces used by client islands (kept out of the large HomeSections module). */
export function HomeGradientOutlinePill({
  href,
  label,
  tone = "light",
}: {
  href: string;
  label: string;
  tone?: "light" | "dark";
}) {
  return (
    <Link
      href={href}
      className={`mt-grad-pill mt-button mt-button-secondary ${
        tone === "dark" ? "mt-grad-pill-dark mt-button-on-dark" : ""
      }`.trim()}
    >
      <span className="mt-grad-pill-chevron mt-button-own-chev" aria-hidden="true">
        ›
      </span>
      <span>{label}</span>
    </Link>
  );
}
