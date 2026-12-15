"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import "@/styles/home-hero.css";
import {
  DEFAULT_HERO_CANVAS_CONFIG,
  normalizeHeroCanvasConfig,
  type HeroCanvasConfig,
} from "@/types/hero-canvas";
import type { PartnerMarkItem } from "@/features/home/home-defaults";
import { HomePartnerRow } from "@/components/sections/home/HomeShared";
import { WaveText } from "@/components/animations/WaveText";
import { MontolabPixelCutMSvg } from "@/components/ui/BrandMark";

export interface PinnedHeroProps {
  companyName?: string;
  tagline?: string;
  primaryCtaLabel?: string;
  primaryCtaHref?: string;
  secondaryCtaLabel?: string;
  secondaryCtaHref?: string;
  headlineOverride?: string;
  subtitleOverride?: string;
  heroCanvas?: Partial<HeroCanvasConfig> | Record<string, unknown>;
  partnerItems?: PartnerMarkItem[];
  canvasPositionDragMode?: boolean;
  onGlobePositionChange?: (offsetX: number, offsetY: number) => void;
}

type CommandTabId = "overview" | "leads" | "workflows" | "support" | "reports";

interface CommandViewData {
  id: CommandTabId;
  label: string;
  metrics: [
    { label: string; value: string; delta: string },
    { label: string; value: string; delta: string },
    { label: string; value: string; delta: string },
  ];
  chartTitle: string;
  chartPathLine: string;
  chartPathArea: string;
  runsTitle: string;
  runs: Array<{
    name: string;
    status: "Done" | "Needs approval";
  }>;
}

