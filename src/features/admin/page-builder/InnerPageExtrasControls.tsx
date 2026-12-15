"use client";

import React from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  BLOG_SIDEBAR_DEFAULTS,
  CONTACT_DEFAULTS,
  FAQ_LIST_DEFAULTS,
  SOCIAL_PLATFORMS,
  type SocialLinkItem,
  type SocialPlatform,
} from "@/features/pages/inner-page-extras";
import { AdminImageField } from "@/features/admin/page-builder/AdminImageField";

interface InnerPageExtrasControlsProps {
  pageSlug: string;
  config: Record<string, unknown> | undefined;
  onChange: (patch: Record<string, unknown>) => void;
}

type FieldDef = { key: string; label: string; multiline?: boolean; hint?: string };

const FIELD =
  "w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading";
const LABEL = "mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted";

const CONTACT_FIELDS: FieldDef[] = [
  { key: "contactEyebrow", label: "Small label" },
  { key: "contactHeading", label: "Big heading", multiline: true },
  { key: "contactText", label: "Paragraph", multiline: true },
  { key: "phoneHeading", label: "Phone block title" },
  { key: "phoneLines", label: "Phone numbers (one per line)", multiline: true, hint: "800 100 975 20 34" },
  { key: "locationHeading", label: "Location block title" },
  { key: "locationLines", label: "Address (one line per row)", multiline: true, hint: "Optional — leave empty to show no location" },
  { key: "emailHeading", label: "Email block title" },
  { key: "emailLines", label: "Emails (one per line, empty = site contact email)", multiline: true },
  { key: "hoursHeading", label: "Hours block title" },
  { key: "hoursLines", label: "Hours / response time (one per line, empty = site support hours)", multiline: true },
  { key: "socialHeading", label: "Social block title" },
  { key: "formTitle", label: "Form title" },
  { key: "formSubtitle", label: "Form subtitle", multiline: true },
  { key: "formButtonLabel", label: "Button text" },
  { key: "formSuccessMessage", label: "Message after sending", multiline: true },
  { key: "formConsentNote", label: "Consent text (before the Privacy Policy link)", multiline: true },
];

const FAQ_FIELDS: FieldDef[] = [
  { key: "faqListEyebrow", label: "Small label above the questions" },
  { key: "faqListHeading", label: "Questions heading" },
  { key: "faqListSubtitle", label: "Questions intro paragraph", multiline: true },
];

const BLOG_FIELDS: FieldDef[] = [
  { key: "blogCategoriesHeading", label: "Categories box title (empty = no title)" },
  { key: "blogRecentHeading", label: "Recent posts title" },
  { key: "blogArchiveHeading", label: "Archive title" },
  { key: "blogTagsHeading", label: "Tags title" },
  { key: "blogPromoTitle", label: "Promo card title" },
  { key: "blogPromoText", label: "Promo card text", multiline: true },
  { key: "blogPromoLabel", label: "Promo button text" },
  { key: "blogPromoHref", label: "Promo link (/services or https://...)" },
];

const DEFAULTS: Record<string, unknown> = {
  ...CONTACT_DEFAULTS,
  ...FAQ_LIST_DEFAULTS,
  ...BLOG_SIDEBAR_DEFAULTS,
};

