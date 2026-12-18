"use client";

import React, { useState } from "react";
import { ArrowDown, ArrowUp, Globe2, Plus, Trash2 } from "lucide-react";
import {
  MAX_SOCIAL_LINKS,
  SOCIAL_PLATFORMS,
  detectSocialPlatform,
  getSocialPlatform,
  normalizeSocialUrl,
  socialLinkWarning,
  type FooterSocialLink,
} from "@/features/admin/footer-social";
import { SOCIAL_ICON_PATHS } from "@/components/layout/social-icon-paths";
import { FE_INPUT, FE_SMALL_BUTTON } from "./footer-editor-ui";

function PlatformIcon({ platform }: { platform: string }) {
  const path = SOCIAL_ICON_PATHS[platform];
  if (!path) return <Globe2 className="h-4 w-4" aria-hidden="true" />;
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="currentColor" d={path} />
    </svg>
  );
}

interface FooterSocialLinksEditorProps {
  links: FooterSocialLink[];
  onChange: (next: FooterSocialLink[]) => void;
}

/** Paste a profile link → Add. The platform and icon are detected from the URL. */
export function FooterSocialLinksEditor({ links, onChange }: FooterSocialLinksEditorProps) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const draftPlatform = draft.trim() ? detectSocialPlatform(draft) : "";

  const add = () => {
    const url = normalizeSocialUrl(draft);
    if (!url) {
      setError("Paste a full profile link, e.g. https://www.linkedin.com/company/your-company");
      return;
    }
    if (links.some((l) => l.url === url)) {
      setError("This link is already in the list.");
      return;
    }
    if (links.length >= MAX_SOCIAL_LINKS) {
      setError(`You can add up to ${MAX_SOCIAL_LINKS} links.`);
      return;
    }
    const id = `social-${Date.now().toString(36)}`;
    onChange([...links, { id, platform: detectSocialPlatform(url), url }]);
    setDraft("");
    setError("");
  };

  const update = (index: number, patch: Partial<FooterSocialLink>) =>
    onChange(links.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  const move = (index: number, dir: -1 | 1) => {
    const next = [...links];
    const [item] = next.splice(index, 1);
    next.splice(index + dir, 0, item);
    onChange(next);
  };

  return (
    <div className="space-y-3" data-testid="footer-social-editor">
      <div>
        <label htmlFor="footer-social-new" className="mb-1 block text-[12px] font-medium text-[#303030]">
          Add a profile link
        </label>
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            {draftPlatform && (
              <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#616161]">
                <PlatformIcon platform={draftPlatform} />
              </span>
            )}
            <input
              id="footer-social-new"
              type="url"
              inputMode="url"
              value={draft}
              placeholder="Paste a link: LinkedIn, Instagram, YouTube…"
              onChange={(e) => {
                setDraft(e.target.value);
                if (error) setError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add();
                }
              }}
              className={`${FE_INPUT} ${draftPlatform ? "pl-8" : ""}`}
            />
          </div>
          <button
            type="button"
            onClick={add}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#303030] px-3 text-[12.5px] font-semibold text-white hover:bg-[#1A1A1A]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add
          </button>
        </div>
        {draftPlatform && !error && (
          <p className="mt-1 text-[11px] text-[#616161]">Detected: {getSocialPlatform(draftPlatform).label}</p>
        )}
        {error && (
          <p role="alert" className="mt-1 text-[11px] text-[#D72C0D]">
            {error}
          </p>
        )}
      </div>

      {links.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[#D4D4D4] px-3 py-3 text-center text-[11.5px] text-[#616161]">
          No social links yet. The footer shows no social icons until you add one.
        </p>
      ) : (
        <ul className="space-y-2">
          {links.map((link, index) => (
            <li key={link.id} className="rounded-lg border border-[#E3E3E3] bg-[#FAFAFA] p-2.5" data-social-row={link.platform}>
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white text-[#303030] ring-1 ring-[#E3E3E3]">
                  <PlatformIcon platform={link.platform} />
                </span>
                <select
                  aria-label="Platform"
                  value={link.platform}
                  onChange={(e) => update(index, { platform: e.target.value })}
                  className={`${FE_INPUT} h-8 py-1`}
                >
                  {SOCIAL_PLATFORMS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <button type="button" disabled={index === 0} onClick={() => move(index, -1)} title="Move up" aria-label={`Move ${getSocialPlatform(link.platform).label} link up`} className={FE_SMALL_BUTTON}>
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={index === links.length - 1}
                  onClick={() => move(index, 1)}
                  title="Move down"
                  aria-label={`Move ${getSocialPlatform(link.platform).label} link down`}
                  className={FE_SMALL_BUTTON}
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onChange(links.filter((_, i) => i !== index))}
                  title="Remove link"
                  aria-label={`Remove ${getSocialPlatform(link.platform).label} link`}
                  className={`${FE_SMALL_BUTTON} hover:text-[#D72C0D]`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <input
                aria-label={`${getSocialPlatform(link.platform).label} link`}
                type="url"
                value={link.url}
                placeholder={getSocialPlatform(link.platform).placeholder}
                onChange={(e) => update(index, { url: e.target.value })}
                onBlur={(e) => {
                  const clean = normalizeSocialUrl(e.target.value);
                  if (clean && clean !== link.url) update(index, { url: clean });
                }}
                className={`${FE_INPUT} mt-2 font-mono text-[12px]`}
              />
              {link.url && !normalizeSocialUrl(link.url) && (
                <p className="mt-1 text-[11px] text-[#D72C0D]">This link is not valid and will not be shown.</p>
              )}
              <input
                aria-label={`${getSocialPlatform(link.platform).label} link name (optional)`}
                value={link.label ?? ""}
                maxLength={80}
                placeholder="Name (optional), e.g. Founder on LinkedIn"
                onChange={(e) => update(index, { label: e.target.value })}
                className={`${FE_INPUT} mt-2 text-[12px]`}
              />
              {socialLinkWarning(link) && (
                <p className="mt-1 text-[11px] text-[#8A5A00]" data-social-warning="">
                  {socialLinkWarning(link)}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
