"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  Save,
  Send,
} from "lucide-react";
import type { SiteSettings } from "@/types/content";
import type { OwnerValues } from "@/lib/owner-config";
import { resolvePricingConfig } from "@/features/pricing/default-pricing";
import { PricingSettingsEditor } from "./PricingSettingsEditor";
import { NavbarStyleEditor } from "./NavbarStyleEditor";
import { resolveNavbarStyleSettings } from "./navbar-style-defaults";
import { FooterStyleEditor } from "./FooterStyleEditor";
import { BusinessSettingsPanel } from "./site-settings/BusinessSettingsPanel";
import { NavigationMenuEditor } from "./site-settings/NavigationMenuEditor";
import { NotFoundPageEditor } from "./site-settings/NotFoundPageEditor";
import {
  settingsSections as allSettingsSections,
  type PreviewViewport,
  type SiteSettingsSection,
} from "./site-settings/site-settings-config";
import { fetchLatestSettingsDraft, mergeChangedSettings } from "./site-settings/merge-settings";
import { useLivePublishCheck } from "./live-publish/use-live-publish-check";
import { LivePublishStatus } from "./live-publish/LivePublishStatus";

interface SiteSettingsClientProps {
  initialSettings: SiteSettings;
  initialOwnerValues: OwnerValues;
  /** Phase 35: Admin → Site settings shows business/pricing/404 only (header & footer are theme). */
  sections?: SiteSettingsSection[];
  initialSection?: SiteSettingsSection;
}