const COMMAND_VIEWS: CommandViewData[] = [
  {
    id: "overview",
    label: "Overview",
    metrics: [
      { label: "Avg. response", value: "1.8 min", delta: "faster than last week" },
      { label: "Leads handled", value: "2,481", delta: "this month" },
      { label: "Hours saved", value: "126 h", delta: "this month" },
    ],
    chartTitle: "Enquiries answered",
    chartPathLine:
      "M 18 134 C 68 132, 95 128, 132 110 C 168 92, 205 98, 248 92 C 292 86, 326 98, 362 84 C 398 70, 420 46, 466 44 C 504 42, 524 44, 546 34",
    chartPathArea:
      "M 18 134 C 68 132, 95 128, 132 110 C 168 92, 205 98, 248 92 C 292 86, 326 98, 362 84 C 398 70, 420 46, 466 44 C 504 42, 524 44, 546 34 L 546 158 L 18 158 Z",
    runsTitle: "Recent runs",
    runs: [
      { name: "Lead scored", status: "Done" },
      { name: "CRM updated", status: "Done" },
      { name: "Quote reply", status: "Needs approval" },
      { name: "WhatsApp alert", status: "Done" },
    ],
  },
  {
    id: "leads",
    label: "Leads",
    metrics: [
      { label: "Qualified today", value: "38", delta: "scored automatically" },
      { label: "CRM sync rate", value: "100%", delta: "zero duplicate deals" },
      { label: "Owner brief SLA", value: "42 sec", delta: "avg. delivery" },
    ],
    chartTitle: "Qualified inbound leads",
    chartPathLine:
      "M 18 138 C 72 130, 108 118, 152 108 C 198 98, 238 88, 286 78 C 334 68, 382 64, 434 48 C 478 36, 514 38, 546 28",
    chartPathArea:
      "M 18 138 C 72 130, 108 118, 152 108 C 198 98, 238 88, 286 78 C 334 68, 382 64, 434 48 C 478 36, 514 38, 546 28 L 546 158 L 18 158 Z",
    runsTitle: "Recent lead actions",
    runs: [
      { name: "Web form validated", status: "Done" },
      { name: "HubSpot deal created", status: "Done" },
      { name: "Custom scope quote", status: "Needs approval" },
      { name: "Calendar link sent", status: "Done" },
    ],
  },
  {
    id: "workflows",
    label: "Workflows",
    metrics: [
      { label: "Active workflows", value: "12", delta: "all healthy" },
      { label: "Steps executed", value: "9,840", delta: "this month" },
      { label: "Failed handoffs", value: "0", delta: "retry queue clear" },
    ],
    chartTitle: "Automated workflow runs",
    chartPathLine:
      "M 18 128 C 64 124, 110 116, 156 102 C 204 88, 244 94, 294 76 C 344 58, 392 62, 444 42 C 488 32, 518 34, 546 26",
    chartPathArea:
      "M 18 128 C 64 124, 110 116, 156 102 C 204 88, 244 94, 294 76 C 344 58, 392 62, 444 42 C 488 32, 518 34, 546 26 L 546 158 L 18 158 Z",
    runsTitle: "Workflow stages",
    runs: [
      { name: "Incoming customer enquiry", status: "Done" },
      { name: "Lead qualification", status: "Done" },
      { name: "Optional human approval", status: "Needs approval" },
      { name: "Completed workflow", status: "Done" },
    ],
  },
  {
    id: "support",
    label: "Support inbox",
    metrics: [
      { label: "First reply", value: "54 sec", delta: "approved SOPs only" },
      { label: "Auto-answered", value: "74%", delta: "routine questions" },
      { label: "Escalated cleanly", value: "26%", delta: "with full summary" },
    ],
    chartTitle: "Support threads triaged",
    chartPathLine:
      "M 18 132 C 70 126, 118 112, 164 106 C 212 100, 258 84, 308 74 C 358 64, 404 54, 456 46 C 496 40, 522 36, 546 30",
    chartPathArea:
      "M 18 132 C 70 126, 118 112, 164 106 C 212 100, 258 84, 308 74 C 358 64, 404 54, 456 46 C 496 40, 522 36, 546 30 L 546 158 L 18 158 Z",
    runsTitle: "Latest inbox triage",
    runs: [
      { name: "Hours & booking FAQ", status: "Done" },
      { name: "Onboarding checklist", status: "Done" },
      { name: "Refund exception", status: "Needs approval" },
      { name: "Slack team summary", status: "Done" },
    ],
  },
  {
    id: "reports",
    label: "Reports",
    metrics: [
      { label: "Weekly digest", value: "Sent", delta: "every Monday 8am" },
      { label: "Pipeline hygiene", value: "99.4%", delta: "fields complete" },
      { label: "Audit log trail", value: "100%", delta: "client-owned" },
    ],
    chartTitle: "Team hours reclaimed",
    chartPathLine:
      "M 18 140 C 68 134, 114 124, 162 112 C 210 100, 256 90, 306 76 C 356 62, 404 52, 454 40 C 496 32, 524 30, 546 24",
    chartPathArea:
      "M 18 140 C 68 134, 114 124, 162 112 C 210 100, 256 90, 306 76 C 356 62, 404 52, 454 40 C 496 32, 524 30, 546 24 L 546 158 L 18 158 Z",
    runsTitle: "Scheduled reports",
    runs: [
      { name: "Response-time summary", status: "Done" },
      { name: "Source ROI breakdown", status: "Done" },
      { name: "Quarterly scope review", status: "Needs approval" },
      { name: "Backup verification", status: "Done" },
    ],
  },
];

