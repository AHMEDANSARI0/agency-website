"use client";

import React from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import type { FaqItem } from "@/types/content";
import { hasConfiguredContactEmail } from "@/lib/placeholders";
import {
  MtArrowButton,
  MtCard,
  MtEyebrow,
} from "@/components/ui/mt";

interface MtFaqAccordionProps {
  faqs: FaqItem[];
  contactEmail: string;
  title?: string;
  description?: string;
  eyebrow?: string;
  primaryLabel?: string;
  primaryHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  showEmailNote?: boolean;
}

export function MtFaqAccordion({
  faqs,
  contactEmail,
  title,
  description,
  eyebrow,
  primaryLabel,
  primaryHref,
  secondaryLabel,
  secondaryHref,
  showEmailNote = true,
}: MtFaqAccordionProps) {
  return (
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
      {/* Left Sticky Column (.faq-grid left side) */}
      <div className="lg:sticky lg:top-28 lg:col-span-5">
        <MtEyebrow className="mb-4">{eyebrow?.trim() || "Common Questions"}</MtEyebrow>
        <h2 className="mt-h2 text-ink-heading">
          {title?.trim() || "Frequently Asked Questions"}
        </h2>
        <p className="mt-lead mt-4">
          {description?.trim() || "Straightforward answers on safety guardrails, CRM compatibility, system ownership, and how workflow reviews work."}
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-2 sm:mt-8 sm:gap-3">
          <MtArrowButton
            href={primaryHref?.trim() || "/contact?intent=call"}
            variant="secondary"
            size="sm"
          >
            {primaryLabel?.trim() || "Ask a question"}
          </MtArrowButton>
          <MtArrowButton href={secondaryHref?.trim() || "/faq"} variant="outline" size="sm">
            {secondaryLabel?.trim() || "All FAQs"}
          </MtArrowButton>
        </div>

        {showEmailNote && (
        <p className="mt-4 text-xs text-ink-muted">
          {hasConfiguredContactEmail(contactEmail) ? (
            <>
              Prefer email? Reach us directly at{" "}
              <a
                href={`mailto:${contactEmail}`}
                className="font-medium text-primary hover:underline"
              >
                {contactEmail}
              </a>
            </>
          ) : (
            <>
              Have a question not listed here?{" "}
              <Link
                href="/contact"
                className="font-medium text-primary hover:underline"
              >
                Send us a quick note →
              </Link>
            </>
          )}
        </p>
        )}
      </div>

      {/* Right Montolab Accordion Column with Sunset-Orange Active Badge & Horizon Line */}
      <div className="space-y-3.5 lg:col-span-7">
        {faqs.map((faq, index) => (
          <MtCard motionId={"components-sections-montolab-MtFaqAccordion.tsx:1" + ":" + String(faq.id)} key={faq.id} className="overflow-hidden px-4 py-4 sm:px-6">
            <details className="group" open={index === 0 ? true : undefined}>
              <summary className="flex min-h-[44px] w-full cursor-pointer list-none items-center justify-between gap-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mt-ring-focus)] [&::-webkit-details-marker]:hidden">
                <span className="text-sm font-semibold leading-snug text-ink-heading sm:text-base">{faq.question}</span>
                <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-surface-muted text-ink-heading transition-transform duration-300 group-open:rotate-180">
                  <ChevronDown className="h-4 w-4" />
                </span>
              </summary>
              <p className="mt-3 border-t border-line pt-3.5 text-sm leading-relaxed text-ink-body">{faq.answer}</p>
            </details>
          </MtCard>
        ))}
      </div>
    </div>
  );
}
