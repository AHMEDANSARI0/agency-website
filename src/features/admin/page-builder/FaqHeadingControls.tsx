"use client";

import React from "react";
import { SITE_LINKS_LIST_ID } from "@/features/admin/pages/SiteLinksDatalist";

interface FaqHeadingControlsProps {
  cfg: Record<string, unknown>;
  onChangeConfig: (patch: Record<string, unknown>) => void;
}

const FIELD =
  "w-full rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading";

const LABEL = "mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted";

/**
 * Left-column heading of the home FAQ accordion. The big heading and the
 * paragraph are the section "Headline" and "Subheadline" fields above.
 */
export function FaqHeadingControls({ cfg, onChangeConfig }: FaqHeadingControlsProps) {
  const str = (key: string) => (typeof cfg[key] === "string" ? (cfg[key] as string) : "");
  return (
    <div className="space-y-2">
      <p className="text-[11px] text-ink-muted">
        Heading = &quot;Headline&quot; above, paragraph = &quot;Subheadline&quot; above.
      </p>
      <div>
        <label className={LABEL}>Small label above heading</label>
        <input
          value={str("faqEyebrow")}
          onChange={(e) => onChangeConfig({ faqEyebrow: e.target.value })}
          placeholder="Common Questions"
          className={FIELD}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={LABEL}>Button 1 label</label>
          <input
            value={str("ctaLabel")}
            onChange={(e) => onChangeConfig({ ctaLabel: e.target.value })}
            placeholder="Ask a question"
            className={FIELD}
          />
        </div>
        <div>
          <label className={LABEL}>Button 1 link</label>
          <input
            value={str("ctaHref")}
            onChange={(e) => onChangeConfig({ ctaHref: e.target.value })}
            list={SITE_LINKS_LIST_ID} placeholder="/contact?intent=call"
            className={FIELD}
          />
        </div>
        <div>
          <label className={LABEL}>Button 2 label</label>
          <input
            value={str("faqSecondaryLabel")}
            onChange={(e) => onChangeConfig({ faqSecondaryLabel: e.target.value })}
            placeholder="All FAQs"
            className={FIELD}
          />
        </div>
        <div>
          <label className={LABEL}>Button 2 link</label>
          <input
            value={str("faqSecondaryHref")}
            onChange={(e) => onChangeConfig({ faqSecondaryHref: e.target.value })}
            list={SITE_LINKS_LIST_ID} placeholder="/faq"
            className={FIELD}
          />
        </div>
      </div>
      <label className="inline-flex items-center gap-2 text-xs text-ink-body">
        <input
          type="checkbox"
          checked={cfg.showFaqEmailNote !== false}
          onChange={(e) => onChangeConfig({ showFaqEmailNote: e.target.checked })}
        />
        Show &quot;Prefer email?&quot; line
      </label>
    </div>
  );
}
