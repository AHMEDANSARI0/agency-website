import React from "react";
import Link from "next/link";
import type { PartnerMarkItem } from "@/features/home/home-defaults";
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

export function HomePartnerRow({
  partners,
  className = "",
}: {
  partners: PartnerMarkItem[];
  className?: string;
}) {
  if (!partners.length) return null;

  return (
    <div
      aria-label="Supported workflow integration layers"
      className={`mt-partner-row ${className}`.trim()}
    >
      {partners.map((partner, index) => {
        const styleKind =
          partner.iconStyle ||
          (index === 2
            ? "nodes"
            : index === 5
              ? "seal"
              : partner.badge
                ? "pipeline"
                : "wordmark");

        return (
          <div key={partner.id} className="mt-partner-item">
            {partner.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={partner.logoUrl}
                alt={partner.name}
                width={120}
                height={36}
                loading="lazy"
                decoding="async"
                className="h-9 w-auto object-contain opacity-70 grayscale transition-opacity hover:opacity-95"
              />
            ) : styleKind === "nodes" ? (
              <div className="mt-partner-badged">
                <svg
                  viewBox="0 0 32 32"
                  className="h-7 w-7 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  aria-hidden="true"
                >
                  <circle cx="9" cy="10" r="3.2" />
                  <circle cx="23" cy="10" r="3.2" />
                  <circle cx="16" cy="22" r="3.2" />
                  <path d="M11.8 11.8L14.2 19.2M20.2 11.8L17.8 19.2M12.2 10H19.8" />
                </svg>
                <div className="mt-partner-badged-text">
                  <span className="mt-partner-name text-[0.92rem] tracking-tight">
                    {partner.name}
                  </span>
                  {partner.subtext && (
                    <span className="mt-partner-sub">{partner.subtext}</span>
                  )}
                </div>
              </div>
            ) : styleKind === "seal" ? (
              <div className="mt-partner-badged">
                <svg
                  viewBox="0 0 32 32"
                  className="h-8 w-8 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  aria-hidden="true"
                >
                  <rect x="4" y="4" width="24" height="24" rx="7" />
                  <path d="M11 16.5L14.5 20L21.5 12.5" strokeWidth="2" />
                </svg>
                <div className="mt-partner-badged-text">
                  <span className="mt-partner-name">{partner.name}</span>
                  {partner.subtext && (
                    <span className="mt-partner-sub">{partner.subtext}</span>
                  )}
                </div>
              </div>
            ) : partner.badge ? (
              <div className="mt-partner-badged">
                <span className="mt-partner-badge-box">{partner.badge}</span>
                <div className="mt-partner-badged-text">
                  <span className="mt-partner-name">{partner.name}</span>
                  {partner.subtext && (
                    <span className="mt-partner-sub">{partner.subtext}</span>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-partner-wordmark">
                <span className="mt-partner-name-lg">{partner.name}</span>
                {partner.subtext && (
                  <span className="mt-partner-sub-track">
                    {partner.subtext}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
