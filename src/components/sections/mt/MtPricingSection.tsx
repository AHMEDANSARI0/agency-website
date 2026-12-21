"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Calculator, CheckCircle2, Clock, Sparkles } from "lucide-react";
import type { PricingConfig } from "@/types/content";
import {
  MtArrowButton,
  MtCard,
  MtEyebrow,
} from "@/components/ui/mt";

/** Phase 48: fixed words of the plans strip (Pricing page labels; empty = hidden). */
export interface PricingStripLabels {
  prCustomQuote?: string;
  prEstimatorText?: string;
  prEstimatorLabel?: string;
  prEstimatorHref?: string;
}

interface MtPricingSectionProps {
  pricing: PricingConfig;
  labels?: PricingStripLabels;
}

const ESTIMATOR_TEXT =
  "Want to model how many manual team hours automation can reclaim before booking a scope call?";

export function MtPricingSection({ pricing, labels = {} }: MtPricingSectionProps) {
  const estimatorText = labels.prEstimatorText ?? ESTIMATOR_TEXT;
  const estimatorLabel = labels.prEstimatorLabel ?? "Open Multi-Currency Time & Cost Estimator →";
  const estimatorHref = labels.prEstimatorHref || "/demos?tab=savings-calculator";
  const [billingScope, setBillingScope] = useState<"project" | "retainer">(
    "project"
  );

  return (
    <div>
      {/* Centered Montolab Pricing Header + Rounded Toggle Pill */}
      <div data-reveal="" className="mx-auto max-w-3xl text-center">
        <MtEyebrow className="mb-4">{pricing.sectionEyebrow}</MtEyebrow>
        <h2 className="mt-h2 text-ink-heading">{pricing.sectionTitle}</h2>
        <p className="mt-lead mx-auto mt-4">{pricing.sectionSubtitle}</p>

        {/* Signature Montolab .pricing-tabs-menu Rounded Pill Toggle */}
        <div
          role="group"
          aria-label="Select engagement scope mode"
          className="mt-8 inline-flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface-card p-1.5 shadow-sm sm:rounded-full"
        >
          <button
            type="button"
            aria-pressed={billingScope === "project"}
            onClick={() => setBillingScope("project")}
            className={`mt-button-pill min-h-[40px] rounded-full border border-transparent px-4 py-2 text-xs font-semibold sm:px-5 sm:py-2.5 sm:text-sm ${
              billingScope === "project"
                ? "bg-[var(--mt-button-primary-bg)] text-[color:var(--mt-button-primary-text)]"
                : "text-ink-body"
            }`}
          >
            {pricing.projectToggleLabel}
          </button>
          <button
            type="button"
            aria-pressed={billingScope === "retainer"}
            onClick={() => setBillingScope("retainer")}
            className={`mt-button-pill min-h-[40px] rounded-full border border-transparent px-4 py-2 text-xs font-semibold sm:px-5 sm:py-2.5 sm:text-sm ${
              billingScope === "retainer"
                ? "bg-[var(--mt-button-primary-bg)] text-[color:var(--mt-button-primary-text)]"
                : "text-ink-body"
            }`}
          >
            {pricing.retainerToggleLabel}
          </button>
        </div>

        {pricing.statusBannerText && (
          <div className="mx-auto mt-5 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-accent-subtle px-4 py-1.5 text-xs font-medium text-ink-heading">
            <Clock className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span>{pricing.statusBannerText}</span>
          </div>
        )}
      </div>

      {/* 4-Column Montolab 24px Pricing Cards */}
      <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
        {pricing.packages.map((pkg, idx) => {
          // Phase 40 (A7): with no PRICE_FROM the "From …" label is empty —
          // show "Custom quote" (the package quote note stays below) instead of a blank headline.
          const scopeHeadline =
            (billingScope === "project"
              ? pkg.projectPriceLabel
              : pkg.retainerPriceLabel)?.trim() || labels.prCustomQuote || "Custom quote";

          return (
            <MtCard motionId={"components-sections-montolab-MtPricingSection.tsx:1" + ":" + String(pkg.id)}
              key={pkg.id}
              as="article"
              interactive
              elevated={pkg.isPopular}
              staggerIndex={idx}
              className={`flex flex-col justify-between p-5 sm:p-6 ${
                pkg.isPopular
                  ? "border-[color-mix(in_srgb,var(--mt-color-electric)_65%,transparent)] ring-2 ring-[color-mix(in_srgb,var(--mt-color-electric)_35%,transparent)]"
                  : ""
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold text-ink-heading">
                    {pkg.name}
                  </h3>
                  {pkg.badge && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[0.65rem] font-semibold uppercase tracking-wider ${
                        pkg.isPopular
                          ? "bg-[var(--mt-button-primary-bg)] text-[color:var(--mt-button-primary-text)]"
                          : "bg-surface-muted text-ink-muted"
                      }`}
                    >
                      {pkg.isPopular && <Sparkles className="h-3 w-3" />}
                      {pkg.badge}
                    </span>
                  )}
                </div>

                <p className="mt-1.5 text-xs text-ink-muted">
                  {pkg.targetAudience}
                </p>

                {/* Honest Scope / Coming Soon Display with Smooth Toggle Entrance */}
                <div
                  key={`${billingScope}-${pkg.id}`}
                  className="mt-filter-enter mt-5 rounded-2xl border border-line bg-surface-muted/65 p-4"
                >
                  <p className="font-display text-xl font-semibold tracking-tight text-ink-heading">
                    {scopeHeadline}
                  </p>
                  {pkg.comingSoonNote && pkg.comingSoonNote.trim() !== scopeHeadline && (
                    <p className="mt-1 text-xs text-ink-muted">
                      {pkg.comingSoonNote}
                    </p>
                  )}
                </div>

                <p className="mt-4 text-xs leading-relaxed text-ink-body sm:text-[0.83rem]">
                  {pkg.summary}
                </p>

                <ul className="mt-5 space-y-2.5 border-t border-line pt-4">
                  {pkg.deliverables.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-xs leading-relaxed text-ink-body"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-7 border-t border-line pt-5">
                <MtArrowButton
                  href={pkg.ctaHref}
                  variant={pkg.isPopular ? "primary" : "surface"}
                  size="sm"
                  className="w-full justify-between"
                >
                  {pkg.ctaLabel}
                </MtArrowButton>
              </div>
            </MtCard>
          );
        })}
      </div>

      {/* Honest Interactive Savings Estimator Strip */}
      {(estimatorText || estimatorLabel) && (
      <div className="mt-8 flex flex-col items-center justify-between gap-4 rounded-[22px] border border-line bg-surface-card px-6 py-4 text-xs text-ink-body sm:flex-row">
        <div className="flex items-center gap-2.5">
          <Calculator className="h-4 w-4 shrink-0 text-primary" />
          <span>
            {estimatorText}
          </span>
        </div>
        {estimatorLabel && (
        <Link
          href={estimatorHref}
          className="shrink-0 font-semibold text-primary hover:text-primary-hover"
        >
          {estimatorLabel}
        </Link>
        )}
      </div>
      )}
    </div>
  );
}