export function SiteSettingsClient({
  initialSettings,
  initialOwnerValues,
  sections,
  initialSection,
}: SiteSettingsClientProps) {
  const settingsSections = useMemo(
    () =>
      sections
        ? allSettingsSections.filter((section) => sections.includes(section.id))
        : allSettingsSections,
    [sections]
  );
  const firstSection =
    initialSection && settingsSections.some((section) => section.id === initialSection)
      ? initialSection
      : settingsSections[0]?.id ?? "navbar";
  const previewFrameRef = useRef<HTMLIFrameElement | null>(null);
  const [activeSection, setActiveSection] =
    useState<SiteSettingsSection>(firstSection);
  const [previewPath, setPreviewPath] = useState(
    firstSection === "notfound" ? "/404-preview" : firstSection === "pricing" ? "/pricing" : "/"
  );
  const liveCheck = useLivePublishCheck();
  const [previewViewport, setPreviewViewport] =
    useState<PreviewViewport>("desktop");
  const [settings, setSettings] = useState<SiteSettings>(() => {
    const clean = initialSettings;
    return {
      ...clean,
      navbarStyle: resolveNavbarStyleSettings(clean.navbarStyle),
      pricingConfig: resolvePricingConfig(clean),
    };
  });
  /** Settings as loaded/last saved: only fields changed since then are written. */
  const baselineRef = useRef<SiteSettings>(initialSettings);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const syncPreview = useCallback(() => {
    previewFrameRef.current?.contentWindow?.postMessage(
      {
        type: "MONTOLAB_NAVBAR_PREVIEW",
        navbarSettings: {
          navbarStyle: settings.navbarStyle,
          navigation: settings.navigation,
          primaryCtaHref: settings.primaryCtaHref,
          primaryCtaLabel: settings.primaryCtaLabel,
          footerLinks: settings.footerLinks,
        },
        footerSettings: settings,
      },
      window.location.origin
    );
  }, [settings]);

  useEffect(() => {
    syncPreview();
  }, [syncPreview]);

  useEffect(() => {
    const onPreviewReady = (event: MessageEvent) => {
      if (
        event.origin === window.location.origin &&
        event.data?.type === "MONTOLAB_VE_READY"
      ) {
        syncPreview();
      }
    };
    window.addEventListener("message", onPreviewReady);
    return () => window.removeEventListener("message", onPreviewReady);
  }, [syncPreview]);

  useEffect(() => {
    const onOpenSection = (event: Event) => {
      const requested = (event as CustomEvent<SiteSettingsSection>).detail;
      if (settingsSections.some((section) => section.id === requested)) {
        setActiveSection(requested);
      }
    };
    window.addEventListener("montolab:open-storefront-settings", onOpenSection);
    return () =>
      window.removeEventListener(
        "montolab:open-storefront-settings",
        onOpenSection
      );
  }, [settingsSections]);

  async function saveAll(publish: boolean) {
    if (saving) return;
    setSaving(true);
    setFeedback(null);
    liveCheck.reset();
    try {
      // Never undo header/footer edits made meanwhile in the theme editor.
      const latest = await fetchLatestSettingsDraft();
      const toSave = latest ? mergeChangedSettings(latest, baselineRef.current, settings) : settings;
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...toSave, publish }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: json.error || "Could not save site settings.",
        });
        return;
      }
      const stored: SiteSettings = {
        ...json.settings,
        navbarStyle: resolveNavbarStyleSettings(json.settings.navbarStyle),
        pricingConfig: resolvePricingConfig(json.settings),
      };
      baselineRef.current = stored;
      setSettings(stored);
      if (publish) {
        const livePath = previewPath === "/404-preview" ? "/" : previewPath.split("?")[0] || "/";
        void liveCheck.run([livePath]);
      }
      setFeedback({
        type: "success",
        text: publish
          ? "Store settings published live."
          : "Store settings draft saved.",
      });
    } catch {
      setFeedback({ type: "error", text: "Network error saving settings." });
    } finally {
      setSaving(false);
    }
  }

  const previewSrc = `${previewPath}${
    previewPath.includes("?") ? "&" : "?"
  }ve=1`;
  const sectionHeading = settingsSections.find(
    (section) => section.id === activeSection
  )?.label;

  return (
    <div className="space-y-3">
      <LivePublishStatus
        status={liveCheck.status}
        onRetry={() =>
          void liveCheck.run([previewPath === "/404-preview" ? "/" : previewPath.split("?")[0] || "/"], 0)
        }
      />
      {feedback && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-lg border border-line bg-surface-muted px-3 py-2.5 text-sm text-ink-heading"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid items-stretch gap-4 xl:grid-cols-[minmax(400px,0.84fr)_minmax(0,1.35fr)]">
        <section className="flex min-h-[660px] flex-col overflow-hidden rounded-xl border border-line bg-surface-card">
          <div className="border-b border-line px-4 pb-3 pt-4">
            <p className="text-xs font-medium text-ink-muted">Store settings</p>
            <h2 className="mt-1 text-lg font-semibold text-ink-heading">
              {sectionHeading}
            </h2>
            <nav
              aria-label="Store settings sections"
              className="mt-3 flex gap-1 overflow-x-auto pb-1"
            >
              {settingsSections.map((section) => {
                const Icon = section.icon;
                const selected = activeSection === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    aria-current={selected ? "page" : undefined}
                    onClick={() => {
                      setActiveSection(section.id);
                      if (section.id === "notfound") {
                        setPreviewPath("/404-preview");
                      }
                    }}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs transition ${
                      selected
                        ? "bg-surface-muted font-semibold text-ink-heading"
                        : "text-ink-muted hover:bg-surface-muted hover:text-ink-heading"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {section.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div
            className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4"
            data-lenis-prevent
          >
            {activeSection === "business" && (
              <BusinessSettingsPanel
                initialOwnerValues={initialOwnerValues}
                settings={settings}
                setSettings={setSettings}
                saveAll={saveAll}
              />
            )}

            {activeSection !== "business" && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void saveAll(false);
                }}
                className="space-y-4"
              >
                <button
                  type="submit"
                  aria-hidden="true"
                  tabIndex={-1}
                  className="sr-only"
                >
                  Save draft
                </button>

                {activeSection === "navbar" && (
                  <div id="storefront-navbar-settings">
                    <NavbarStyleEditor
                      value={resolveNavbarStyleSettings(settings.navbarStyle)}
                      onChange={(navbarStyle) =>
                        setSettings({ ...settings, navbarStyle })
                      }
                    />
                  </div>
                )}

                {activeSection === "navigation" && (
                  <NavigationMenuEditor
                    settings={settings}
                    setSettings={setSettings}
                  />
                )}

                {activeSection === "footer" && (
                  <section className="space-y-3" id="storefront-footer-settings">
                    <div className="mb-4">
                      <h3 className="text-sm font-semibold text-ink-heading">
                        Footer subscribe box, headings &amp; 4 link columns
                      </h3>
                      <p className="mt-1 text-xs text-ink-muted">
                        Control the top Subscribe box, wave headline, all 4
                        footer columns, trust badge, RSS/cookie toggles, and
                        bottom cutout legal bar.
                      </p>
                    </div>
                    <FooterStyleEditor
                      settings={settings}
                      onChange={setSettings}
                    />
                  </section>
                )}

                {activeSection === "pricing" && (
                  <div id="pricing">
                    <PricingSettingsEditor
                      pricing={resolvePricingConfig(settings)}
                      onChange={(pricingConfig) =>
                        setSettings({ ...settings, pricingConfig })
                      }
                    />
                  </div>
                )}

                {activeSection === "notfound" && (
                  <NotFoundPageEditor
                    settings={settings}
                    setSettings={setSettings}
                  />
                )}
              </form>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-line bg-surface px-4 py-3">
            <p className="text-[11px] text-ink-muted">
              Draft changes are preview-only until published.
            </p>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveAll(false)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-2 text-xs font-medium text-ink-heading hover:bg-surface-muted disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                Save draft
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveAll(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {saving ? "Publishing..." : "Publish"}
              </button>
            </div>
          </div>
        </section>

        <section className="flex min-h-[660px] min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-surface-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-ink-heading">
                Live preview
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Inspect every Montolab page before publishing.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="storefront-preview-page">
                Preview page
              </label>
              <select
                id="storefront-preview-page"
                value={previewPath}
                onChange={(event) => setPreviewPath(event.target.value)}
                className="rounded-lg border border-line bg-surface px-2.5 py-2 text-xs text-ink-heading"
              >
                <option value="/">Home</option>
                <option value="/services">Services</option>
                <option value="/solutions">Solutions</option>
                <option value="/case-studies">Case Studies</option>
                <option value="/pricing">Pricing</option>
                <option value="/how-it-works">How It Works</option>
                <option value="/about">About</option>
                <option value="/team">Founder &amp; Team</option>
                <option value="/demos">Interactive Demos</option>
                <option value="/blog">Blog &amp; Insights</option>
                <option value="/faq">FAQ</option>
                <option value="/contact">Contact</option>
                <option value="/privacy-policy">Privacy Policy</option>
                <option value="/404-preview">404 Not Found Page</option>
              </select>
              <div className="flex items-center rounded-lg border border-line p-0.5">
                {(["desktop", "mobile"] as const).map((viewport) => (
                  <button
                    key={viewport}
                    type="button"
                    aria-pressed={previewViewport === viewport}
                    onClick={() => setPreviewViewport(viewport)}
                    className={`rounded-md px-2.5 py-1.5 text-xs capitalize ${
                      previewViewport === viewport
                        ? "bg-surface-muted font-semibold text-ink-heading"
                        : "text-ink-muted hover:text-ink-heading"
                    }`}
                  >
                    {viewport}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (previewFrameRef.current) {
                    previewFrameRef.current.src = previewSrc;
                  }
                }}
                aria-label="Reload preview"
                className="rounded-lg border border-line p-2 text-ink-muted hover:bg-surface-muted hover:text-ink-heading"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
              <a
                href={previewPath}
                target="_blank"
                rel="noreferrer"
                aria-label="Open preview in a new tab"
                className="rounded-lg border border-line p-2 text-ink-muted hover:bg-surface-muted hover:text-ink-heading"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-auto bg-surface-muted p-3">
            <div
              className={`mx-auto h-full min-h-[620px] overflow-hidden rounded-lg border border-line bg-white shadow-sm transition-[max-width] ${
                previewViewport === "mobile" ? "max-w-[390px]" : "max-w-none"
              }`}
            >
              <iframe
                key={previewPath}
                ref={previewFrameRef}
                src={previewSrc}
                title="Live storefront preview"
                onLoad={syncPreview}
                className="h-[calc(100vh-245px)] min-h-[620px] w-full border-0 bg-white"
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
