"use client";

import React from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import type { PageSectionBlock } from "@/types/content";
import { ProjectCardsEditor } from "@/features/admin/page-builder/ProjectCardsEditor";
import { FaqHeadingControls } from "@/features/admin/page-builder/FaqHeadingControls";
import {
  DEFAULT_PARTNER_MARKS,
  type CapabilityColumnItem,
  type PartnerMarkItem,
} from "@/features/home/home-defaults";
import { SITE_LINKS_LIST_ID } from "@/features/admin/pages/SiteLinksDatalist";

const DEFAULT_BRAND_INTEGRATIONS: CapabilityColumnItem[] = [
  {
    id: "cap-1",
    tag: "01",
    title: "CRM Lead Routing",
    description:
      "Capture, score, and route high-intent enquiries into your CRM within seconds with complete auditability.",
    glyphKey: "crm",
  },
  {
    id: "cap-2",
    tag: "02",
    title: "Grounded SOP Support",
    description:
      "Answer routine customer questions strictly from approved SOPs while escalating sensitive threads to your team.",
    glyphKey: "inbox",
  },
  {
    id: "cap-3",
    tag: "03",
    title: "Cross-System Sync",
    description:
      "Keep calendars, CRMs, ticketing desks, and notifications synchronized without brittle manual handoffs.",
    glyphKey: "sync",
  },
  {
    id: "cap-4",
    tag: "04",
    title: "Approval Guardrails",
    description:
      "Every critical action supports human-in-the-loop review, transparent logs, and complete client ownership.",
    glyphKey: "guardrail",
  },
];

interface HomeSectionControlsProps {
  section: PageSectionBlock;
  onChangeConfig: (patch: Record<string, unknown>) => void;
}