function SocialLinksEditor({
  value,
  onChange,
}: {
  value: unknown;
  onChange: (links: SocialLinkItem[]) => void;
}) {
  const links: SocialLinkItem[] = Array.isArray(value) ? (value as SocialLinkItem[]) : [];
  const update = (idx: number, patch: Partial<SocialLinkItem>) =>
    onChange(links.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  return (
    <div className="space-y-1.5">
      <span className={LABEL}>Social icons (full https:// links)</span>
      {links.map((link, idx) => (
        <div key={link.id || idx} className="flex items-center gap-1.5">
          <select
            value={link.platform}
            onChange={(e) => update(idx, { platform: e.target.value as SocialPlatform })}
            className="rounded-lg border border-line-subtle bg-surface-card px-1.5 py-1.5 text-xs text-ink-heading"
            aria-label="Social platform"
          >
            {SOCIAL_PLATFORMS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <input
            value={link.url}
            onChange={(e) => update(idx, { url: e.target.value })}
            placeholder="https://..."
            className={FIELD}
            aria-label="Social link URL"
          />
          <button
            type="button"
            onClick={() => onChange(links.filter((_, i) => i !== idx))}
            className="rounded p-1 text-ink-muted hover:text-red-500"
            aria-label="Remove social link"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      {links.length < 8 && (
        <button
          type="button"
          onClick={() =>
            onChange([
              ...links,
              { id: `social_${Date.now().toString(36)}`, platform: "facebook", url: "" },
            ])
          }
          className="inline-flex items-center gap-1 rounded-md border border-line-subtle px-2 py-1 text-[11px] text-ink-heading hover:border-primary/50"
        >
          <Plus className="h-3 w-3" /> Add social icon
        </button>
      )}
      <p className="text-[11px] text-ink-muted">Icons without a valid https:// link are hidden on the site.</p>
    </div>
  );
}

/** Extra owner-editable content for the Contact, FAQ and Blog pages (stored in the hero config). */
export function InnerPageExtrasControls({ pageSlug, config, onChange }: InnerPageExtrasControlsProps) {
  const cfg = config ?? {};
  const fields =
    pageSlug === "contact" ? CONTACT_FIELDS : pageSlug === "faq" ? FAQ_FIELDS : pageSlug === "blog" ? BLOG_FIELDS : null;
  if (!fields) return null;
  const title =
    pageSlug === "contact" ? "Contact page content" : pageSlug === "faq" ? "FAQ list heading" : "Blog sidebar & layout";

  return (
    <div className="space-y-2.5 rounded-lg border border-primary/20 bg-primary/5 p-2.5">
      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">{title}</p>
      {fields.map((f) => {
        const value = typeof cfg[f.key] === "string" ? (cfg[f.key] as string) : "";
        const placeholder = f.hint || (typeof DEFAULTS[f.key] === "string" ? (DEFAULTS[f.key] as string) : "");
        return (
          <div key={f.key}>
            <label className={LABEL}>{f.label}</label>
            {f.multiline ? (
              <textarea rows={2} value={value} placeholder={placeholder} onChange={(e) => onChange({ [f.key]: e.target.value })} className={FIELD} />
            ) : (
              <input value={value} placeholder={placeholder} onChange={(e) => onChange({ [f.key]: e.target.value })} className={FIELD} />
            )}
          </div>
        );
      })}

      {pageSlug === "contact" && (
        <SocialLinksEditor value={cfg.socialLinks} onChange={(socialLinks) => onChange({ socialLinks })} />
      )}

      {pageSlug === "blog" && (
        <>
          <AdminImageField
            label="Promo card image"
            value={typeof cfg.blogPromoImageUrl === "string" ? cfg.blogPromoImageUrl : ""}
            onChange={(url) => onChange({ blogPromoImageUrl: url })}
          />
          <div>
            <label className={LABEL}>Posts per page</label>
            <input
              type="number"
              min={2}
              max={12}
              value={typeof cfg.blogPostsPerPage === "number" ? cfg.blogPostsPerPage : ""}
              placeholder={String(BLOG_SIDEBAR_DEFAULTS.blogPostsPerPage)}
              onChange={(e) =>
                onChange({ blogPostsPerPage: e.target.value ? Number.parseInt(e.target.value, 10) : undefined })
              }
              className={FIELD}
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-ink-body">
            <input type="checkbox" checked={cfg.showBlogSidebar !== false} onChange={(e) => onChange({ showBlogSidebar: e.target.checked })} />
            Show right sidebar
          </label>
          <label className="flex items-center gap-2 text-xs text-ink-body">
            <input type="checkbox" checked={cfg.showBlogSearch !== false} onChange={(e) => onChange({ showBlogSearch: e.target.checked })} />
            Show search box
          </label>
        </>
      )}
    </div>
  );
}
