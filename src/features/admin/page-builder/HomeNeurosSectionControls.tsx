"use client";

import React from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import type { PageSectionBlock } from "@/types/content";
import {
  DEFAULT_PARTNER_MARKS,
  type CapabilityColumnItem,
  type PartnerMarkItem,
} from "@/features/home/neuros-home-defaults";

interface HomeNeurosSectionControlsProps {
  section: PageSectionBlock;
  onChangeConfig: (patch: Record<string, unknown>) => void;
}

export function HomeNeurosSectionControls({
  section,
  onChangeConfig,
}: HomeNeurosSectionControlsProps) {
  const cfg = section.config ?? {};

  if (section.type === "hero") {
    return (
      <div className="space-y-2 border-t border-line-subtle pt-2.5">
        <label className="block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
          Watch-Video Pill Label
        </label>
        <input
          value={(cfg.secondaryCtaLabel as string) ?? ""}
          onChange={(e) =>
            onChangeConfig({ secondaryCtaLabel: e.target.value })
          }
          placeholder="Watch video"
          className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
        />
        <p className="text-[11px] text-ink-muted">
          Open the <strong>Hero Studio</strong> tab above to edit Line-1 pill
          artwork, MP4 modal video URL, and wave contour lines.
        </p>
      </div>
    );
  }

  if (section.type === "trust_strip") {
    const partners: PartnerMarkItem[] =
      Array.isArray(cfg.partnerItems) && cfg.partnerItems.length > 0
        ? (cfg.partnerItems as PartnerMarkItem[])
        : DEFAULT_PARTNER_MARKS;

    const updatePartner = (idx: number, patch: Partial<PartnerMarkItem>) => {
      const next = partners.map((item, i) =>
        i === idx ? { ...item, ...patch } : item
      );
      onChangeConfig({ partnerItems: next });
    };

    return (
      <div className="space-y-3 border-t border-line-subtle pt-2.5">
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Partner Strip Logos ({partners.length})
            </span>
            <button
              type="button"
              onClick={() =>
                onChangeConfig({
                  partnerItems: [
                    ...partners,
                    {
                      id: `pm-${Date.now()}`,
                      name: "NEW PARTNER",
                      subtext: "STUDIO",
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1 rounded border border-line px-2 py-0.5 text-[10px] font-semibold text-ink-heading hover:border-primary/40"
            >
              <Plus className="h-3 w-3" /> Add
            </button>
          </div>
          <div className="space-y-1.5">
            {partners.map((p, idx) => (
              <div
                key={p.id || idx}
                className="grid grid-cols-12 gap-1 rounded-lg border border-line-subtle bg-surface-card p-1.5"
              >
                <input
                  value={p.name}
                  onChange={(e) => updatePartner(idx, { name: e.target.value })}
                  placeholder="Brand name"
                  className="col-span-4 rounded border border-line-subtle bg-surface px-1.5 py-1 text-[11px] text-ink-heading"
                />
                <input
                  value={p.subtext ?? ""}
                  onChange={(e) =>
                    updatePartner(idx, { subtext: e.target.value })
                  }
                  placeholder="Subtext"
                  className="col-span-3 rounded border border-line-subtle bg-surface px-1.5 py-1 text-[11px] text-ink-body"
                />
                <input
                  value={p.logoUrl ?? ""}
                  onChange={(e) =>
                    updatePartner(idx, { logoUrl: e.target.value })
                  }
                  placeholder="/logo.svg (optional)"
                  className="col-span-4 rounded border border-line-subtle bg-surface px-1.5 py-1 text-[11px] text-ink-body"
                />
                <button
                  type="button"
                  aria-label="Remove partner"
                  onClick={() =>
                    onChangeConfig({
                      partnerItems: partners.filter((_, i) => i !== idx),
                    })
                  }
                  className="col-span-1 grid place-items-center text-ink-muted hover:text-status-error"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between gap-2 text-xs text-ink-body">
          <span>Show 3-Column Bento Grid below Marquee</span>
          <input
            type="checkbox"
            checked={cfg.showBentoGrid !== false}
            onChange={(e) =>
              onChangeConfig({ showBentoGrid: e.target.checked })
            }
            className="h-4 w-4 accent-primary"
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <input
            value={(cfg.stat1Value as string) ?? ""}
            onChange={(e) => onChangeConfig({ stat1Value: e.target.value })}
            placeholder="1K+"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.stat1Label as string) ?? ""}
            onChange={(e) => onChangeConfig({ stat1Label: e.target.value })}
            placeholder="Realized projects"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.stat2Value as string) ?? ""}
            onChange={(e) => onChangeConfig({ stat2Value: e.target.value })}
            placeholder="150K"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.stat2Label as string) ?? ""}
            onChange={(e) => onChangeConfig({ stat2Label: e.target.value })}
            placeholder="Active workflows"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <input
            value={(cfg.videoCtaLabel as string) ?? ""}
            onChange={(e) => onChangeConfig({ videoCtaLabel: e.target.value })}
            placeholder="Watch video"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.videoCtaHref as string) ?? ""}
            onChange={(e) => onChangeConfig({ videoCtaHref: e.target.value })}
            placeholder="/demos"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
        </div>

        <input
          value={(cfg.marqueeImageUrl as string) ?? ""}
          onChange={(e) => onChangeConfig({ marqueeImageUrl: e.target.value })}
          placeholder="Marquee ribbon image (/images/neuros-crimson-ribbon.jpg)"
          className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
        />
        <input
          value={(cfg.bentoCenterImageUrl as string) ?? ""}
          onChange={(e) =>
            onChangeConfig({ bentoCenterImageUrl: e.target.value })
          }
          placeholder="Center core image (/images/neuros-neural-core.jpg)"
          className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            value={(cfg.centerBrandLabel as string) ?? ""}
            onChange={(e) =>
              onChangeConfig({ centerBrandLabel: e.target.value })
            }
            placeholder="Center brand title"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.watermarkLabel as string) ?? ""}
            onChange={(e) => onChangeConfig({ watermarkLabel: e.target.value })}
            placeholder="Right vertical wordmark"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
        </div>
      </div>
    );
  }

  if (section.type === "problems_outcomes") {
    const customCaps = Array.isArray(cfg.capabilities)
      ? (cfg.capabilities as CapabilityColumnItem[])
      : [];
    return (
      <div className="space-y-2.5 border-t border-line-subtle pt-2.5">
        <div className="grid grid-cols-3 gap-2">
          <input
            value={(cfg.badgeLabel as string) ?? ""}
            onChange={(e) => onChangeConfig({ badgeLabel: e.target.value })}
            placeholder="/ about /"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.ctaLabel as string) ?? ""}
            onChange={(e) => onChangeConfig({ ctaLabel: e.target.value })}
            placeholder="Explore more"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.ctaHref as string) ?? ""}
            onChange={(e) => onChangeConfig({ ctaHref: e.target.value })}
            placeholder="/about"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
        </div>
        <textarea
          rows={2}
          value={(cfg.secondParagraph as string) ?? ""}
          onChange={(e) => onChangeConfig({ secondParagraph: e.target.value })}
          placeholder="Second editorial paragraph..."
          className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-body"
        />
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            4-Col Capabilities ({customCaps.length ? "Custom" : "Auto from CMS"})
          </span>
          <button
            type="button"
            onClick={() =>
              onChangeConfig({
                capabilities:
                  customCaps.length > 0
                    ? []
                    : [
                        {
                          id: "c1",
                          tag: "01",
                          title: "Neural Lead Triage",
                          description: "Instant enrichment & qualification.",
                        },
                        {
                          id: "c2",
                          tag: "02",
                          title: "Human Approval Gates",
                          description: "One-click review on sensitive steps.",
                        },
                        {
                          id: "c3",
                          tag: "03",
                          title: "CRM Synchronization",
                          description: "Zero duplicate records across tools.",
                        },
                        {
                          id: "c4",
                          tag: "04",
                          title: "Full Client Ownership",
                          description: "100% transparent code & runbooks.",
                        },
                      ],
              })
            }
            className="rounded border border-line px-2 py-0.5 text-[10px] font-semibold text-ink-heading"
          >
            {customCaps.length ? "Use CMS Services" : "Customize 4 Columns"}
          </button>
        </div>
        {customCaps.map((cap, idx) => (
          <div
            key={cap.id || idx}
            className="space-y-1 rounded-lg border border-line-subtle bg-surface-card p-2"
          >
            <div className="grid grid-cols-3 gap-1.5">
              <input
                value={cap.tag}
                onChange={(e) => {
                  const next = [...customCaps];
                  next[idx] = { ...cap, tag: e.target.value };
                  onChangeConfig({ capabilities: next });
                }}
                placeholder="Tag"
                className="rounded border border-line-subtle bg-surface px-2 py-1 text-[11px]"
              />
              <input
                value={cap.title}
                onChange={(e) => {
                  const next = [...customCaps];
                  next[idx] = { ...cap, title: e.target.value };
                  onChangeConfig({ capabilities: next });
                }}
                placeholder="Title"
                className="col-span-2 rounded border border-line-subtle bg-surface px-2 py-1 text-[11px]"
              />
            </div>
            <input
              value={cap.description}
              onChange={(e) => {
                const next = [...customCaps];
                next[idx] = { ...cap, description: e.target.value };
                onChangeConfig({ capabilities: next });
              }}
              placeholder="Description"
              className="w-full rounded border border-line-subtle bg-surface px-2 py-1 text-[11px]"
            />
          </div>
        ))}
      </div>
    );
  }

  if (section.type === "flagship_systems") {
    return (
      <div className="space-y-2 border-t border-line-subtle pt-2.5">
        <div className="grid grid-cols-3 gap-2">
          <input
            value={(cfg.badgeLabel as string) ?? ""}
            onChange={(e) => onChangeConfig({ badgeLabel: e.target.value })}
            placeholder="/ services /"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.ctaLabel as string) ?? ""}
            onChange={(e) => onChangeConfig({ ctaLabel: e.target.value })}
            placeholder="Explore more"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.ctaHref as string) ?? ""}
            onChange={(e) => onChangeConfig({ ctaHref: e.target.value })}
            placeholder="/services"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
        </div>
        <p className="text-[11px] text-ink-muted">
          Individual service rows come from{" "}
          <Link href="/admin/cms/services" className="text-primary underline">
            CMS → Services
          </Link>
          .
        </p>
      </div>
    );
  }

  if (section.type === "interactive_demos_preview") {
    return (
      <div className="space-y-2 border-t border-line-subtle pt-2.5">
        <input
          value={(cfg.bannerImageUrl as string) ?? ""}
          onChange={(e) => onChangeConfig({ bannerImageUrl: e.target.value })}
          placeholder="Banner artwork URL (/images/neuros-crimson-ribbon.jpg)"
          className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            value={(cfg.ctaLabel as string) ?? ""}
            onChange={(e) => onChangeConfig({ ctaLabel: e.target.value })}
            placeholder="Try live sandbox"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.ctaHref as string) ?? ""}
            onChange={(e) => onChangeConfig({ ctaHref: e.target.value })}
            placeholder="/demos"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
        </div>
        <label className="flex items-center justify-between gap-2 text-xs text-ink-body">
          <span>Also show interactive Lead Scorer widget below banner</span>
          <input
            type="checkbox"
            checked={cfg.showSandboxWidget === true}
            onChange={(e) =>
              onChangeConfig({ showSandboxWidget: e.target.checked })
            }
            className="h-4 w-4 accent-primary"
          />
        </label>
      </div>
    );
  }

  if (section.type === "case_studies_highlight") {
    return (
      <div className="space-y-2 border-t border-line-subtle pt-2.5">
        <div className="grid grid-cols-3 gap-2">
          <input
            value={(cfg.badgeLabel as string) ?? ""}
            onChange={(e) => onChangeConfig({ badgeLabel: e.target.value })}
            placeholder="/ projects /"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.ctaLabel as string) ?? ""}
            onChange={(e) => onChangeConfig({ ctaLabel: e.target.value })}
            placeholder="Explore more"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.ctaHref as string) ?? ""}
            onChange={(e) => onChangeConfig({ ctaHref: e.target.value })}
            placeholder="/case-studies"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            value={
              typeof cfg.counterValue === "number" ? cfg.counterValue : ""
            }
            onChange={(e) =>
              onChangeConfig({
                counterValue: e.target.value
                  ? Number.parseInt(e.target.value, 10)
                  : undefined,
              })
            }
            placeholder="Auto count from CMS"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.counterLabel as string) ?? ""}
            onChange={(e) => onChangeConfig({ counterLabel: e.target.value })}
            placeholder="Published blueprints"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
        </div>
        <input
          value={(cfg.hoverImageUrl as string) ?? ""}
          onChange={(e) => onChangeConfig({ hoverImageUrl: e.target.value })}
          placeholder="Hover backdrop URL (/images/neuros-crimson-ribbon.jpg)"
          className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
        />
        <p className="text-[11px] text-ink-muted">
          Project cards come from{" "}
          <Link
            href="/admin/cms/case-studies"
            className="text-primary underline"
          >
            CMS → Case Studies
          </Link>
          .
        </p>
      </div>
    );
  }

  if (section.type === "how_it_works") {
    return (
      <div className="space-y-2 border-t border-line-subtle pt-2.5">
        <label className="block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
          Section Layout Mode
        </label>
        <select
          value={(cfg.displayMode as string) ?? "team"}
          onChange={(e) => onChangeConfig({ displayMode: e.target.value })}
          className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
        >
          <option value="team">
            Neuros / team / Showcase (from CMS → Team)
          </option>
          <option value="process">4-Phase Delivery Process</option>
        </select>
      </div>
    );
  }

  if (section.type === "faq_section") {
    return (
      <div className="space-y-2 border-t border-line-subtle pt-2.5">
        <label className="block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
          Section Layout Mode
        </label>
        <select
          value={(cfg.displayMode as string) ?? "blog"}
          onChange={(e) => onChangeConfig({ displayMode: e.target.value })}
          className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
        >
          <option value="blog">
            Neuros / blog / Dated Rows (from CMS → Blog)
          </option>
          <option value="faq">FAQ Accordion (from CMS → FAQs)</option>
        </select>
        <div className="grid grid-cols-3 gap-2">
          <input
            value={(cfg.badgeLabel as string) ?? ""}
            onChange={(e) => onChangeConfig({ badgeLabel: e.target.value })}
            placeholder="/ blog /"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.ctaLabel as string) ?? ""}
            onChange={(e) => onChangeConfig({ ctaLabel: e.target.value })}
            placeholder="More articles"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.ctaHref as string) ?? ""}
            onChange={(e) => onChangeConfig({ ctaHref: e.target.value })}
            placeholder="/blog"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
        </div>
      </div>
    );
  }

  if (section.type === "cta_banner") {
    return (
      <div className="border-t border-line-subtle pt-2.5">
        <label className="flex items-center justify-between gap-2 text-xs text-ink-body">
          <span>Show standalone CTA banner above Footer</span>
          <input
            type="checkbox"
            checked={cfg.showStandaloneCta === true}
            onChange={(e) =>
              onChangeConfig({ showStandaloneCta: e.target.checked })
            }
            className="h-4 w-4 accent-primary"
          />
        </label>
      </div>
    );
  }

  return null;
}
