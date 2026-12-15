"use client";

import React from "react";
import { BadgeCheck, Columns3, Contact, Link2, Mail, MousePointerClick, PanelBottom, Share2 } from "lucide-react";
import type { FooterConfig, SiteSettings } from "@/types/content";
import { DEFAULT_FOOTER_CONFIG, resolveFooterConfig } from "@/features/admin/footer-style-defaults";
import { SITE_LINKS_LIST_ID } from "@/features/admin/pages/SiteLinksDatalist";
import { hasConfiguredContactEmail } from "@/lib/placeholders";
import { EditorSection, FieldGroup, SwitchRow, TextField } from "@/features/admin/footer-editor/footer-editor-ui";
import { FooterLinkColumns } from "@/features/admin/footer-editor/FooterLinkColumns";
import { FooterSocialLinksEditor } from "@/features/admin/footer-editor/FooterSocialLinksEditor";

interface FooterStyleEditorProps {
  settings: SiteSettings;
  onChange: (nextSettings: SiteSettings) => void;
}

const ICON = "h-4 w-4";

/**
 * Footer editor: one card per footer area, top to bottom in the same order as the
 * footer itself. Every text shows what visitors see; blank = the default text.
 */
export function FooterStyleEditor({ settings, onChange }: FooterStyleEditorProps) {
  const cfg = resolveFooterConfig(settings);
  const patchCfg = (patch: Partial<FooterConfig>) =>
    onChange({ ...settings, footerConfig: { ...cfg, ...patch } });

  const year = new Date().getFullYear();
  const hasEmail = hasConfiguredContactEmail(settings.contactEmail);
  const legacySubtitle = cfg.subscribeSubtitle?.trim() || "";
  const usesNewIntro = Boolean(cfg.subscribeIntro || cfg.subscribeHighlight);
  const introFallback = legacySubtitle && !usesNewIntro ? legacySubtitle : settings.positioning;
  const highlightFallback = legacySubtitle && !usesNewIntro ? "" : settings.tagline;
  /** Editing either intro part pins both visible parts, so nothing jumps. */
  const patchIntro = (patch: Partial<FooterConfig>) =>
    patchCfg({
      subscribeSubtitle: "",
      subscribeIntro: cfg.subscribeIntro || introFallback,
      subscribeHighlight: cfg.subscribeHighlight || highlightFallback,
      ...patch,
    });

  const text = (
    key: keyof FooterConfig,
    label: string,
    fallback: string,
    extra: { hint?: string; multiline?: boolean; maxLength?: number } = {}
  ) => (
    <TextField
      id={key}
      label={label}
      value={cfg[key] as string | undefined}
      fallback={fallback}
      onChange={(next) => patchCfg({ [key]: next } as Partial<FooterConfig>)}
      {...extra}
    />
  );
  const link = (key: keyof FooterConfig, label: string, fallback: string) => (
    <TextField
      id={key}
      label={label}
      value={cfg[key] as string | undefined}
      fallback={fallback}
      onChange={(next) => patchCfg({ [key]: next } as Partial<FooterConfig>)}
      list={SITE_LINKS_LIST_ID}
      mono
    />
  );
  const toggle = (key: keyof FooterConfig, label: string, description?: string) => (
    <SwitchRow
      label={label}
      description={description}
      checked={cfg[key] !== false}
      onChange={(next) => patchCfg({ [key]: next } as Partial<FooterConfig>)}
    />
  );

  const linkCount =
    settings.footerLinks.services.length +
    cfg.solutionsLinks.length +
    settings.footerLinks.company.length +
    settings.footerLinks.legal.length;

  return (
    <div className="space-y-3" data-testid="footer-editor">
      <p className="rounded-lg bg-[#F4F8FF] px-3 py-2 text-[11.5px] leading-snug text-[#3B4A63]">
        Every text below is what visitors see. Clear a field (or press Reset) to use the default.
      </p>

      <EditorSection
        id="subscribe"
        title="Subscribe area"
        description="Heading, text under it and the email box"
        icon={<Mail className={ICON} />}
        defaultOpen
      >
        <FieldGroup title="Heading">
          {text("subscribeHeading", "Big heading", DEFAULT_FOOTER_CONFIG.subscribeHeading || "", {
            multiline: true,
            maxLength: 140,
            hint: "Press Enter for a new line.",
          })}
        </FieldGroup>
        <FieldGroup title="Text under the heading">
          {toggle("showSubscribeIntro", "Show text under the heading")}
          <TextField
            id="subscribeIntro"
            label="Main text"
            value={cfg.subscribeIntro}
            fallback={introFallback}
            onChange={(next) => patchIntro({ subscribeIntro: next })}
            multiline
            maxLength={240}
          />
          <TextField
            id="subscribeHighlight"
            label="Highlighted text (colour gradient)"
            value={cfg.subscribeHighlight}
            fallback={highlightFallback}
            onChange={(next) => patchIntro({ subscribeHighlight: next })}
            multiline
            maxLength={200}
          />
          {toggle("showSubscribeHighlight", "Show highlighted text")}
        </FieldGroup>
        <FieldGroup title="Email box">
          {toggle("showSubscribeBox", "Show email subscribe box")}
          {text("subscribePlaceholder", "Placeholder in the email field", "Email")}
          {text("subscribeButtonLabel", "Button text", "Subscribe")}
          {text(
            "subscribeSuccessMessage",
            "Message after subscribing",
            "Subscribed! Latest updates & blueprints will arrive in your inbox."
          )}
        </FieldGroup>
      </EditorSection>

      <EditorSection
        id="badges"
        title="Info line"
        description="Markets and trust badge under the text"
        icon={<BadgeCheck className={ICON} />}
      >
        <FieldGroup title="Markets">
          {toggle("showMarkets", "Show markets line")}
          {text("marketsText", "Markets line", settings.targetMarkets.join(" · "))}
        </FieldGroup>
        <FieldGroup title="Trust badge">
          {toggle("showTrustBadge", "Show trust badge")}
          {text("trustBadgeText", "Trust badge text", DEFAULT_FOOTER_CONFIG.trustBadgeText)}
        </FieldGroup>
      </EditorSection>

      <EditorSection
        id="buttons"
        title="Buttons"
        description="Two buttons under the email box"
        icon={<MousePointerClick className={ICON} />}
      >
        {toggle("showTopCtaButtons", "Show the two buttons")}
        <FieldGroup title="Button 1 (outline)">
          {text("secondaryCtaLabel", "Button 1 text (outline)", settings.secondaryCtaLabel)}
          {link("secondaryCtaHref", "Button 1 link", settings.secondaryCtaHref)}
        </FieldGroup>
        <FieldGroup title="Button 2 (filled)">
          {text("primaryCtaLabel", "Button 2 text (filled)", settings.primaryCtaLabel)}
          {link("primaryCtaHref", "Button 2 link", settings.primaryCtaHref)}
        </FieldGroup>
      </EditorSection>

      <EditorSection
        id="contact"
        title="Logo & contact"
        description="Logo, contact link and founder line"
        icon={<Contact className={ICON} />}
      >
        {toggle("showContactColumn", "Show Logo & Contact Column")}
        {toggle("showLogo", "Show logo")}
        {text("contactHeading", "Column heading", DEFAULT_FOOTER_CONFIG.contactHeading)}
        <FieldGroup title="Contact link">
          {toggle("showContactLink", "Show contact link")}
          {text("contactLinkLabel", "Contact link text", hasEmail ? settings.contactEmail : "Send an enquiry →")}
          {link("contactLinkHref", "Contact link", hasEmail ? `mailto:${settings.contactEmail}` : "/contact")}
        </FieldGroup>
        <FieldGroup title="Founder line">
          {toggle("showFounder", "Show founder line")}
          {text("founderPrefix", "Text before the name", DEFAULT_FOOTER_CONFIG.founderPrefix)}
          {text("founderNameOverride", "Founder name", settings.founderName)}
        </FieldGroup>
      </EditorSection>

      <EditorSection
        id="social"
        title="Social links"
        description="Paste profile links; icons appear in the footer"
        icon={<Share2 className={ICON} />}
        badge={cfg.socialLinks?.length ? `${cfg.socialLinks.length} linked` : undefined}
      >
        {toggle("showSocialLinks", "Show social icons", "Shown in the Logo & contact column (or the bottom bar if that column is hidden).")}
        {text("socialHeading", "Small heading above the icons (optional)", "", { maxLength: 60 })}
        <FooterSocialLinksEditor
          links={cfg.socialLinks ?? []}
          onChange={(next) => patchCfg({ socialLinks: next })}
        />
      </EditorSection>

      <EditorSection
        id="columns"
        title="Link columns"
        description="Headings and links of the four columns"
        icon={<Columns3 className={ICON} />}
        badge={`${linkCount} links`}
      >
        <FooterLinkColumns settings={settings} cfg={cfg} onChange={onChange} patchCfg={patchCfg} />
      </EditorSection>

      <EditorSection
        id="extra-links"
        title="Extra links"
        description="Cookie preferences and RSS feed"
        icon={<Link2 className={ICON} />}
      >
        <FieldGroup title="Cookie preferences">
          {toggle("showCookieLink", "Show Cookie Preferences Button")}
          {text("cookieLabel", "Cookie link text", "Cookie Preferences")}
        </FieldGroup>
        <FieldGroup title="RSS feed">
          {toggle("showRssLink", "Show Insights RSS Link")}
          {text("rssLabel", "RSS link text", DEFAULT_FOOTER_CONFIG.rssLabel)}
        </FieldGroup>
      </EditorSection>

      <EditorSection
        id="bottom-bar"
        title="Bottom bar"
        description="Copyright line and note at the very bottom"
        icon={<PanelBottom className={ICON} />}
      >
        {toggle("showBottomBar", "Show bottom bar")}
        {text("copyrightOverride", "Copyright text", `© ${settings.companyName} ${year}. All rights reserved.`, {
          hint: "Leave empty to keep the year up to date automatically.",
        })}
        {text("bottomNote", "Note on the right", "", { hint: "Optional — leave empty to show no note." })}
        {link("bottomNoteHref", "Note link (optional)", "")}
      </EditorSection>
    </div>
  );
}