export function HomeSectionControls({
  section,
  onChangeConfig,
}: HomeSectionControlsProps) {
  const cfg = section.config ?? {};

  if (section.type === "hero") {
    return (
      <div className="space-y-2.5 border-t border-line-subtle pt-2.5">
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-[11px] text-ink-muted">
            Primary Pill Label
            <input
              value={(cfg.ctaLabel as string) ?? ""}
              onChange={(e) => onChangeConfig({ ctaLabel: e.target.value })}
              placeholder="Discover"
              className="mt-1 w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
            />
          </label>
          <label className="block text-[11px] text-ink-muted">
            Primary Pill URL
            <input
              value={(cfg.ctaHref as string) ?? ""}
              onChange={(e) => onChangeConfig({ ctaHref: e.target.value })}
              list={SITE_LINKS_LIST_ID} placeholder="/services"
              className="mt-1 w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
            />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-[11px] text-ink-muted">
            Watch-Video Pill Label
            <input
              value={(cfg.secondaryCtaLabel as string) ?? ""}
              onChange={(e) =>
                onChangeConfig({ secondaryCtaLabel: e.target.value })
              }
              placeholder="Explore demos"
              className="mt-1 w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
            />
          </label>
          <label className="block text-[11px] text-ink-muted">
            Watch-Video Fallback URL
            <input
              value={(cfg.secondaryCtaHref as string) ?? ""}
              onChange={(e) =>
                onChangeConfig({ secondaryCtaHref: e.target.value })
              }
              list={SITE_LINKS_LIST_ID} placeholder="/demos"
              className="mt-1 w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
            />
          </label>
        </div>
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
              Hero Partner Strip Logos ({partners.length})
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
            placeholder="100%"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.stat1Label as string) ?? ""}
            onChange={(e) => onChangeConfig({ stat1Label: e.target.value })}
            placeholder="Client-owned credentials & SOPs"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.stat2Value as string) ?? ""}
            onChange={(e) => onChangeConfig({ stat2Value: e.target.value })}
            placeholder="4"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.stat2Label as string) ?? ""}
            onChange={(e) => onChangeConfig({ stat2Label: e.target.value })}
            placeholder="Structured delivery phases"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <input
            value={(cfg.videoCtaLabel as string) ?? ""}
            onChange={(e) => onChangeConfig({ videoCtaLabel: e.target.value })}
            placeholder="Explore demos"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.videoCtaHref as string) ?? ""}
            onChange={(e) => onChangeConfig({ videoCtaHref: e.target.value })}
            list={SITE_LINKS_LIST_ID} placeholder="/demos"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
        </div>

        <input
          value={(cfg.marqueeImageUrl as string) ?? ""}
          onChange={(e) => onChangeConfig({ marqueeImageUrl: e.target.value })}
          placeholder="Marquee ribbon image (/images/mt-ribbon-flow.jpg)"
          className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
        />
        <input
          value={(cfg.bentoArchitectImageUrl as string) ?? ""}
          onChange={(e) =>
            onChangeConfig({ bentoArchitectImageUrl: e.target.value })
          }
          placeholder="Top-left architect card (/images/mt-architect-grid.jpg)"
          className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
        />
        <input
          value={(cfg.bentoCenterImageUrl as string) ?? ""}
          onChange={(e) =>
            onChangeConfig({ bentoCenterImageUrl: e.target.value })
          }
          placeholder="Center core image (/images/mt-systems-core.jpg)"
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
    const activeCaps =
      customCaps.length > 0 ? customCaps : DEFAULT_BRAND_INTEGRATIONS;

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
            list={SITE_LINKS_LIST_ID} placeholder="/about"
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
        <textarea
          rows={2}
          value={(cfg.integrationsHeading as string) ?? ""}
          onChange={(e) =>
            onChangeConfig({ integrationsHeading: e.target.value })
          }
          placeholder="Documented architecture, client-owned credentials,&#10;and measurable handovers"
          className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
        />
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            4 Brand Integration Columns (
            {customCaps.length ? "Custom" : "Default Montolab"})
          </span>
          <button
            type="button"
            onClick={() =>
              onChangeConfig({
                capabilities:
                  customCaps.length > 0 ? [] : DEFAULT_BRAND_INTEGRATIONS,
              })
            }
            className="rounded border border-line px-2 py-0.5 text-[10px] font-semibold text-ink-heading"
          >
            {customCaps.length ? "Reset Defaults" : "Edit 4 Columns"}
          </button>
        </div>
        {customCaps.length > 0 &&
          activeCaps.map((cap, idx) => (
            <div
              key={cap.id || idx}
              className="space-y-1 rounded-lg border border-line-subtle bg-surface-card p-2"
            >
              <div className="grid grid-cols-3 gap-1.5">
                <select
                  value={cap.glyphKey ?? "crm"}
                  onChange={(e) => {
                    const next = [...activeCaps];
                    next[idx] = {
                      ...cap,
                      glyphKey: e.target.value as CapabilityColumnItem["glyphKey"],
                    };
                    onChangeConfig({ capabilities: next });
                  }}
                  className="rounded border border-line-subtle bg-surface px-1.5 py-1 text-[11px]"
                >
                  <option value="crm">CRM Pipeline</option>
                  <option value="inbox">Grounded Inbox</option>
                  <option value="sync">Webhook Sync</option>
                  <option value="guardrail">Approval Guardrail</option>
                </select>
                <input
                  value={cap.title}
                  onChange={(e) => {
                    const next = [...activeCaps];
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
                  const next = [...activeCaps];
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
            list={SITE_LINKS_LIST_ID} placeholder="/services"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
        </div>
        <p className="text-[11px] text-ink-muted">
          Individual service rows come from{" "}
          <Link href="/admin/cms" className="text-primary underline">
            Content Studio → Services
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
          placeholder="Banner artwork URL (/images/mt-workflow-tubes.jpg)"
          className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            value={(cfg.ctaLabel as string) ?? ""}
            onChange={(e) => onChangeConfig({ ctaLabel: e.target.value })}
            placeholder="Optional CTA label"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.ctaHref as string) ?? ""}
            onChange={(e) => onChangeConfig({ ctaHref: e.target.value })}
            list={SITE_LINKS_LIST_ID} placeholder="/demos"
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
            list={SITE_LINKS_LIST_ID} placeholder="/case-studies"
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
            placeholder="4"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.counterLabel as string) ?? ""}
            onChange={(e) => onChangeConfig({ counterLabel: e.target.value })}
            placeholder="Core workflow domains"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
        </div>
        <input
          value={(cfg.hoverImageUrl as string) ?? ""}
          onChange={(e) => onChangeConfig({ hoverImageUrl: e.target.value })}
          placeholder="Hover backdrop URL (/images/mt-ribbon-flow.jpg)"
          className="w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading"
        />
        <ProjectCardsEditor
          value={cfg.projectCards}
          onChange={(projectCards) => onChangeConfig({ projectCards })}
        />
        <p className="text-[11px] text-ink-muted">
          Without custom cards, cards come from{" "}
          <Link href="/admin/cms" className="text-primary underline">
            Content Studio → Case Studies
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
            Montolab / team / 5-Card Staggered Masonry (from CMS → Team)
          </option>
          <option value="process">4-Phase Delivery Process</option>
        </select>

        <div className="grid grid-cols-3 gap-2">
          <input
            value={(cfg.badgeLabel as string) ?? ""}
            onChange={(e) => onChangeConfig({ badgeLabel: e.target.value })}
            placeholder="/ team /"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.ctaLabel as string) ?? ""}
            onChange={(e) => onChangeConfig({ ctaLabel: e.target.value })}
            placeholder="More about"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.ctaHref as string) ?? ""}
            onChange={(e) => onChangeConfig({ ctaHref: e.target.value })}
            list={SITE_LINKS_LIST_ID} placeholder="/team"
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
            placeholder="1"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
          <input
            value={(cfg.counterLabel as string) ?? ""}
            onChange={(e) => onChangeConfig({ counterLabel: e.target.value })}
            placeholder="Founder-led architecture practice"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
        </div>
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
            Montolab / blog / Editorial Island (from CMS → Blog)
          </option>
          <option value="faq">FAQ Accordion (from CMS → FAQs)</option>
        </select>
        {cfg.displayMode === "faq" ? (
          <FaqHeadingControls cfg={cfg} onChangeConfig={onChangeConfig} />
        ) : (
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
            list={SITE_LINKS_LIST_ID} placeholder="/blog"
            className="rounded-lg border border-line-subtle bg-surface-card px-2 py-1.5 text-xs text-ink-heading"
          />
        </div>
        )}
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
