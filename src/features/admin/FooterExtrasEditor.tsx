"use client";

import React from "react";
import type { FooterConfig, SiteSettings } from "@/types/content";
import { SITE_LINKS_LIST_ID } from "@/features/admin/pages/SiteLinksDatalist";
import { hasConfiguredContactEmail } from "@/lib/placeholders";

/**
 * Phase 21 — the rest of the footer: top buttons, markets line, contact link,
 * founder line, logo and bottom bar. Blank fields fall back to Site settings.
 */
interface FooterExtrasEditorProps {
  cfg: FooterConfig;
  settings: SiteSettings;
  patchCfg: (patch: Partial<FooterConfig>) => void;
}

const INPUT = "w-full rounded-md border border-line bg-surface px-2.5 py-2 text-xs text-ink-heading";
const LABEL = "mb-1 block text-xs font-medium text-ink-muted";

type TextKey =
  | "primaryCtaLabel"
  | "primaryCtaHref"
  | "secondaryCtaLabel"
  | "secondaryCtaHref"
  | "marketsText"
  | "contactLinkLabel"
  | "contactLinkHref"
  | "founderNameOverride"
  | "bottomNoteHref";
type BoolKey = "showMarkets" | "showTrustBadge" | "showLogo" | "showContactLink" | "showFounder" | "showBottomBar";

export function FooterExtrasEditor({ cfg, settings, patchCfg }: FooterExtrasEditorProps) {
  const text = (key: TextKey, label: string, placeholder: string, link = false) => (
    <div>
      <label className={LABEL} htmlFor={`footer-${key}`}>
        {label}
      </label>
      <input
        id={`footer-${key}`}
        type="text"
        value={cfg[key] ?? ""}
        placeholder={placeholder}
        onChange={(e) => patchCfg({ [key]: e.target.value } as Partial<FooterConfig>)}
        {...(link ? { list: SITE_LINKS_LIST_ID } : {})}
        className={INPUT}
      />
    </div>
  );
  const toggle = (key: BoolKey, label: string) => (
    <label className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-2 text-xs text-ink-heading">
      <input
        type="checkbox"
        checked={cfg[key] !== false}
        onChange={(e) => patchCfg({ [key]: e.target.checked } as Partial<FooterConfig>)}
      />
      {label}
    </label>
  );
  const hasEmail = hasConfiguredContactEmail(settings.contactEmail);

  return (
    <div className="space-y-3 rounded-lg border border-line bg-surface-muted/30 p-3.5" data-testid="footer-extras-editor">
      <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
        3. Buttons, Contact &amp; Bottom Bar
      </p>
      <p className="text-[11px] text-ink-muted">Leave a field blank to use the value from Site settings.</p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {text("secondaryCtaLabel", "Button 1 text (outline)", settings.secondaryCtaLabel)}
        {text("secondaryCtaHref", "Button 1 link", settings.secondaryCtaHref, true)}
        {text("primaryCtaLabel", "Button 2 text (filled)", settings.primaryCtaLabel)}
        {text("primaryCtaHref", "Button 2 link", settings.primaryCtaHref, true)}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {text("marketsText", "Markets line", settings.targetMarkets.join(" · "))}
        {text("founderNameOverride", "Founder name", settings.founderName)}
        {text("contactLinkLabel", "Contact link text", hasEmail ? settings.contactEmail : "Send an enquiry →")}
        {text("contactLinkHref", "Contact link", hasEmail ? `mailto:${settings.contactEmail}` : "/contact", true)}
        {text("bottomNoteHref", "Bottom note link (optional)", "e.g. /about", true)}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {toggle("showMarkets", "Show markets line")}
        {toggle("showTrustBadge", "Show trust badge")}
        {toggle("showLogo", "Show logo")}
        {toggle("showContactLink", "Show contact link")}
        {toggle("showFounder", "Show founder line")}
        {toggle("showBottomBar", "Show bottom bar")}
      </div>
    </div>
  );
}