export function PinnedHero({
  primaryCtaLabel,
  primaryCtaHref,
  secondaryCtaLabel,
  secondaryCtaHref,
  headlineOverride,
  subtitleOverride,
  heroCanvas: rawHeroCanvas,
  partnerItems,
}: PinnedHeroProps) {
  const [activeTab, setActiveTab] = useState<CommandTabId>("overview");
  const [repeatVisit, setRepeatVisit] = useState(false);
  const [veOverride, setVeOverride] = useState<{
    headline?: string;
    subtitle?: string;
    ctaLabel?: string;
    ctaHref?: string;
    heroCanvas?: Record<string, unknown>;
    dragMode?: boolean;
  } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!window.location.search.includes("ve=1")) return;
    const onHeroSync = (e: Event) => {
      const detail = (
        e as CustomEvent<{
          section?: {
            title?: string;
            subtitle?: string;
            config?: Record<string, unknown>;
          };
          canvasPositionDragMode?: boolean;
        }>
      ).detail;
      const sec = detail?.section;
      if (sec) {
        // Editor-only: loaded on demand so the home-page defaults never ship in the public bundle.
        void import("@/features/home/home-section-props").then(({ resolveHeroPreviewText }) => {
        const text = resolveHeroPreviewText(sec);
        setVeOverride({
          headline: text.headline,
          subtitle: text.subtitle,
          ctaLabel: text.ctaLabel,
          ctaHref: text.ctaHref,
          heroCanvas:
            (sec.config?.heroCanvas as Record<string, unknown> | undefined) ??
            undefined,
          dragMode: Boolean(detail?.canvasPositionDragMode),
        });
        });
      }
    };
    window.addEventListener("montolab:ve-hero-update", onHeroSync);
    return () =>
      window.removeEventListener("montolab:ve-hero-update", onHeroSync);
  }, []);

  const canvasCfg = normalizeHeroCanvasConfig(
    veOverride?.heroCanvas ?? rawHeroCanvas ?? DEFAULT_HERO_CANVAS_CONFIG
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      if (window.sessionStorage.getItem("of_hero_seen") === "1") {
        setRepeatVisit(true);
      } else {
        window.sessionStorage.setItem("of_hero_seen", "1");
      }
    } catch {
      // Ignore storage restrictions in private browsing
    }

    const onVisibility = () => {
      if (document.hidden) return;
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const currentView =
    COMMAND_VIEWS.find((v) => v.id === activeTab) ?? COMMAND_VIEWS[0];

  const effectivePrimaryHref =
    veOverride?.ctaHref?.trim() ||
    primaryCtaHref?.trim() ||
    "/contact?intent=call";
  const effectiveSecondaryHref =
    canvasCfg.videoPillHref?.trim() ||
    secondaryCtaHref?.trim() ||
    "/demos";
  const resolvedPrimaryLabel = veOverride?.ctaLabel?.trim() || primaryCtaLabel;
  const effectivePrimaryText =
    resolvedPrimaryLabel?.trim() || "Book a free workflow review";
  const effectiveSecondaryText =
    canvasCfg.videoPillLabel?.trim() ||
    secondaryCtaLabel?.trim() ||
    "See live demo";

  const customTitleTrimmed =
    (veOverride?.headline ?? headlineOverride)?.trim() || "";
  const resolvedSubtitle =
    (veOverride?.subtitle ?? subtitleOverride)?.trim() || "";
  const legacyDefaultTitle = "Automate the work. Accelerate the business.";
  const useCustomTitle =
    Boolean(customTitleTrimmed) && customTitleTrimmed !== legacyDefaultTitle;

  const inlinePillArt =
    canvasCfg.heroMediaUrl?.trim() || "/images/mt-ribbon-flow.jpg";
  const widePillArt =
    canvasCfg.videoPillImageUrl?.trim() ||
    canvasCfg.heroMediaUrl?.trim() ||
    "/images/mt-ribbon-flow.jpg";
  const hasExplicitEyebrow = Boolean(canvasCfg.eyebrowOverride?.trim());

  const [videoModalOpen, setVideoModalOpen] = useState(false);

  return (
    <section
      aria-label="Montolab workflow automation hero"
      data-hero-repeat={repeatVisit ? "true" : "false"}
      style={
        {
          "--mt-hero-glow-intensity": canvasCfg.glowIntensity,
        } as React.CSSProperties
      }
      className="of-hero-shell mt-home-hero mt-light-surface relative overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="of-hero-glow pointer-events-none absolute inset-0"
      />
      <div
        aria-hidden="true"
        className="of-hero-grid pointer-events-none absolute inset-x-0 bottom-0 h-[56%]"
      />
      {/* First-visit entrance (<1.2s, CSS only). Shown only when the pre-paint
          motion script set html[data-of-intro="play"] (first visit this session,
          motion allowed). Decorative layer: never covers or delays the h1. */}
      <div aria-hidden="true" className="of-hero-intro pointer-events-none absolute inset-0">
        <span className="of-hero-intro-signal" />
        <span className="of-hero-intro-mark">
          <MontolabPixelCutMSvg className="h-full w-full" />
        </span>
      </div>

      <div className="mt-hero-inner relative z-10 mx-auto max-w-[1260px] px-4 sm:px-6 lg:px-8">
        <div className="mt-hero-copy">
          {hasExplicitEyebrow && (
            <div
              data-reveal="fade"
              style={{ "--d": 0 } as React.CSSProperties}
              className="mt-hero-eyebrow mb-5 inline-flex max-w-full items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium"
            >
              <span className="truncate">
                {canvasCfg.eyebrowOverride?.trim() ||
                  "AI automation for service businesses"}
              </span>
            </div>
          )}

          <div
            className={`mt-hero-headline-stage ${
              canvasCfg.showHeroMedia !== false ? "has-inline-pill" : ""
            }`}
          >
            <h1
              data-reveal="heading"
              style={{ "--d": 1 } as React.CSSProperties}
              className="mt-hero-title font-display"
            >
              {canvasCfg.showHeroMedia !== false && (
                <span className="mt-hero-line1-spacer" aria-hidden="true" />
              )}
              {useCustomTitle ? (
                <WaveText text={customTitleTrimmed} />
              ) : (
                <>
                  <span>Automate the work. </span>
                  <span className="of-hero-gradient-text">
                    Accelerate the business.
                  </span>
                </>
              )}
            </h1>

            {canvasCfg.showHeroMedia !== false && (
              <div className="mt-hero-media" aria-hidden="true">
                <div
                  data-mt-parallax="10"
                  className="mt-hero-media-small"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={inlinePillArt}
                    alt=""
                    width={164}
                    height={60}
                    decoding="async"
                    fetchPriority="low"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="mt-hero-bottom-grid">
            <div className="mt-hero-right-col">
              <p
                data-reveal=""
                style={{ "--d": 2 } as React.CSSProperties}
                className="mt-hero-description"
              >
                {resolvedSubtitle ||
                  "AI workflows that answer every lead, update your CRM and alert your team, with a person approving the important steps."}
              </p>

              <div
                data-reveal=""
                style={{ "--d": 3 } as React.CSSProperties}
                className="mt-hero-actions"
              >
                <Link
                  href={effectivePrimaryHref}
                  className="mt-hero-discover-btn mt-button mt-button-primary"
                >
                  <span className="mt-hero-chevron mt-button-own-chev" aria-hidden="true">
                    ›
                  </span>
                  <span>{effectivePrimaryText}</span>
                </Link>

                {canvasCfg.showHeroMedia === false && (
                  <Link
                    href={effectiveSecondaryHref}
                    className="mt-hero-secondary-pill mt-button mt-button-secondary"
                  >
                    {effectiveSecondaryText}
                  </Link>
                )}
              </div>
            </div>

            {canvasCfg.showHeroMedia !== false && (
              <div className="mt-hero-left-col">
                {canvasCfg.heroVideoUrl ? (
                  <button
                    type="button"
                    onClick={() => setVideoModalOpen(true)}
                    data-mt-parallax="12"
                    className="mt-hero-media-wide group"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={widePillArt}
                      alt=""
                      aria-hidden="true"
                      width={348}
                      height={76}
                      loading="lazy"
                      decoding="async"
                    />
                    <span className="mt-hero-video-scrim" aria-hidden="true" />
                    <span className="mt-hero-video-content">
                      <span className="mt-hero-play-ring" aria-hidden="true">
                        <svg
                          viewBox="0 0 16 16"
                          className="h-3 w-3 translate-x-[1px]"
                          fill="currentColor"
                        >
                          <path d="M4.5 3.2L12.5 8L4.5 12.8V3.2Z" />
                        </svg>
                      </span>
                      <span>{effectiveSecondaryText}</span>
                    </span>
                  </button>
                ) : (
                  <Link
                    href={effectiveSecondaryHref}
                    data-mt-parallax="12"
                    className="mt-hero-media-wide group"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={widePillArt}
                      alt=""
                      aria-hidden="true"
                      width={348}
                      height={76}
                      loading="lazy"
                      decoding="async"
                    />
                    <span className="mt-hero-video-scrim" aria-hidden="true" />
                    <span className="mt-hero-video-content">
                      <span className="mt-hero-play-ring" aria-hidden="true">
                        <svg
                          viewBox="0 0 16 16"
                          className="h-3 w-3 translate-x-[1px]"
                          fill="currentColor"
                        >
                          <path d="M4.5 3.2L12.5 8L4.5 12.8V3.2Z" />
                        </svg>
                      </span>
                      <span>{effectiveSecondaryText}</span>
                    </span>
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Partner strip at the bottom of the hero */}
        {partnerItems && partnerItems.length > 0 && (
          <div data-reveal="" className="mt-hero-partner-dock">
            <HomePartnerRow partners={partnerItems} />
          </div>
        )}

        {videoModalOpen && canvasCfg.heroVideoUrl && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Showcase video"
            className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setVideoModalOpen(false)}
          >
            <div
              className="relative w-full max-w-4xl overflow-hidden rounded-[24px] bg-[var(--mt-dark-island-surface)] p-2 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-2 flex justify-end px-2 pt-1">
                <button
                  type="button"
                  onClick={() => setVideoModalOpen(false)}
                  className="mt-button mt-button-secondary mt-button-on-dark px-3 py-1 text-xs font-medium"
                >
                  Close
                </button>
              </div>
              <video
                src={canvasCfg.heroVideoUrl}
                controls
                autoPlay
                playsInline
                className="aspect-video w-full rounded-[18px] bg-black"
              />
            </div>
          </div>
        )}

        {/* Dual-Mode Live HTML/CSS/SVG "Workflow command center" Bento Window */}
        {canvasCfg.showCommandCenter && (
          <div
            data-card-motion-id="home-command-window"
            data-scroll-card=""
            style={{ "--d": 2 } as React.CSSProperties}
            className="of-command-window of-command-window-3d mx-auto mt-10 max-w-[1020px] overflow-hidden rounded-[22px] border border-line-strong/80 bg-surface-elevated/95 text-ink-heading shadow-elevated backdrop-blur-xl sm:mt-14"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-muted/80 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--mt-color-electric)] opacity-80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--mt-color-accent)] opacity-80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--mt-color-primary)] opacity-80" />
                </div>
                <span className="text-xs font-semibold text-ink-heading">
                  Workflow command center
                </span>
              </div>

              <span
                title="Illustrative preview metrics — not a client performance claim"
                className="inline-flex items-center rounded-full border border-[color-mix(in_srgb,var(--mt-color-warning)_35%,transparent)] bg-[color-mix(in_srgb,var(--mt-color-warning)_10%,transparent)] px-2.5 py-0.5 text-[0.68rem] font-semibold text-status-warning"
              >
                Sample data
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12">
              <div
                role="group"
                aria-label="Command center views"
                className="flex gap-1.5 overflow-x-auto border-b border-line bg-surface/70 p-2.5 sm:p-3 md:col-span-3 md:flex-col md:border-b-0 md:border-r md:p-4"
              >
                {COMMAND_VIEWS.map((tab) => {
                  const active = tab.id === activeTab;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`min-h-[40px] shrink-0 rounded-xl px-3.5 py-2 text-left text-xs font-medium transition-all sm:text-[0.82rem] ${
                        active
                          ? "bg-accent-subtle font-semibold text-primary shadow-xs"
                          : "text-ink-muted hover:bg-surface-muted hover:text-ink-heading"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-4 p-4 sm:p-6 md:col-span-9">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-3.5">
                  {currentView.metrics.map((metric) => (
                    <div
                      key={metric.label}
                      className="rounded-[16px] border border-line bg-surface-card p-4 shadow-card"
                    >
                      <p className="text-xs text-ink-muted">{metric.label}</p>
                      <p className="mt-1.5 font-display text-2xl font-bold tracking-tight text-ink-heading sm:text-[1.7rem]">
                        {metric.value}
                      </p>
                      <p className="mt-1 text-xs font-semibold text-status-success">
                        {metric.delta}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
                  <div className="rounded-[16px] border border-line bg-surface-card p-4 sm:p-5 lg:col-span-8">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-ink-heading">
                        {currentView.chartTitle}
                      </p>
                      <span className="text-[0.68rem] text-ink-muted">
                        Last 30 days (sample)
                      </span>
                    </div>

                    <div className="mt-3">
                      <svg
                        viewBox="0 0 560 164"
                        className="h-32 w-full overflow-visible sm:h-40"
                        role="img"
                        aria-label={`${currentView.chartTitle} sample trend chart`}
                      >
                        <defs>
                          <linearGradient
                            id="ofHeroAreaGrad"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor="#C823FF"
                              stopOpacity="0.34"
                            />
                            <stop
                              offset="55%"
                              stopColor="#FF7023"
                              stopOpacity="0.12"
                            />
                            <stop
                              offset="100%"
                              stopColor="#FF7023"
                              stopOpacity="0"
                            />
                          </linearGradient>
                          <linearGradient
                            id="ofHeroStrokeGrad"
                            x1="0"
                            y1="0"
                            x2="1"
                            y2="0"
                          >
                            <stop offset="0%" stopColor="#FF7023" />
                            <stop offset="52%" stopColor="#BF4A91" />
                            <stop offset="100%" stopColor="#C823FF" />
                          </linearGradient>
                        </defs>

                        <line
                          x1="18"
                          y1="48"
                          x2="546"
                          y2="48"
                          stroke="var(--mt-color-border)"
                          strokeDasharray="3 5"
                        />
                        <line
                          x1="18"
                          y1="98"
                          x2="546"
                          y2="98"
                          stroke="var(--mt-color-border)"
                          strokeDasharray="3 5"
                        />
                        <line
                          x1="18"
                          y1="148"
                          x2="546"
                          y2="148"
                          stroke="var(--mt-color-border)"
                        />

                        <path
                          d={currentView.chartPathArea}
                          fill="url(#ofHeroAreaGrad)"
                        />
                        <path
                          d={currentView.chartPathLine}
                          fill="none"
                          stroke="url(#ofHeroStrokeGrad)"
                          strokeWidth="2.75"
                          strokeLinecap="round"
                        />
                      </svg>
                    </div>
                  </div>

                  <div className="rounded-[16px] border border-line bg-surface-card p-4 sm:p-5 lg:col-span-4">
                    <p className="text-xs font-semibold text-ink-heading">
                      {currentView.runsTitle}
                    </p>
                    <ul className="mt-3.5 space-y-3">
                      {currentView.runs.map((run) => {
                        const needsApproval = run.status === "Needs approval";
                        return (
                          <li
                            key={run.name}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="truncate text-ink-body">
                              {run.name}
                            </span>
                            <span
                              className={`shrink-0 font-semibold ${
                                needsApproval
                                  ? "text-status-warning"
                                  : "text-status-success"
                              }`}
                            >
                              {run.status}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
